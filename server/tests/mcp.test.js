import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";
import { initialize } from "../src/constants/config";
import axios from "../src/mcp/config/axios";

/** Sends a JSON-RPC request to the MCP server and returns the result. */
async function request(origin, method, params = {}) {
  const response = await fetch(`${origin}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });

  const text = await response.text();
  const data = text.split("\n").find((line) => line.startsWith("data:"));

  return JSON.parse(data.slice("data:".length)).result;
}

const callTool = (origin, name, args = {}) => request(origin, "tools/call", { name, arguments: args });

describe("MCP", () => {
  let dynamodb;
  let dashboard;

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });
    await dynamodb.createTable("users");
    await dynamodb.client.putItem({ TableName: "users", Item: { id: { S: "1" }, name: { S: "Ada" } } });
    await dynamodb.client.putItem({ TableName: "users", Item: { id: { S: "2" }, name: { S: "Grace" } } });
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it("calls the API on the port passed to the CLI", async () => {
    const { isError, content } = await callTool(dashboard.origin, "table.index");

    expect({ isError, text: content[0].text }).toEqual({ isError: undefined, text: '["users"]' });
  });

  it("calls the API under the prefix passed to the CLI", async () => {
    const prefixed = await startDashboard({ endpoint: dynamodb.endpoint, args: ["--prefix", "custom"] });

    try {
      const { isError, content } = await callTool(prefixed.origin, "table.index");

      expect({ isError, text: content[0].text }).toEqual({ isError: undefined, text: '["users"]' });
    } finally {
      await prefixed.stop();
    }
  });

  it.each([
    ["127.0.0.1", "http://127.0.0.1:5005/custom/api"],
    ["localhost", "http://localhost:5005/custom/api"],
    ["0.0.0.0", "http://127.0.0.1:5005/custom/api"],
    ["::", "http://[::1]:5005/custom/api"],
    ["::1", "http://[::1]:5005/custom/api"],
  ])("resolves the API URL for host %s", async (host, expected) => {
    initialize({ host, port: 5005, prefix: "custom" });

    try {
      const { config } = await axios.get("/tables", { adapter: async (config) => ({ config }) });

      expect(config.baseURL).toBe(expected);
    } finally {
      initialize({});
    }
  });

  it("counts a whole table", async () => {
    const { content, structuredContent } = await callTool(dashboard.origin, "item.count", { TableName: "users" });

    expect(structuredContent, content[0].text).toEqual({ Count: 2, ScannedCount: 2 });
  });

  it("counts the items matching a filter", async () => {
    const { content, structuredContent } = await callTool(dashboard.origin, "item.count", {
      TableName: "users",
      FilterExpression: "#name = :name",
      ExpressionAttributeNames: { "#name": "name" },
      ExpressionAttributeValues: { ":name": "Ada" },
    });

    expect(structuredContent, content[0].text).toEqual({ Count: 1, ScannedCount: 2 });
  });

  it("does not offer ExclusiveStartKey for item.count, which the API rejects", async () => {
    const { tools } = await request(dashboard.origin, "tools/list");
    const { inputSchema } = tools.find(({ name }) => name === "item.count");

    expect(Object.keys(inputSchema.properties)).not.toContain("ExclusiveStartKey");
  });

  it("runs every read-only tool", async () => {
    const calls = {
      "table.index": {},
      "table.describe": { tableName: "users" },
      "table.describeTimeToLive": { tableName: "users" },
      "item.get": { TableName: "users", Key: { id: "1" } },
      "item.scan": { TableName: "users" },
      "item.query": {
        TableName: "users",
        KeyConditionExpression: "#id = :id",
        ExpressionAttributeNames: { "#id": "id" },
        ExpressionAttributeValues: { ":id": "1" },
      },
      "item.count": { TableName: "users" },
    };

    const { tools } = await request(dashboard.origin, "tools/list");
    const readOnlyTools = tools.filter(({ annotations }) => annotations.readOnlyHint).map(({ name }) => name);
    expect(Object.keys(calls).sort()).toEqual(readOnlyTools.sort());

    for (const [name, args] of Object.entries(calls)) {
      const { isError, content, structuredContent } = await callTool(dashboard.origin, name, args);

      expect(isError, `${name}: ${content[0].text}`).toBeUndefined();
      expect(structuredContent, name).toBeTypeOf("object");
    }
  });
});
