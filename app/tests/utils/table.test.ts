import { describe, expect, it } from "vitest";

import { generateDynamodbParameters, generateTableHeaders } from "@/utils/table";

const table = {
  TableName: "users",
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
};

describe("generateTableHeaders", () => {
  it("puts the partition key first and sorts the rest", () => {
    expect(generateTableHeaders([{ b: 1, a: 1, id: "1" }] as never[], table as never)).toEqual(["id", "a", "b"]);
  });
});

describe("generateDynamodbParameters", () => {
  it("queries the table by partition key", () => {
    const params: any = generateDynamodbParameters({
      table,
      indexName: "users",
      parameters: {
        keys: { pk: { value: "1", condition: "=" }, sk: { value1: "", scanIndexForward: true } },
        scan: [],
      },
    });

    expect(params.KeyConditionExpression).toBeTruthy();
    expect(params.IndexName).toBeUndefined();
    expect(Object.values(params.ExpressionAttributeNames)).toEqual(["id"]);
    expect(Object.values(params.ExpressionAttributeValues)).toEqual(["1"]);
  });
});
