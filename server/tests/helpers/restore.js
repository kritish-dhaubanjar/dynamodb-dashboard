/** Opens the event stream of a restore and collects its events. */
export async function openStream(dashboard, uid) {
  const controller = new AbortController();
  const response = await fetch(`${dashboard.origin}/dynamodb/api/database/stream/${uid}`, {
    signal: controller.signal,
  });

  const events = [];
  const waiting = new Set();

  const notify = () => waiting.forEach((check) => check());

  (async () => {
    const decoder = new TextDecoder();
    let buffer = "";

    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const messages = buffer.split("\n\n");
      buffer = messages.pop();
      messages.forEach((message) => events.push(JSON.parse(message.replace(/^data: /, ""))));
      notify();
    }
  })().catch(() => {});

  const waitFor = (event, timeout = 10_000) =>
    new Promise((resolve, reject) => {
      const check = () => {
        const match = events.find((item) => item.event === event);
        if (!match) return;
        clearTimeout(timer);
        waiting.delete(check);
        resolve(match);
      };

      const timer = setTimeout(() => {
        waiting.delete(check);
        reject(new Error(`No ${event} event for ${uid}: ${JSON.stringify(events)}`));
      }, timeout);

      waiting.add(check);
      check();
    });

  await waitFor("ACK");

  return { events, waitFor, close: () => controller.abort() };
}

/** The connection details of an emulator, as sent by the "Restore tables" page. */
export function credentialsOf(endpoint) {
  return {
    AWS_REGION: "us-west-2",
    AWS_ENDPOINT: endpoint,
    AWS_ACCESS_KEY_ID: "fake",
    AWS_SECRET_ACCESS_KEY: "fake",
  };
}
