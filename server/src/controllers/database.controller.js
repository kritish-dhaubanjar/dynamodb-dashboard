import EventEmitter from "events";
import AWS from "../config/aws";
import DatabaseServiceProvider from "../services/database.service";
import { EVENTS } from "../constants/event";

/**
 * Each restore has its own emitter and abort controller, so that restores do not affect each other.
 *
 * @type {Map<string, { eventEmitter: EventEmitter, abortController: AbortController, isStarted: boolean }>}
 */
const restores = new Map();

function getRestore(uid) {
  if (!restores.has(uid)) {
    const eventEmitter = new EventEmitter();
    eventEmitter.once(EVENTS.CLOSE, () => restores.delete(uid));

    restores.set(uid, { eventEmitter, abortController: new AbortController(), isStarted: false });
  }

  return restores.get(uid);
}

export async function index(req, res, next) {
  try {
    const { credentials } = req.body;
    const DatabaseService = new DatabaseServiceProvider(AWS, credentials);
    const data = await DatabaseService.all();

    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function connect(req, res, next) {
  try {
    const { credentials } = req.body;
    const DatabaseService = new DatabaseServiceProvider();
    const data = await DatabaseService.update(credentials);

    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function disconnect(_req, res, next) {
  try {
    const DatabaseService = new DatabaseServiceProvider();
    const data = await DatabaseService.reset();

    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function stream(req, res, _next) {
  const { uid } = req.params;
  const session = getRestore(uid);

  const listeners = Object.values(EVENTS).map((event) => {
    const listener = (_uid, payload = {}) => res.write(`data: ${JSON.stringify({ ...payload, event })}\n\n`);
    session.eventEmitter.on(event, listener);

    return [event, listener];
  });

  // The restore itself continues when its page is closed, unless it is aborted.
  res.on("close", () => {
    listeners.forEach(([event, listener]) => session.eventEmitter.off(event, listener));

    if (!session.isStarted) {
      restores.delete(uid);
    }
  });

  res.writeHead(200, {
    Connection: "keep-alive",
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
  });

  res.write(`data: ${JSON.stringify({ uid, event: EVENTS.ACK })}\n\n`);
}

export async function restore(req, res, next) {
  try {
    const { uid } = req.params;
    const { credentials, tables, isSchemaOnly } = req.body;

    const session = getRestore(uid);

    if (session.isStarted) {
      throw new Error("This restore has already been started.");
    }

    session.isStarted = true;

    const DatabaseService = new DatabaseServiceProvider(AWS, credentials);
    const data = DatabaseService.restore(tables, uid, isSchemaOnly, session.eventEmitter, session.abortController);

    res.json(data);
  } catch (error) {
    next(error);
  }
}

export function abort(req, res, next) {
  try {
    restores.get(req.params.uid)?.abortController.abort();

    res.json({});
  } catch (error) {
    next(error);
  }
}
