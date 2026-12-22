import { describe, expect, it } from "vitest";

import { describeExpression, generateDynamodbParameters, generateTableHeaders } from "@/utils/table";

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

  const generate = ({ keys = {}, scan = [] as object[], keyType = "S", name = "id" }: any): any =>
    generateDynamodbParameters({
      table: {
        TableName: "users",
        KeySchema: [
          { AttributeName: name, KeyType: "HASH" },
          { AttributeName: "sk", KeyType: "RANGE" },
        ],
        AttributeDefinitions: [
          { AttributeName: name, AttributeType: keyType },
          { AttributeName: "sk", AttributeType: "N" },
        ],
      },
      indexName: "users",
      parameters: {
        keys: { pk: { value: "", condition: "=" }, sk: { value1: "", scanIndexForward: true }, ...keys },
        scan,
      },
    });

  it("keeps the decimals of numbers", () => {
    const params = generate({
      keyType: "N",
      keys: {
        pk: { value: "1.5", condition: "=" },
        sk: { value1: "-0.25", value2: "1e3", condition: "between", scanIndexForward: true },
      },
      scan: [{ name: "price", type: "N", value: "2.75", condition: "=" }],
    });

    expect(Object.values(params.ExpressionAttributeValues).sort()).toEqual([-0.25, 1.5, 1000, 2.75].sort());
  });

  it("only uses placeholders that DynamoDB accepts", () => {
    const params = generate({
      name: "user-id",
      keys: { pk: { value: "1", condition: "=" }, sk: { value1: "1", condition: "<", scanIndexForward: true } },
      scan: [
        { name: "first-name", type: "S", value: "Ada", condition: "=" },
        { name: "address.post code", type: "S", value: "1", condition: "begins_with" },
        { name: "prénom", type: "S", condition: "attribute_exists" },
        { name: "age", type: "N", value: "1", value2: "2", condition: "between" },
      ],
    });

    const placeholders = [
      ...Object.keys(params.ExpressionAttributeNames),
      ...Object.keys(params.ExpressionAttributeValues),
    ];
    placeholders.forEach((placeholder) => expect(placeholder).toMatch(/^[#:][A-Za-z0-9_]+$/));

    // DynamoDB also rejects placeholders that are missing or not used.
    const used = `${params.KeyConditionExpression} ${params.FilterExpression}`.match(/[#:]\w+/g);
    expect([...new Set(used)].sort()).toEqual(placeholders.sort());

    expect(describeExpression(params.KeyConditionExpression, params)).toBe('user-id = "1" and sk < 1');
    expect(describeExpression(params.FilterExpression, params)).toBe(
      'first-name = "Ada" and begins_with(address.post code, "1") and attribute_exists(prénom) and age between 1 and 2',
    );
  });

  it("uses one placeholder per attribute name", () => {
    const params = generate({
      scan: [
        { name: "age", type: "N", value: "1", condition: ">" },
        { name: "age", type: "N", value: "5", condition: "<>" },
      ],
    });

    expect(Object.values(params.ExpressionAttributeNames)).toEqual(["age"]);
    expect(Object.values(params.ExpressionAttributeValues)).toEqual([1, 5]);
  });
});
