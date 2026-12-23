import { describe, expect, it } from "vitest";

import { createExampleParams, describeError, parseParams } from "@/utils/playground";

const table = {
  TableName: "users",
  KeySchema: [
    { AttributeName: "created", KeyType: "RANGE" },
    { AttributeName: "id", KeyType: "HASH" },
  ],
  AttributeDefinitions: [
    { AttributeName: "created", AttributeType: "S" },
    { AttributeName: "id", AttributeType: "N" },
  ],
};

describe("playground", () => {
  it("starts from parameters for the table", () => {
    expect(createExampleParams("scan", table)).toEqual({ Limit: 25 });
    expect(createExampleParams("query", table)).toEqual({
      Limit: 25,
      KeyConditionExpression: "#pk = :pk",
      ExpressionAttributeNames: { "#pk": "id" },
      ExpressionAttributeValues: { ":pk": 0 },
    });
  });

  it("separates the name of the table from the parameters", () => {
    expect(parseParams('{"TableName": "orders", "Limit": 1}')).toEqual({ tableName: "orders", params: { Limit: 1 } });
    expect(parseParams('{"Limit": 1}')).toEqual({ tableName: undefined, params: { Limit: 1 } });
  });

  it("refuses parameters that are not an object", () => {
    expect(() => parseParams("[]")).toThrow("JSON object");
    expect(() => parseParams("null")).toThrow("JSON object");
    expect(() => parseParams("{")).toThrow();
  });

  it("describes errors", () => {
    expect(describeError({ message: "a", response: { data: { message: "b", details: [{ message: "c" }] } } })).toBe(
      "c",
    );
    expect(describeError({ message: "a", response: { data: { message: "b" } } })).toBe("b");
    expect(describeError({ message: "a" })).toBe("a");
  });
});
