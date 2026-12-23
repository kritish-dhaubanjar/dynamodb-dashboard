import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

describe("API", () => {
  let dynamodb;
  let dashboard;

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });
    await dynamodb.createTable("users");
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it("lists tables", async () => {
    expect(await dashboard.request("GET", "/tables")).toEqual({ status: 200, body: ["users"] });
  });

  it("creates, reads, updates and deletes an item", async () => {
    const path = "/tables/users/items";

    expect((await dashboard.request("POST", path, { id: "1", name: "Ada" })).status).toBe(200);
    expect((await dashboard.request("POST", `${path}/get`, { id: "1" })).body.Item).toEqual({ id: "1", name: "Ada" });

    const update = { ref: { id: "1" }, body: { id: "1", name: "Grace" } };
    expect((await dashboard.request("PUT", path, update)).status).toBe(200);
    expect((await dashboard.request("POST", `${path}/scan`, { Limit: 10 })).body.Items).toEqual([
      { id: "1", name: "Grace" },
    ]);

    await dashboard.request("POST", `${path}/delete`, [{ DeleteRequest: { Key: { id: "1" } } }]);
    expect((await dashboard.request("POST", `${path}/scan`, { Limit: 10 })).body.Items).toEqual([]);
  });

  it("rejects an invalid request", async () => {
    expect((await dashboard.request("POST", "/tables/users/items/scan", {})).status).toBe(422);
  });
});
