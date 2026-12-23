import { randomUUID } from "crypto";
import { AsyncLocalStorage } from "async_hooks";

export const DEFAULT_CONNECTION_ID = "default";

/**
 * The connections are only kept in memory, as they have credentials. The map is filled by ./aws.
 *
 * @type {Map<string, { id: string, name: string, aws: import("./aws").AWS }>}
 */
const connections = new Map();
const storage = new AsyncLocalStorage();

export function setDefaultConnection(aws) {
  connections.set(DEFAULT_CONNECTION_ID, { id: DEFAULT_CONNECTION_ID, name: "Default", aws });
}

/**
 * @returns {import("./aws").AWS} the connection of the request that is being handled, or else the default one
 */
export function getCurrentConnection() {
  return (storage.getStore() ?? connections.get(DEFAULT_CONNECTION_ID)).aws;
}

/**
 * @param {string} id
 * @param {function} callback
 *
 * @returns {boolean} whether the connection exists. The callback is not called if it does not.
 */
export function runWithConnection(id, callback) {
  const connection = connections.get(id);

  if (!connection) return false;

  storage.run(connection, callback);

  return true;
}

/**
 * Credentials are left out, as the list is sent to the browser.
 */
export function listConnections() {
  return Array.from(connections.values(), ({ id, name, aws }) => ({
    id,
    name,
    region: aws.AWS_REGION,
    endpoint: aws.AWS_ENDPOINT,
  }));
}

export function addConnection(name, aws) {
  const id = randomUUID();
  connections.set(id, { id, name, aws });

  return { id, name, region: aws.AWS_REGION, endpoint: aws.AWS_ENDPOINT };
}

export function removeConnection(id) {
  return id !== DEFAULT_CONNECTION_ID && connections.delete(id);
}

/**
 * Behaves as the connection of the current request, so that services do not need to know which one it is.
 *
 * @returns {import("./aws").AWS}
 */
export function createConnectionProxy() {
  return new Proxy(
    {},
    {
      get: (_target, property) => Reflect.get(getCurrentConnection(), property),
      set: (_target, property, value) => Reflect.set(getCurrentConnection(), property, value),
      has: (_target, property) => Reflect.has(getCurrentConnection(), property),
    },
  );
}
