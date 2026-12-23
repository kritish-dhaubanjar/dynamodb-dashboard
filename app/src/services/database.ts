import axios from "axios";
import ROUTES from "../constants/routes";
import { interpolate } from "../utils/string";

export async function connect(body: object) {
  const { data } = await axios.put(ROUTES.DATABASE.CONNECT, body);

  return data;
}

export async function disconnect() {
  const { data } = await axios.put(ROUTES.DATABASE.DISCONNECT, {});

  return data;
}

export type Connection = { id: string; name: string; region?: string; endpoint?: string };

export async function getConnections(): Promise<Connection[]> {
  const { data } = await axios.get(ROUTES.DATABASE.CONNECTIONS);

  return data;
}

export async function addConnection(body: { name: string; credentials: object }): Promise<Connection> {
  const { data } = await axios.post(ROUTES.DATABASE.CONNECTIONS, body);

  return data;
}

export async function removeConnection(id: string) {
  await axios.delete(interpolate(ROUTES.DATABASE.CONNECTION, { id }));
}
