import net from "net";
import path from "path";
import { once } from "events";
import { spawn } from "child_process";

const cli = path.resolve(import.meta.dirname, "../../build/bin/cli.js");

async function getFreePort() {
  const server = net.createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));

  return port;
}

/**
 * Starts the compiled dashboard on a free port, connected to `endpoint`.
 */
export async function startDashboard({ endpoint, args = [], env = {} }) {
  const port = await getFreePort();

  const child = spawn(process.execPath, [cli, "start", "--host", "127.0.0.1", "--port", String(port), ...args], {
    // Do not inherit AWS_* variables or profiles from the developer's machine.
    env: {
      PATH: process.env.PATH,
      HOME: import.meta.dirname,
      AWS_REGION: "us-west-2",
      AWS_ENDPOINT: endpoint,
      AWS_ACCESS_KEY_ID: "fake",
      AWS_SECRET_ACCESS_KEY: "fake",
      ...env,
    },
    cwd: import.meta.dirname,
  });

  let output = "";

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Dashboard did not start:\n${output}`)), 15_000);
    const onData = (data) => {
      output += data;
      if (output.includes("started at")) {
        clearTimeout(timer);
        resolve();
      }
    };

    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Dashboard exited with ${code}:\n${output}`));
    });
  });

  const origin = `http://127.0.0.1:${port}`;

  return {
    port,
    child,
    origin,
    output: () => output,
    /** Sends JSON (or FormData) to the API and returns `{ status, body }`. */
    async request(method, url, payload, headers = {}) {
      const isForm = payload instanceof FormData;

      const response = await fetch(`${origin}/dynamodb/api${url}`, {
        method,
        headers: { ...(payload && !isForm && { "content-type": "application/json" }), ...headers },
        body: isForm || payload === undefined ? payload : JSON.stringify(payload),
      });

      const text = await response.text();

      let body = text;
      try {
        body = JSON.parse(text);
      } catch {
        // Not every endpoint returns JSON.
      }

      return { status: response.status, body };
    },
    async stop() {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const exited = once(child, "exit");
      child.kill("SIGKILL");
      await exited;
    },
  };
}
