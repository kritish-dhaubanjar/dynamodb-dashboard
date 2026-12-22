import EventEmitter from "events";
import { getCurrentConnection } from "../config/connections";
import DatabaseServiceProvider from "../services/database.service";
import { EVENTS } from "../constants/event";

const eventEmitter = new EventEmitter();
let abortController = new AbortController();

export async function index(req, res, next) {
  try {
    const { credentials } = req.body;
    const DatabaseService = new DatabaseServiceProvider(getCurrentConnection(), credentials);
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

  const emit = (id, event, data = {}) => {
    if (id !== uid) return;

    res.write(`data: ${JSON.stringify({ ...data, event })}\n\n`);
  };

  eventEmitter.removeAllListeners();

  eventEmitter.on(EVENTS.BEGIN, (id, payload) => emit(id, EVENTS.BEGIN, payload));
  eventEmitter.on(EVENTS.SUCCESS, (id, payload) => emit(id, EVENTS.SUCCESS, payload));
  eventEmitter.on(EVENTS.FAILURE, (id, payload) => emit(id, EVENTS.FAILURE, payload));
  eventEmitter.on(EVENTS.END, (id, payload) => emit(id, EVENTS.END, payload));
  eventEmitter.on(EVENTS.PROGRESS, (id, payload) => emit(id, EVENTS.PROGRESS, payload));
  eventEmitter.on(EVENTS.CLOSE, (id) => emit(id, EVENTS.CLOSE));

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

    abortController = new AbortController();

    const DatabaseService = new DatabaseServiceProvider(getCurrentConnection(), credentials);
    const data = DatabaseService.restore(tables, uid, isSchemaOnly, eventEmitter, abortController);

    res.json(data);
  } catch (error) {
    next(error);
  }
}

export function abort(req, res, next) {
  try {
    eventEmitter.removeAllListeners();
    abortController.abort();

    res.json({}).status(200);
  } catch (error) {
    next(error);
  }
}
