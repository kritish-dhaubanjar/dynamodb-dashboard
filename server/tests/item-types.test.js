import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";

const bytes = (...values) => new Uint8Array(values);

const LARGE = "12345678901234567890";
const PRECISE = "0.12345678901234567890123";

describe("item types", () => {
  let dynamodb;
  let dashboard;

  const path = (tableName) => `/tables/${tableName}/items`;
  const stored = async (TableName, Key) => (await dynamodb.client.getItem({ TableName, Key })).Item;

  /** Loads an item, changes it like the editor does, and saves it. */
  const edit = async (tableName, Key, change) => {
    const { Items } = (await dashboard.request("POST", `${path(tableName)}/scan`, { Limit: 100 })).body;
    const [attribute] = Object.keys(Key);
    const { [attribute]: expected } = Object.fromEntries(
      Object.entries(Key).map(([name, value]) => [name, JSON.stringify(Object.values(value)[0])]),
    );
    const item = Items.find((candidate) => JSON.stringify(candidate[attribute]) === expected);

    const body = structuredClone(item);
    change(body);

    return dashboard.request("PUT", path(tableName), { ref: { [attribute]: item[attribute] }, body });
  };

  beforeAll(async () => {
    dynamodb = await startDynamoDB();
    dashboard = await startDashboard({ endpoint: dynamodb.endpoint });
    await dynamodb.createTable("items");
    await dynamodb.createTable("binary-keys", { hashType: "B" });
    await dynamodb.createTable("number-keys", { hashType: "N" });
  });

  afterAll(async () => {
    await dashboard?.stop();
    await dynamodb?.stop();
  });

  it.each(
    Object.entries({
      string: { S: "1" },
      "empty string": { S: "" },
      "numeric string": { S: LARGE },
      number: { N: "-1.5" },
      "small number": { N: "0.0000001" },
      "large integer": { N: LARGE },
      "large negative integer": { N: `-${LARGE}` },
      "first unsafe integer": { N: "9007199254740992" },
      "very large number": { N: `1${"0".repeat(120)}` },
      "precise decimal": { N: PRECISE },
      boolean: { BOOL: false },
      null: { NULL: true },
      binary: { B: bytes(104, 0, 255) },
      "empty binary": { B: bytes() },
      "string set": { SS: ["a", "b"] },
      "number set": { NS: ["1", "2.5"] },
      "set of large numbers": { NS: ["1", LARGE, PRECISE] },
      "binary set": { BS: [bytes(1), bytes(2, 3)] },
      "map that looks like binary": { M: { 0: { N: "1" }, 1: { N: "2" } } },
      "empty map and list": { L: [{ M: {} }, { L: [] }] },
      "nested values": {
        M: {
          "a.b": { SS: ["a"] },
          "c[0]": { B: bytes(1) },
          list: { L: [{ N: LARGE }, { B: bytes(1, 2) }, { L: [{ NS: [LARGE] }] }, { M: { "x.y": { N: PRECISE } } }] },
        },
      },
    }),
  )("keeps a %s when another field is changed", async (name, value) => {
    const Key = { id: { S: name } };
    await dynamodb.client.putItem({ TableName: "items", Item: { ...Key, value } });

    const response = await edit("items", Key, (item) => {
      item.note = "new";
    });

    expect(response.status).toBe(200);
    const item = await stored("items", Key);
    // The order of a set is not preserved by DynamoDB.
    ["SS", "NS"].forEach((type) => item.value[type]?.sort());
    ["SS", "NS"].forEach((type) => value[type]?.sort());
    expect(item).toEqual({ ...Key, note: { S: "new" }, value });
  });

  it("keeps the type of values that are edited", async () => {
    const Key = { id: { S: "edited" } };
    await dynamodb.client.putItem({
      TableName: "items",
      Item: {
        ...Key,
        large: { N: LARGE },
        binary: { B: bytes(1, 2) },
        strings: { SS: ["a"] },
        numbers: { NS: ["1", LARGE] },
        list: { L: [{ N: LARGE }, { SS: ["a"] }] },
        renamed: { SS: ["r"] },
        text: { S: "1" },
        number: { N: "1" },
      },
    });

    const response = await edit("items", Key, (item) => {
      item.large = "22345678901234567890";
      item.binary = { 0: 9 };
      item.strings.push("b");
      item.numbers.push(3);
      item.list.unshift("first");
      item.renamedTo = item.renamed;
      delete item.renamed;
      item.text = "2";
      item.number = "2";
    });

    expect(response.status).toBe(200);
    const item = await stored("items", Key);
    item.numbers.NS.sort();
    item.strings.SS.sort();
    expect(item).toEqual({
      ...Key,
      large: { N: "22345678901234567890" },
      binary: { B: bytes(9) },
      strings: { SS: ["a", "b"] },
      numbers: { NS: ["1", LARGE, "3"] },
      list: { L: [{ S: "first" }, { N: LARGE }, { SS: ["a"] }] },
      renamedTo: { SS: ["r"] },
      text: { S: "2" },
      number: { S: "2" },
    });
  });

  it("does not silently turn a set into a list", async () => {
    const Key = { id: { S: "mixed-set" } };
    await dynamodb.client.putItem({ TableName: "items", Item: { ...Key, numbers: { NS: ["1"] } } });

    const response = await edit("items", Key, (item) => item.numbers.push("one"));

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/number set/);
    expect((await stored("items", Key)).numbers).toEqual({ NS: ["1"] });
  });

  describe.each([
    ["binary-keys", "B", [bytes(1, 2), bytes(3), bytes(4, 5)]],
    ["number-keys", "N", [LARGE, "12345678901234567891", "1.5"]],
  ])("%s", (tableName, type, keys) => {
    beforeAll(async () => {
      for (const key of keys) {
        await dynamodb.client.putItem({ TableName: tableName, Item: { id: { [type]: key } } });
      }
    });

    it("goes through the pages", async () => {
      const items = [];
      let ExclusiveStartKey;

      do {
        const { status, body } = await dashboard.request("POST", `${path(tableName)}/scan`, {
          Limit: 1,
          ...(ExclusiveStartKey && { ExclusiveStartKey }),
        });
        expect(status).toBe(200);
        items.push(...body.Items);
        ExclusiveStartKey = body.LastEvaluatedKey;
      } while (ExclusiveStartKey);

      expect(new Set(items.map(({ id }) => JSON.stringify(id))).size).toBe(3);
    });

    it("reads, updates and deletes items", async () => {
      const { Items } = (await dashboard.request("POST", `${path(tableName)}/scan`, { Limit: 10 })).body;

      for (const { id } of Items) {
        expect((await dashboard.request("POST", `${path(tableName)}/get`, { id })).body.Item).toEqual({ id });

        // Without a transaction, as the key does not change.
        const update = { ref: { id }, body: { id, note: "new" } };
        expect((await dashboard.request("PUT", path(tableName), update)).status).toBe(200);
      }

      expect(dynamodb.calls("TransactWriteItems")).toEqual([]);
      const { Items: updated } = await dynamodb.client.scan({ TableName: tableName });
      expect(updated.map(({ note }) => note)).toEqual([{ S: "new" }, { S: "new" }, { S: "new" }]);

      const requests = Items.map(({ id }) => ({ DeleteRequest: { Key: { id } } }));
      expect((await dashboard.request("POST", `${path(tableName)}/delete`, requests)).status).toBe(200);
      expect((await dynamodb.client.scan({ TableName: tableName })).Items).toEqual([]);
    });
  });

  it("creates items with binary and large number keys", async () => {
    // Binary keys can be entered as base64.
    expect((await dashboard.request("POST", path("binary-keys"), { id: "AQID" })).status).toBe(200);
    expect(await stored("binary-keys", { id: { B: bytes(1, 2, 3) } })).toBeTruthy();

    expect((await dashboard.request("POST", path("number-keys"), { id: LARGE })).status).toBe(200);
    expect(await stored("number-keys", { id: { N: LARGE } })).toBeTruthy();
  });

  it("returns 404 for an item that does not exist", async () => {
    expect((await dashboard.request("POST", `${path("items")}/get`, { id: "missing" })).status).toBe(404);
  });

  it("creates and updates items of up to 400 KB", async () => {
    const Key = { id: { S: "large" } };
    const text = "x".repeat(300 * 1024);

    expect((await dashboard.request("POST", path("items"), { id: "large", text })).status).toBe(200);
    expect((await edit("items", Key, (item) => (item.note = "new"))).status).toBe(200);

    // Binary takes the most space in JSON.
    const value = { B: new Uint8Array(390 * 1024).fill(255) };
    await dynamodb.client.putItem({ TableName: "items", Item: { ...Key, value } });
    expect((await edit("items", Key, (item) => (item.note = "new"))).status).toBe(200);
    expect((await stored("items", Key)).value.B).toHaveLength(390 * 1024);
  });
});
