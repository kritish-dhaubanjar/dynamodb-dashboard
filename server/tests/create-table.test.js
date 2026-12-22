import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

const index = {
  IndexName: "by-email",
  KeySchema: [{ AttributeName: "email", KeyType: "HASH" }],
  Projection: { ProjectionType: "INCLUDE", NonKeyAttributes: ["name"] },
};

const tableOf = (TableName, rest) => ({
  TableName,
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [
    { AttributeName: "id", AttributeType: "S" },
    { AttributeName: "email", AttributeType: "S" },
  ],
  ...rest,
});

describe("creating a table", () => {
  let dynamodb;
  let dashboard;

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it("supports on-demand tables and projections of some attributes", async () => {
    const table = tableOf("on-demand", { BillingMode: "PAY_PER_REQUEST", GlobalSecondaryIndexes: [index] });
    expect((await dashboard.request("POST", "/tables", table)).status).toBe(200);

    const { Table } = await dynamodb.client.describeTable({ TableName: "on-demand" });
    expect(Table.BillingModeSummary.BillingMode).toBe("PAY_PER_REQUEST");
    expect(Table.GlobalSecondaryIndexes[0].Projection).toEqual(index.Projection);
  });

  it("supports provisioned tables, with or without a billing mode", async () => {
    const ProvisionedThroughput = { ReadCapacityUnits: 2, WriteCapacityUnits: 3 };
    const rest = { ProvisionedThroughput, GlobalSecondaryIndexes: [{ ...index, ProvisionedThroughput }] };

    expect((await dashboard.request("POST", "/tables", tableOf("default", rest))).status).toBe(200);
    expect(
      (await dashboard.request("POST", "/tables", tableOf("provisioned", { ...rest, BillingMode: "PROVISIONED" })))
        .status,
    ).toBe(200);
  });

  it.each([
    ["a provisioned table without a capacity", {}],
    ["a provisioned index without a capacity", { ProvisionedThroughput: {}, GlobalSecondaryIndexes: [index] }],
    ["an on-demand table with a capacity", { BillingMode: "PAY_PER_REQUEST", ProvisionedThroughput: {} }],
    [
      "a projection of some attributes that does not name them",
      {
        BillingMode: "PAY_PER_REQUEST",
        GlobalSecondaryIndexes: [{ ...index, Projection: { ProjectionType: "INCLUDE" } }],
      },
    ],
  ])("rejects %s", async (_description, rest) => {
    expect((await dashboard.request("POST", "/tables", tableOf("invalid", rest))).status).toBe(422);
  });
});
