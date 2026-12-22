import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

const PATH = "/database/connections";

describe("connections", () => {
  let first;
  let second;
  let dashboard;
  let id;

  const credentials = () => ({
    AWS_REGION: "eu-west-1",
    AWS_ENDPOINT: second.endpoint,
    AWS_ACCESS_KEY_ID: "second",
    AWS_SECRET_ACCESS_KEY: "very-secret",
  });

  const request = (method, url, payload, connection = id) =>
    dashboard.request(method, url, payload, connection && { "x-connection-id": connection });

  const names = async (dynamodb, TableName = "users") =>
    (await dynamodb.client.scan({ TableName })).Items.map(({ name }) => name.S).sort();

  beforeAll(async () => {
    [first, second] = await Promise.all([startDynamoDB(), startDynamoDB()]);
    dashboard = await startDashboard({ endpoint: first.endpoint });

    await Promise.all([first.createTable("users"), second.createTable("users"), second.createTable("orders")]);

    const { status, body } = await dashboard.request("POST", PATH, { name: "Second", credentials: credentials() });
    expect(status).toBe(200);
    id = body.id;
  });

  afterAll(async () => {
    await dashboard?.stop();
    await Promise.all([first?.stop(), second?.stop()]);
  });

  it("lists connections without their credentials", async () => {
    const { body } = await dashboard.request("GET", PATH);

    expect(body).toEqual([
      { id: "default", name: "Default", region: "us-west-2", endpoint: first.endpoint },
      { id, name: "Second", region: "eu-west-1", endpoint: second.endpoint },
    ]);
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("uses the connection of each request, also at the same time", async () => {
    const requests = Array.from({ length: 20 }, (_value, index) =>
      index % 2 ? request("GET", "/tables") : request("GET", "/tables", undefined, null),
    );

    (await Promise.all(requests)).forEach(({ body }, index) => {
      expect(body.sort()).toEqual(index % 2 ? ["orders", "users"] : ["users"]);
    });
  });

  it("writes items to the selected database only", async () => {
    await request("POST", "/tables/users/items", { id: "1", name: "second" });
    await request("POST", "/tables/users/items", { id: "1", name: "first" }, "default");

    expect(await names(first)).toEqual(["first"]);
    expect(await names(second)).toEqual(["second"]);
  });

  it("imports files into the selected database only", async () => {
    const form = new FormData();
    form.append("file", new Blob([JSON.stringify([{ id: "2", name: "imported" }])]), "items.json");

    expect((await request("POST", "/tables/users/items/upload", form)).status).toBe(200);

    expect(await names(first)).toEqual(["first"]);
    expect(await names(second)).toEqual(["imported", "second"]);
  });

  it("restores tables to the selected database only", async () => {
    await first.createTable("source");
    await first.client.putItem({ TableName: "source", Item: { id: { S: "1" }, name: { S: "restored" } } });

    const payload = {
      credentials: { ...credentials(), AWS_ENDPOINT: first.endpoint, AWS_REGION: "us-west-2" },
      tables: [{ source: "source", target: "target" }],
      isSchemaOnly: false,
    };
    expect((await request("POST", "/database/restore/1", payload)).status).toBe(200);

    await expect.poll(() => names(second, "target").catch(() => []), { timeout: 5000 }).toEqual(["restored"]);
    expect((await first.client.listTables({})).TableNames).not.toContain("target");
  });

  it("refuses an unknown connection, instead of using another database", async () => {
    const { status, body } = await request("GET", "/tables", undefined, "unknown");

    expect(status).toBe(410);
    expect(body.name).toBe("UnknownConnection");
  });

  it("does not let the browser use the response of another connection", async () => {
    const send = (connection) =>
      fetch(`${dashboard.origin}/dynamodb/api/tables`, { headers: { "x-connection-id": connection } });

    expect((await send(id)).headers.get("vary")).toContain("x-connection-id");

    // Browsers keep a 410 without this.
    expect((await send("unknown")).headers.get("cache-control")).toBe("no-store");
  });

  it("does not add a connection that does not work", async () => {
    const invalid = { ...credentials(), AWS_ENDPOINT: "http://127.0.0.1:1" };

    expect((await dashboard.request("POST", PATH, { name: "Broken", credentials: invalid })).status).toBe(400);
    expect((await dashboard.request("POST", PATH, { name: "", credentials: credentials() })).status).toBe(422);
    expect((await dashboard.request("GET", PATH)).body).toHaveLength(2);
  });

  it("changes the settings of the selected connection only", async () => {
    const { body } = await dashboard.request("POST", PATH, { name: "Third", credentials: credentials() });

    await request(
      "PUT",
      "/database/connect",
      { credentials: { ...credentials(), AWS_ENDPOINT: first.endpoint } },
      body.id,
    );
    expect((await request("GET", "/tables", undefined, null)).status).toBe(200);
    expect((await dashboard.request("GET", PATH)).body.map(({ endpoint }) => endpoint)).toEqual([
      first.endpoint,
      second.endpoint,
      first.endpoint,
    ]);

    expect((await dashboard.request("DELETE", `${PATH}/${body.id}`)).status).toBe(200);
    expect((await request("GET", "/tables", undefined, body.id)).status).toBe(410);
    expect((await dashboard.request("DELETE", `${PATH}/default`)).status).toBe(404);
  });
});
