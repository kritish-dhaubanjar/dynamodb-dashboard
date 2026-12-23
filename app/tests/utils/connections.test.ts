import { beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosHeaders } from "axios";

const load = () => {
  vi.resetModules();

  return import("@/utils/connections");
};

const createStorage = () => {
  const items = new Map<string, string>();

  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  };
};

describe("connections", () => {
  beforeEach(() => {
    vi.stubGlobal("sessionStorage", createStorage());
    vi.stubGlobal("localStorage", createStorage());

    return () => vi.unstubAllGlobals();
  });

  it("starts with the default connection", async () => {
    expect((await load()).getConnectionId()).toBe("default");
  });

  it("keeps the connection of the page until it is loaded again", async () => {
    const { getConnectionId, selectConnection } = await load();
    selectConnection("a");

    expect(getConnectionId()).toBe("default");
    expect((await load()).getConnectionId()).toBe("a");
  });

  it("does not change the connection of another tab", async () => {
    (await load()).selectConnection("a");
    localStorage.setItem("connection", "b"); // selected in another tab

    expect((await load()).getConnectionId()).toBe("a");
  });

  it("starts a new tab with the connection that was selected last, and stays with it", async () => {
    localStorage.setItem("connection", "b");
    expect((await load()).getConnectionId()).toBe("b");

    localStorage.setItem("connection", "c");
    expect((await load()).getConnectionId()).toBe("b");
  });

  it("only adds the header to requests to the dashboard", async () => {
    const { addConnectionHeader, CONNECTION_HEADER } = await load();
    const headerOf = (url: string) =>
      addConnectionHeader({ url, headers: new AxiosHeaders() }).headers.get(CONNECTION_HEADER);

    expect(headerOf("/tables")).toBe("default");
    expect(headerOf("https://api.github.com/repos")).toBeUndefined();
  });

  it("recognizes connections that do not exist anymore", async () => {
    const { isUnknownConnection } = await load();

    expect(isUnknownConnection({ response: { status: 410, data: { name: "UnknownConnection" } } })).toBe(true);
    expect(isUnknownConnection({ response: { status: 400, data: {} } })).toBe(false);
    expect(isUnknownConnection(new Error("Network Error"))).toBe(false);
  });
});
