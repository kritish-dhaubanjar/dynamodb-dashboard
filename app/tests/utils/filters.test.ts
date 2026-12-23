import { describe, expect, it } from "vitest";

import { generateDynamodbParameters } from "@/utils/table";

const table = {
  TableName: "users",
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
};

const filter = (name: string, value: string, options = {}) => ({
  name,
  type: "S",
  value,
  value2: "",
  condition: "=",
  ...options,
});

/** The filter expression, with names and values in place of their placeholders. */
const generate = (scan: unknown[], operator?: string) => {
  const params: any = generateDynamodbParameters({
    table,
    indexName: "users",
    parameters: { keys: { pk: { value: "" }, sk: { value1: "", scanIndexForward: true } }, scan, operator },
  });

  return params.FilterExpression?.replace(/[#:][A-Za-z0-9_]+/g, (placeholder: string) =>
    placeholder.startsWith("#")
      ? params.ExpressionAttributeNames[placeholder]
      : params.ExpressionAttributeValues[placeholder],
  );
};

describe("grouped filters", () => {
  it("joins filters with and, unless another operator is selected", () => {
    const filters = [filter("a", "1"), filter("b", "2")];

    expect(generate(filters)).toBe("a = 1 and b = 2");
    expect(generate(filters, "or")).toBe("a = 1 or b = 2");
  });

  it("supports the example of the issue", () => {
    const group = {
      operator: "and",
      filters: [filter("isActive", "false", { type: "BOOL" }), filter("provider", "B")],
    };

    expect(generate([filter("serviceId", "c95"), group], "or")).toBe(
      "serviceId = c95 or (isActive = false and provider = B)",
    );
  });

  it("supports groups in groups", () => {
    const inner = { operator: "and", filters: [filter("c", "3"), filter("d", "", { condition: "attribute_exists" })] };
    const outer = { operator: "or", filters: [filter("b", "2"), inner] };

    expect(generate([outer, filter("a", "1")])).toBe("(b = 2 or (c = 3 and attribute_exists(d))) and a = 1");
  });

  it("leaves out incomplete filters and empty groups", () => {
    const incomplete = [
      filter("", "1"),
      filter("a", "1", { condition: "between" }),
      filter("a", "1", { condition: "" }),
      filter("a", "1", { type: "" }),
    ];

    expect(generate([{ operator: "or", filters: incomplete }, filter("b", "2"), ...incomplete], "or")).toBe("b = 2");
    expect(generate([{ operator: "or", filters: [{ operator: "and", filters: [] }] }])).toBeUndefined();
  });

  it("does not wrap a group with a single filter", () => {
    expect(generate([{ operator: "or", filters: [filter("a", "1"), filter("", "")] }, filter("b", "2")])).toBe(
      "a = 1 and b = 2",
    );
  });

  it("only accepts known operators, as they can come from a link", () => {
    expect(generate([filter("a", "1"), filter("b", "2")], "x")).toBe("a = 1 and b = 2");
  });
});
