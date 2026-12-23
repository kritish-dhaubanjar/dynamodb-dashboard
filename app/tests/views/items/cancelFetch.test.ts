import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import store from "@/store";
import HomeTable from "@/views/items/HomeTable.vue";
import RetrieveNext from "@/components/app/retrieve-next.vue";
import * as tableService from "@/services/table";

vi.mock("@/services/table");

const table = {
  TableName: "users",
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
};

type Pending = { signal: AbortSignal; resolve: (id: string, LastEvaluatedKey?: object) => void };

describe("fetching items", () => {
  let wrapper: VueWrapper;
  let router: Router;
  let requests: Pending[];

  const ids = () => store.ui.state.table.rows.map(({ id }: { id: string }) => id);
  const cancelButton = () =>
    wrapper
      .findComponent(RetrieveNext)
      .findAll("button")
      .find((button) => button.text() === "Cancel");

  beforeEach(async () => {
    requests = [];

    vi.mocked(tableService.getTables).mockResolvedValue(["users"]);
    vi.mocked(tableService.getTable).mockResolvedValue(table);
    vi.spyOn(axios, "post").mockImplementation(
      (_url, _body, config) =>
        new Promise((resolve, reject) => {
          const signal = config?.signal as AbortSignal;
          signal.addEventListener("abort", () => reject(new axios.CanceledError()));
          requests.push({
            signal,
            resolve: (id, LastEvaluatedKey) =>
              resolve({ data: { Items: [{ id }], Count: 1, ScannedCount: 1, LastEvaluatedKey } }),
          });
        }),
    );

    router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:all(.*)*", name: "home", component: HomeTable }],
    });
    // The page reads the address of the window when it is opened.
    window.history.replaceState({}, "", "/?tableName=users");
    await router.push("/?tableName=users");

    wrapper = mount(HomeTable, {
      shallow: true,
      global: {
        plugins: [router],
        provide: { store },
        stubs: { RetrieveNext: false, ItemList: { template: "<div><slot /></div>" } },
      },
    });
    await flushPromises();
  });

  afterEach(() => wrapper.unmount());

  it("can be canceled, and continued later", async () => {
    requests[0].resolve("1", { id: "1" });
    await flushPromises();
    expect(ids()).toEqual(["1"]);
    expect(cancelButton()).toBeUndefined();

    wrapper.findComponent(RetrieveNext).vm.$emit("next");
    await flushPromises();
    await cancelButton()!.trigger("click");
    await flushPromises();

    expect(requests[1].signal.aborted).toBe(true);
    expect(ids()).toEqual(["1"]);
    expect(store.dynamodb.state.ExclusiveStartKey).toEqual({ id: "1" });
    expect(store.ui.state.isLoading).toBe(false);
    expect(cancelButton()).toBeUndefined();

    wrapper.findComponent(RetrieveNext).vm.$emit("next");
    await flushPromises();
    requests[2].resolve("2");
    await flushPromises();
    expect(ids()).toEqual(["1", "2"]);
  });

  it("is canceled by a newer request", async () => {
    await router.push({ query: { ...router.currentRoute.value.query, requestId: "2" } });
    await flushPromises();

    expect(requests).toHaveLength(2);
    expect(requests[0].signal.aborted).toBe(true);

    requests[1].resolve("new");
    await flushPromises();
    expect(ids()).toEqual(["new"]);
  });

  it("is canceled when the page is left", () => {
    wrapper.unmount();

    expect(requests[0].signal.aborted).toBe(true);
  });
});
