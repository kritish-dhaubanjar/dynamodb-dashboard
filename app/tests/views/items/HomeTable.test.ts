import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";

import store from "@/store";
import HomeTable from "@/views/items/HomeTable.vue";
import * as itemService from "@/services/item";
import * as tableService from "@/services/table";

vi.mock("@/services/item");
vi.mock("@/services/table");

const table = {
  TableName: "users",
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [
    { AttributeName: "id", AttributeType: "S" },
    { AttributeName: "email", AttributeType: "S" },
  ],
  GlobalSecondaryIndexes: [{ IndexName: "by-email", KeySchema: [{ AttributeName: "email", KeyType: "HASH" }] }],
  LocalSecondaryIndexes: [
    {
      IndexName: "by-id-and-email",
      KeySchema: [
        { AttributeName: "id", KeyType: "HASH" },
        { AttributeName: "email", KeyType: "RANGE" },
      ],
    },
  ],
};

describe("HomeTable", () => {
  let wrapper: VueWrapper;

  const open = async (query: Record<string, string>) => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:all(.*)*", name: "home", component: HomeTable }],
    });

    const search = new URLSearchParams({ tableName: "users", ...query });
    // The page reads the address of the window when it is opened.
    window.history.replaceState({}, "", `/?${search}`);
    await router.push(`/?${search}`);

    wrapper = mount(HomeTable, {
      shallow: true,
      global: { plugins: [router], provide: { store } },
    });
    await flushPromises();

    return router.currentRoute.value.query;
  };

  const parameters = (scan: object[]) =>
    encodeURIComponent(
      JSON.stringify({
        keys: { pk: { value: "", condition: "=" }, sk: { value1: "", condition: "=", scanIndexForward: true } },
        scan,
      }),
    );

  beforeEach(() => {
    vi.mocked(tableService.getTables).mockResolvedValue(["users"]);
    vi.mocked(tableService.getTable).mockResolvedValue(table);
    vi.mocked(itemService.scanItems).mockResolvedValue({ Items: [], Count: 0, ScannedCount: 0 });
    vi.mocked(itemService.queryItems).mockResolvedValue({ Items: [], Count: 0, ScannedCount: 0 });
  });

  afterEach(() => wrapper.unmount());

  it.each([
    ["by-email", "by-email"],
    ["by-id-and-email", "by-id-and-email"],
    ["users", "users"],
    ["unknown", "users"],
  ])("opens the index %s of the address as %s", async (indexName, expected) => {
    expect((await open({ indexName })).indexName).toBe(expected);
  });

  describe("Truncate Table dialog", () => {
    const text = () => wrapper.find("#truncate-table-modal .modal-body").text().replace(/\s+/g, " ");

    it("says that every item is deleted when there is no filter", async () => {
      await open({ indexName: "users" });

      expect(text()).toContain("all items");
      expect(text()).not.toContain("Only");
    });

    it("says which items are deleted when a filter is active", async () => {
      await open({
        indexName: "users",
        parameters: parameters([{ name: "first-name", type: "S", value: "Ada", condition: "=" }]),
      });

      expect(text()).toContain("Only the items that match");
      expect(text()).toContain('first-name = "Ada"');
    });

    it("says which items are deleted when an index is selected", async () => {
      await open({ indexName: "by-email", parameters: parameters([]) });

      expect(text()).toContain("Only the items in the index by-email");
    });
  });
});
