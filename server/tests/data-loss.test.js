import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { startDashboard } from "./helpers/dashboard";
import { startDynamoDB } from "./helpers/dynamodb";
import { credentialsOf, openStream } from "./helpers/restore";

const range = (length) => Array.from({ length }, (_, index) => index);

describe("bulk operations do not lose data", () => {
  let source;
  let target;
  let dashboard;

  const start = async (options) => {
    target = await startDynamoDB(options);
    dashboard = await startDashboard({ endpoint: target.endpoint });
  };

  const put = (dynamodb, TableName, items) =>
    Promise.all(items.map((Item) => dynamodb.client.putItem({ TableName, Item })));

  const scan = async (dynamodb, TableName) => (await dynamodb.client.scan({ TableName })).Items;

  const upload = (tableName, items) => {
    const form = new FormData();
    form.append("file", new Blob([JSON.stringify(items)], { type: "application/json" }), "items.json");
    return dashboard.request("POST", `/tables/${tableName}/items/upload`, form);
  };

  /** Answers a batch write as DynamoDB does when it throttles all but the first `accepted` requests. */
  const throttle = (accepted, times = Infinity) => {
    let remaining = times;

    target.intercept(async (operation, input) => {
      if (operation !== "BatchWriteItem" || remaining-- <= 0) return undefined;

      const [[tableName, requests]] = Object.entries(input.RequestItems);
      const now = requests.slice(0, accepted);
      const later = requests.slice(accepted);

      await Promise.all(
        now.map(({ PutRequest, DeleteRequest }) =>
          PutRequest
            ? target.client.putItem({ TableName: tableName, Item: PutRequest.Item })
            : target.client.deleteItem({ TableName: tableName, Key: DeleteRequest.Key }),
        ),
      );

      return { body: { UnprocessedItems: later.length ? { [tableName]: later } : {} } };
    });
  };

  beforeEach(() => {
    source = undefined;
  });

  afterEach(async () => {
    await dashboard?.stop();
    await target?.stop();
    await source?.stop();
  });

  describe("Drop/Create Table", () => {
    it("recreates the table when deleting it takes a while", async () => {
      await start({ deleteTableMs: 1500, createTableMs: 500 });
      await target.createTable("users");
      await put(target, "users", [{ id: { S: "1" } }]);

      const response = await dashboard.request("PUT", "/tables/users/truncate");

      expect(response.status).toBe(200);
      expect((await target.client.describeTable({ TableName: "users" })).Table.TableStatus).toBe("ACTIVE");
      expect(await scan(target, "users")).toEqual([]);
    });
  });

  describe("import", () => {
    it("keeps the existing row when its replacement is rejected", async () => {
      await start();
      await target.createTable("users");
      await put(target, "users", [{ id: { S: "1" }, name: { S: "Ada" } }]);

      const response = await upload("users", [{ id: "1", name: "x".repeat(401 * 1024) }]);

      expect(response.status).toBe(400);
      expect(response.body.message).toBeTruthy();
      expect(await scan(target, "users")).toEqual([{ id: { S: "1" }, name: { S: "Ada" } }]);
    });

    it("replaces existing rows", async () => {
      await start();
      await target.createTable("users");
      await put(target, "users", [{ id: { S: "1" }, name: { S: "Ada" }, old: { BOOL: true } }]);

      expect((await upload("users", [{ id: "1", name: "Grace" }])).status).toBe(200);
      expect(await scan(target, "users")).toEqual([{ id: { S: "1" }, name: { S: "Grace" } }]);
    });
  });

  describe("throttled batches", () => {
    it("retries the items that an import could not write", async () => {
      await start();
      await target.createTable("users");
      throttle(10);

      const response = await upload(
        "users",
        range(100).map((id) => ({ id: String(id) })),
      );

      expect(response.status).toBe(200);
      expect(await scan(target, "users")).toHaveLength(100);
    });

    it("retries the items that could not be deleted", async () => {
      await start();
      await target.createTable("users");
      await put(
        target,
        "users",
        range(60).map((id) => ({ id: { S: String(id) } })),
      );
      throttle(10);

      const keys = range(30).map((id) => ({ DeleteRequest: { Key: { id: String(id) } } }));
      expect((await dashboard.request("POST", "/tables/users/items/delete", keys)).status).toBe(200);
      expect(await scan(target, "users")).toHaveLength(30);

      expect((await dashboard.request("PUT", "/tables/users/items/truncate", {})).status).toBe(200);
      expect(await scan(target, "users")).toEqual([]);
    });

    it("reports an error when items remain", async () => {
      await start();
      await target.createTable("users");
      throttle(0);

      const response = await upload("users", [{ id: "1" }, { id: "2" }]);

      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/2 of 2/);
    });

    it("limits how many batches are sent at the same time", async () => {
      await start();
      await target.createTable("users");

      let active = 0;
      let peak = 0;
      target.intercept(async (operation) => {
        if (operation !== "BatchWriteItem") return undefined;
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 20));
        active -= 1;
        return { body: { UnprocessedItems: {} } };
      });

      await upload(
        "users",
        range(1000).map((id) => ({ id: String(id) })),
      );

      expect(target.calls("BatchWriteItem")).toHaveLength(40);
      expect(peak).toBeLessThanOrEqual(10);
    });
  });

  describe("restore", () => {
    const restore = async (uid, endpoint, tables, options = {}) => {
      const stream = await openStream(dashboard, uid);
      const body = { credentials: credentialsOf(endpoint), isSchemaOnly: false, tables, ...options };
      const response = await dashboard.request("POST", `/database/restore/${uid}`, body);

      return { stream, response };
    };

    it("refuses to restore a table onto itself", async () => {
      await start();
      await target.createTable("users");
      await target.createTable("posts");
      await put(
        target,
        "users",
        range(5).map((id) => ({ id: { S: String(id) } })),
      );

      // The same database, under another name.
      const endpoint = target.endpoint.replace("127.0.0.1", "localhost");

      const { stream } = await restore("self", endpoint, [
        { source: "users", target: "users" },
        { source: "posts", target: "posts-copy" },
      ]);
      await stream.waitFor("CLOSE");
      stream.close();

      expect(stream.events).toContainEqual({
        event: "FAILURE",
        tableName: "users",
        error: { message: expect.stringMatching(/itself/) },
      });
      expect(stream.events).toContainEqual({ event: "SUCCESS", tableName: "posts" });
      expect(await scan(target, "users")).toHaveLength(5);
    });

    it("replaces a table of the same name in another database, keeping every type", async () => {
      await start();
      source = await startDynamoDB();
      await source.createTable("users");
      await target.createTable("users");
      await put(target, "users", [{ id: { S: "stale" } }]);

      const items = range(120).map((id) => ({
        id: { S: String(id) },
        blob: { B: new Uint8Array([1, 2, 255]) },
        tags: { SS: ["a", "b"] },
        big: { N: "12345678901234567890123" },
        list: { L: [{ NS: ["1", "2"] }, { M: { "a.b": { NULL: true } } }] },
      }));
      await put(source, "users", items);

      const { stream } = await restore("copy", source.endpoint, [{ source: "users", target: "users" }]);
      await stream.waitFor("CLOSE");
      stream.close();

      const byId = (a, b) => Number(a.id.S) - Number(b.id.S);
      expect((await scan(target, "users")).sort(byId)).toEqual(items);
    });

    it("leaves the target alone when it cannot be deleted", async () => {
      await start();
      source = await startDynamoDB();
      await source.createTable("users");
      await target.createTable("users");
      await put(source, "users", [{ id: { S: "new" } }]);
      await put(target, "users", [{ id: { S: "old" } }]);

      target.intercept((operation) =>
        operation === "DeleteTable"
          ? { status: 400, body: { __type: "com.amazon.coral.service#AccessDeniedException", message: "denied" } }
          : undefined,
      );

      const { stream } = await restore("denied", source.endpoint, [{ source: "users", target: "users" }]);
      await stream.waitFor("CLOSE");
      stream.close();

      expect(stream.events).toContainEqual({ event: "FAILURE", tableName: "users", error: { message: "denied" } });
      expect(await scan(target, "users")).toEqual([{ id: { S: "old" } }]);
    });

    it("finishes every table when another restore is started", async () => {
      // More tables than are restored at once, so that some have to be queued.
      const names = range(10).map((index) => `table-${index}`);

      await start({ createTableMs: 300 });
      source = await startDynamoDB();
      await Promise.all(names.map((name) => source.createTable(name)));
      await Promise.all(names.map((name) => put(source, name, [{ id: { S: name } }])));

      const first = await restore(
        "first",
        source.endpoint,
        names.map((name) => ({ source: name, target: name })),
      );
      const second = await restore("second", source.endpoint, [{ source: names[0], target: "second" }]);

      await Promise.all([first.stream.waitFor("CLOSE"), second.stream.waitFor("CLOSE")]);
      first.stream.close();
      second.stream.close();

      const succeeded = (stream) =>
        stream.events.filter(({ event }) => event === "SUCCESS").map(({ tableName }) => tableName);
      expect(succeeded(first.stream).sort()).toEqual(names);
      expect(succeeded(second.stream)).toEqual([names[0]]);
      expect((await target.client.listTables({})).TableNames.sort()).toEqual(["second", ...names]);
    });

    it("only aborts the restore it is asked to", async () => {
      const names = range(10).map((index) => `table-${index}`);

      await start({ createTableMs: 500 });
      source = await startDynamoDB();
      await Promise.all(names.map((name) => source.createTable(name)));

      const aborted = await restore(
        "aborted",
        source.endpoint,
        names.map((name) => ({ source: name, target: `aborted-${name}` })),
      );
      const kept = await restore("kept", source.endpoint, [{ source: names[0], target: "kept" }]);

      expect((await dashboard.request("POST", "/database/restore/aborted/abort")).status).toBe(200);

      await Promise.all([aborted.stream.waitFor("CLOSE"), kept.stream.waitFor("CLOSE")]);
      aborted.stream.close();
      kept.stream.close();

      expect(aborted.stream.events.some(({ event }) => event === "SUCCESS")).toBe(false);
      expect(kept.stream.events).toContainEqual({ event: "SUCCESS", tableName: names[0] });

      // Queued tables are not started after an abort.
      const { TableNames } = await target.client.listTables({});
      expect(TableNames).not.toContain(`aborted-${names.at(-1)}`);
    });
  });
});
