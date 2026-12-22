import { beforeEach, describe, expect, it, vi } from "vitest";

import { loadAttributes, saveAttributes, selectHeaders } from "@/utils/attributes";

describe("selectHeaders", () => {
  const headers = ["id", "sk", "a", "b"];

  it("shows all the attributes when none is selected", () => {
    expect(selectHeaders(headers, [])).toEqual(headers);
  });

  it("shows the partition key and the selected attributes, in the order of selection", () => {
    expect(selectHeaders(headers, ["b", "a"])).toEqual(["id", "b", "a"]);
    expect(selectHeaders(headers, ["id", "a"])).toEqual(["id", "a"]);
  });

  it("keeps a selected attribute that the loaded items do not have", () => {
    expect(selectHeaders(headers, ["missing"])).toEqual(["id", "missing"]);
  });

  it("shows nothing before a table is loaded", () => {
    expect(selectHeaders([], ["a"])).toEqual([]);
  });
});

describe("the saved selection", () => {
  beforeEach(() => {
    const items = new Map<string, string>();

    vi.stubGlobal("localStorage", {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key),
    });

    return () => vi.unstubAllGlobals();
  });

  it("is separate for each table", () => {
    saveAttributes("users", ["name", "a,b"]);

    expect(loadAttributes("users")).toEqual(["name", "a,b"]);
    expect(loadAttributes("orders")).toEqual([]);
  });

  it("is removed when it is empty", () => {
    saveAttributes("users", ["name"]);
    saveAttributes("users", []);

    expect(loadAttributes("users")).toEqual([]);
    expect(localStorage.getItem("attributes:users")).toBeNull();
  });

  it("ignores values that cannot be used", () => {
    localStorage.setItem("attributes:users", "{");
    expect(loadAttributes("users")).toEqual([]);

    localStorage.setItem("attributes:users", '["name", 1]');
    expect(loadAttributes("users")).toEqual(["name"]);
  });
});
