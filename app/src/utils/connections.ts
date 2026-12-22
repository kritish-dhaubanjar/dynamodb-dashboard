import type { InternalAxiosRequestConfig } from "axios";

export const DEFAULT_CONNECTION_ID = "default";
export const CONNECTION_HEADER = "x-connection-id";

const STORAGE_KEY = "connection";

function read(storage: Storage) {
  try {
    return storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Each tab has its own connection, and a new tab starts with the one that was selected last. The connection is read
 * once, so that a page keeps using the database that it shows.
 */
const connectionId = read(sessionStorage) ?? read(localStorage) ?? DEFAULT_CONNECTION_ID;

if (connectionId !== DEFAULT_CONNECTION_ID) {
  sessionStorage.setItem(STORAGE_KEY, connectionId);
}

export const getConnectionId = () => connectionId;

/**
 * The page has to be loaded again for this to have an effect.
 */
export function selectConnection(id: string) {
  sessionStorage.setItem(STORAGE_KEY, id);
  localStorage.setItem(STORAGE_KEY, id);
}

/**
 * Only the API of the dashboard has relative URLs. Other servers would refuse the header.
 */
export function addConnectionHeader(config: InternalAxiosRequestConfig) {
  if (config.url?.startsWith("/")) {
    config.headers.set(CONNECTION_HEADER, getConnectionId());
  }

  return config;
}

/**
 * Connections are lost when the dashboard restarts.
 */
export const isUnknownConnection = (error: any): boolean =>
  error?.response?.status === 410 && error.response.data?.name === "UnknownConnection";
