import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

describe.each([
  ["a reserved word", "name"],
  ["a hyphen", "user-id"],
  ["a space", "user id"],
])("a table whose keys contain %s", (_description, hash) => {
  const range = `${hash}-range`;
  const path = "/tables/users/items";
  const key = (value) => ({ [hash]: value, [range]: value });

  let dynamodb;
  let dashboard;

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });
    await dynamodb.createTable("users", { hash, range });
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it("creates and updates items", async () => {
    for (const id of ["1", "2", "3"]) {
      expect((await dashboard.request("POST", path, { ...key(id), city: id === "3" ? "Rome" : "Oslo" })).status).toBe(
        200,
      );
    }

    // An existing item is not replaced.
    expect((await dashboard.request("POST", path, key("1"))).body.name).toBe("ConditionalCheckFailedException");

    const update = { ref: key("1"), body: { ...key("1"), city: "Oslo", age: 1 } };
    expect((await dashboard.request("PUT", path, update)).status).toBe(200);
    expect((await dashboard.request("POST", `${path}/get`, key("1"))).body.Item).toEqual(update.body);
  });

  const filter = {
    FilterExpression: "#n0 = :v0",
    ExpressionAttributeNames: { "#n0": "city" },
    ExpressionAttributeValues: { ":v0": "Oslo" },
  };

  it("counts items, with and without a filter", async () => {
    expect((await dashboard.request("POST", `${path}/count`, {})).body).toEqual({ Count: 3, ScannedCount: 3 });
    expect((await dashboard.request("POST", `${path}/count`, filter)).body).toEqual({ Count: 2, ScannedCount: 3 });

    const query = {
      KeyConditionExpression: "#n0 = :v0",
      ExpressionAttributeNames: { "#n0": hash },
      ExpressionAttributeValues: { ":v0": "1" },
    };
    expect((await dashboard.request("POST", `${path}/count`, query)).body).toEqual({ Count: 1, ScannedCount: 1 });
  });

  it("truncates items, with and without a filter", async () => {
    expect((await dashboard.request("PUT", `${path}/truncate`, filter)).status).toBe(200);
    expect((await dynamodb.client.scan({ TableName: "users" })).Items).toHaveLength(1);

    expect((await dashboard.request("PUT", `${path}/truncate`, {})).status).toBe(200);
    expect((await dynamodb.client.scan({ TableName: "users" })).Items).toEqual([]);
  });
});

it("looks up number keys with their decimals, also when they are sent as text", async () => {
  const dynamodb = await startDynamoDB();
  const dashboard = await startDashboard({ endpoint: dynamodb.endpoint });

  try {
    await dynamodb.createTable("prices", { hashType: "N" });
    await dynamodb.client.putItem({ TableName: "prices", Item: { id: { N: "1.5" } } });

    const { body } = await dashboard.request("POST", "/tables/prices/items/get", { id: "1.5" });
    expect(body.Item).toEqual({ id: 1.5 });
  } finally {
    await dashboard.stop();
    await dynamodb.stop();
  }
});
