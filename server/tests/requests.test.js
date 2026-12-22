import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

const path = "/tables/users/items";

const until = async (condition) => {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

describe("requests sent to DynamoDB", () => {
  let dynamodb;
  let dashboard;

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    await dynamodb.createTable("users");
    await dynamodb.createTable("posts");

    for (let start = 0; start < 2000; start += 25) {
      await dynamodb.client.batchWriteItem({
        RequestItems: {
          users: Array.from({ length: 25 }, (_, index) => ({
            PutRequest: {
              Item: {
                id: { S: String(start + index) },
                even: { BOOL: index % 2 === 0 },
                index: { N: `${start + index}` },
              },
            },
          })),
        },
      });
    }

    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });
    dynamodb.resetCalls();
  });

  beforeEach(() => {
    dynamodb.intercept(undefined);
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it("does not read tables that were not asked for", async () => {
    const credentials = {
      AWS_REGION: "us-west-2",
      AWS_ENDPOINT: dynamodb.endpoint,
      AWS_ACCESS_KEY_ID: "fake",
      AWS_SECRET_ACCESS_KEY: "fake",
    };

    expect((await dashboard.request("PUT", "/database/connect", { credentials })).status).toBe(200);
    expect((await dashboard.request("POST", "/database/tables", { credentials })).body).toEqual(["posts", "users"]);

    // Longer than a worker thread needs to start.
    await new Promise((resolve) => setTimeout(resolve, 2_000));

    expect(dynamodb.calls().map(({ operation }) => operation)).toEqual(["ListTables"]);
  });

  const filter = (condition, values) => ({
    FilterExpression: condition,
    ExpressionAttributeNames: { "#n0": condition.includes("attribute") ? "missing" : "even" },
    ...(values && { ExpressionAttributeValues: values }),
  });

  it("finds out that nothing matches a filter in a few requests", async () => {
    dynamodb.resetCalls();

    const { body } = await dashboard.request("POST", `${path}/scan`, { Limit: 50, ...filter("attribute_exists(#n0)") });

    expect(body).toEqual({ Items: [], Count: 0, ScannedCount: 2000 });
    expect(dynamodb.calls("Scan").length).toBeLessThanOrEqual(5);
  });

  it("does not read more than a page when the filter matches everything", async () => {
    dynamodb.resetCalls();

    const { body } = await dashboard.request("POST", `${path}/scan`, {
      Limit: 50,
      ...filter("attribute_not_exists(#n0)"),
    });

    expect(body.Count).toBe(50);
    expect(body.ScannedCount).toBe(50);
    expect(dynamodb.calls("Scan")).toHaveLength(1);
  });

  it("returns every matching item once when going through the pages", async () => {
    const ids = [];
    let ExclusiveStartKey;

    do {
      const { body } = await dashboard.request("POST", `${path}/scan`, {
        Limit: 30,
        ...filter("#n0 = :v0", { ":v0": true }),
        ...(ExclusiveStartKey && { ExclusiveStartKey }),
      });

      expect(body.Count).toBeLessThanOrEqual(30);
      ids.push(...body.Items.map(({ id }) => id));
      ExclusiveStartKey = body.LastEvaluatedKey;
    } while (ExclusiveStartKey);

    expect(ids).toHaveLength(1040);
    expect(new Set(ids).size).toBe(1040);
  });

  it.each([
    ["scan", { Limit: 1, ...filter("attribute_exists(#n0)") }],
    ["count", filter("attribute_exists(#n0)")],
  ])("stops a %s when the client cancels it", async (operation, payload) => {
    // Every page is empty, so that the request never ends by itself.
    dynamodb.intercept(async (name) => {
      if (name !== "Scan") return undefined;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { body: { Items: [], Count: 0, ScannedCount: 1, LastEvaluatedKey: { id: { S: "1" } } } };
    });
    dynamodb.resetCalls();

    const controller = new AbortController();
    const response = fetch(`${dashboard.origin}/dynamodb/api${path}/${operation}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    response.catch(() => {});

    await until(() => dynamodb.calls("Scan").length > 2);
    controller.abort();
    await expect(response).rejects.toThrow();

    await new Promise((resolve) => setTimeout(resolve, 200));
    const { length } = dynamodb.calls("Scan");
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(dynamodb.calls("Scan")).toHaveLength(length);
  });
});
