import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

describe("playground", () => {
  let dynamodb;
  let dashboard;

  const execute = (operation, params) =>
    dashboard.request("POST", "/tables/people/items/execute", { operation, params });

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });

    await dynamodb.client.createTable({
      TableName: "people",
      BillingMode: "PAY_PER_REQUEST",
      KeySchema: [
        { AttributeName: "team", KeyType: "HASH" },
        { AttributeName: "id", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "team", AttributeType: "S" },
        { AttributeName: "id", AttributeType: "N" },
      ],
    });

    await Promise.all(
      [1, 2, 3, 4].map((id) =>
        dynamodb.client.putItem({
          TableName: "people",
          Item: { team: { S: "a" }, id: { N: `${id}` }, even: { BOOL: id % 2 === 0 }, tags: { SS: ["x"] } },
        }),
      ),
    );
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it("queries with the parameters of DynamoDB", async () => {
    const { status, body } = await execute("query", {
      KeyConditionExpression: "team = :team and id > :id",
      FilterExpression: "even = :even",
      ProjectionExpression: "id, tags",
      ExpressionAttributeValues: { ":team": "a", ":id": 1, ":even": true },
      ScanIndexForward: false,
    });

    expect(status).toBe(200);
    expect(body).toEqual({
      Items: [
        { id: 4, tags: ["x"] },
        { id: 2, tags: ["x"] },
      ],
      Count: 2,
      ScannedCount: 3,
    });
  });

  it("sends a single request, and returns the key to continue from", async () => {
    const params = {
      Limit: 1,
      FilterExpression: "#even = :even",
      ExpressionAttributeNames: { "#even": "even" },
      ExpressionAttributeValues: { ":even": true },
    };

    const first = await execute("scan", params);
    expect(first.body).toEqual({ Items: [], Count: 0, ScannedCount: 1, LastEvaluatedKey: { team: "a", id: 1 } });

    const second = await execute("scan", { ...params, ExclusiveStartKey: first.body.LastEvaluatedKey });
    expect(second.body.Items.map(({ id }) => id)).toEqual([2]);
  });

  it("counts items without returning them", async () => {
    expect((await execute("scan", { Select: "COUNT" })).body).toEqual({ Items: [], Count: 4, ScannedCount: 4 });
  });

  it("explains what is wrong with the parameters", async () => {
    const invalid = await execute("scan", { FilterExpression: "even = :even" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toContain(":even");

    // DynamoDB would ignore a parameter that it does not know, so a typo would be hard to notice.
    const unknown = await execute("scan", { FilterExpresion: "a = b" });
    expect(unknown.status).toBe(422);
    expect(unknown.body.details[0].message).toContain("FilterExpresion");

    expect((await execute("scan", { KeyConditionExpression: "team = :team" })).status).toBe(422);
  });

  it("only scans and queries", async () => {
    expect((await execute("delete", {})).status).toBe(422);
    expect((await execute("scan", { TableName: "other" })).status).toBe(422);
  });
});
