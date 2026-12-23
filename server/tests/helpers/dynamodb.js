import http from "http";
import { once } from "events";
import { createRequire } from "module";
import { DynamoDB } from "@aws-sdk/client-dynamodb";

const dynalite = createRequire(import.meta.url)("dynalite");

/**
 * Starts an in-memory DynamoDB emulator behind a small proxy, so that tests can
 * count requests and simulate failures.
 *
 * `intercept(operation, input)` may return `{ status, body }` to answer the
 * request itself, or `undefined` to forward it to the emulator.
 *
 * Note: dynalite does not support transactions or streams.
 */
export async function startDynamoDB({ createTableMs = 0, deleteTableMs = 0, updateTableMs = 0 } = {}) {
  const emulator = dynalite({ createTableMs, deleteTableMs, updateTableMs });
  await new Promise((resolve) => emulator.listen(0, "127.0.0.1", resolve));
  const { port: emulatorPort } = emulator.address();

  const state = { calls: [], intercept: undefined };

  const proxy = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const payload = Buffer.concat(chunks);

    const operation = (req.headers["x-amz-target"] ?? "").split(".").pop();
    const input = payload.length ? JSON.parse(payload) : {};
    state.calls.push({ operation, input });

    const reply = await state.intercept?.(operation, input);

    if (reply) {
      res.writeHead(reply.status ?? 200, { "content-type": "application/x-amz-json-1.0" });
      res.end(JSON.stringify(reply.body ?? {}));
      return;
    }

    const upstream = http.request(
      { host: "127.0.0.1", port: emulatorPort, method: req.method, path: req.url, headers: req.headers },
      (response) => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    upstream.on("error", () => res.destroy());
    upstream.end(payload);
  });

  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");

  const endpoint = `http://127.0.0.1:${proxy.address().port}`;
  const client = new DynamoDB({
    endpoint,
    region: "us-west-2",
    credentials: { accessKeyId: "fake", secretAccessKey: "fake" },
  });

  return {
    client,
    endpoint,
    calls: (operation) => state.calls.filter((call) => !operation || call.operation === operation),
    resetCalls: () => {
      state.calls = [];
    },
    intercept: (handler) => {
      state.intercept = handler;
    },
    async createTable(TableName, { hash = "id", hashType = "S", range, rangeType = "S", ...rest } = {}) {
      const keys = [[hash, hashType, "HASH"], ...(range ? [[range, rangeType, "RANGE"]] : [])];

      await client.createTable({
        TableName,
        KeySchema: keys.map(([AttributeName, , KeyType]) => ({ AttributeName, KeyType })),
        AttributeDefinitions: keys.map(([AttributeName, AttributeType]) => ({ AttributeName, AttributeType })),
        ProvisionedThroughput: { ReadCapacityUnits: 5, WriteCapacityUnits: 5 },
        ...rest,
      });

      while ((await client.describeTable({ TableName })).Table.TableStatus !== "ACTIVE") {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    },
    async stop() {
      client.destroy();
      proxy.closeAllConnections();
      await new Promise((resolve) => proxy.close(resolve));
      await new Promise((resolve) => emulator.close(resolve));
    },
  };
}
