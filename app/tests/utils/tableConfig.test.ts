import { describe, expect, it } from "vitest";

import { parseTableConfig } from "@/utils/tableConfig";

const keys = {
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [
    { AttributeName: "id", AttributeType: "S" },
    { AttributeName: "email", AttributeType: "S" },
  ],
};

const index = {
  IndexName: "by-email",
  KeySchema: [{ AttributeName: "email", KeyType: "HASH" }],
  Projection: { ProjectionType: "INCLUDE", NonKeyAttributes: ["name"] },
};

const parse = (config: object) => parseTableConfig(JSON.stringify(config));

describe("parseTableConfig", () => {
  it("accepts the input of create-table", () => {
    const config = {
      TableName: "users",
      ...keys,
      BillingMode: "PROVISIONED",
      ProvisionedThroughput: { ReadCapacityUnits: 3, WriteCapacityUnits: 4 },
      GlobalSecondaryIndexes: [{ ...index, ProvisionedThroughput: { ReadCapacityUnits: 1, WriteCapacityUnits: 2 } }],
    };

    expect(parse(config)).toEqual({ parameters: config, ignored: [] });
  });

  it("accepts the output of describe-table", () => {
    const status = { ItemCount: 5, IndexStatus: "ACTIVE", IndexArn: "arn", IndexSizeBytes: 1 };
    const throughput = { NumberOfDecreasesToday: 0, ReadCapacityUnits: 5, WriteCapacityUnits: 5 };

    const { parameters, ignored } = parse({
      Table: {
        TableName: "users",
        ...keys,
        TableStatus: "ACTIVE",
        CreationDateTime: "2026-01-01T00:00:00.000Z",
        TableArn: "arn",
        ItemCount: 5,
        DeletionProtectionEnabled: false,
        ProvisionedThroughput: throughput,
        GlobalSecondaryIndexes: [{ ...index, ...status, ProvisionedThroughput: throughput }],
        LocalSecondaryIndexes: [{ ...index, ...status }],
      },
    });

    const ProvisionedThroughput = { ReadCapacityUnits: 5, WriteCapacityUnits: 5 };
    expect(ignored).toEqual([]);
    expect(parameters).toEqual({
      TableName: "users",
      ...keys,
      BillingMode: "PROVISIONED",
      ProvisionedThroughput,
      GlobalSecondaryIndexes: [{ ...index, ProvisionedThroughput }],
      LocalSecondaryIndexes: [index],
    });
  });

  it("does not set a capacity for on-demand tables", () => {
    const throughput = { ReadCapacityUnits: 0, WriteCapacityUnits: 0 };

    const { parameters } = parse({
      TableName: "users",
      ...keys,
      BillingModeSummary: { BillingMode: "PAY_PER_REQUEST" },
      ProvisionedThroughput: throughput,
      GlobalSecondaryIndexes: [{ ...index, ProvisionedThroughput: throughput }],
    });

    expect(parameters).toEqual({
      TableName: "users",
      ...keys,
      BillingMode: "PAY_PER_REQUEST",
      GlobalSecondaryIndexes: [index],
    });
  });

  it("uses a default capacity when there is none", () => {
    const { parameters } = parse({ TableName: "users", ...keys, GlobalSecondaryIndexes: [index] });
    const throughput = { ReadCapacityUnits: 5, WriteCapacityUnits: 5 };

    expect(parameters.ProvisionedThroughput).toEqual(throughput);
    expect(parameters.GlobalSecondaryIndexes?.[0].ProvisionedThroughput).toEqual(throughput);
  });

  it("reports the settings that are not applied", () => {
    const { ignored } = parse({
      TableName: "users",
      ...keys,
      Tags: [{ Key: "a", Value: "b" }],
      StreamSpecification: { StreamEnabled: true, StreamViewType: "NEW_IMAGE" },
      DeletionProtectionEnabled: false,
    });

    expect(ignored).toEqual(["StreamSpecification", "Tags"]);
  });

  it.each([
    ["", /JSON/],
    ["{", /JSON/],
    ["[]", /object/],
    ["null", /object/],
    ["{}", /TableName, KeySchema, AttributeDefinitions/],
    [JSON.stringify({ TableName: "users", ...keys, KeySchema: {} }), /KeySchema/],
    [JSON.stringify({ TableName: "users", ...keys, GlobalSecondaryIndexes: {} }), /GlobalSecondaryIndexes/],
    [JSON.stringify({ TableName: "users", ...keys, LocalSecondaryIndexes: [null] }), /LocalSecondaryIndexes/],
  ])("rejects %s", (text, message) => {
    expect(() => parseTableConfig(text)).toThrow(message);
  });
});
