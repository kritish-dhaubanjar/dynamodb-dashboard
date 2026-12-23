import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { EditorView } from "@codemirror/view";
import { createMemoryHistory, createRouter } from "vue-router";

import store from "@/store";
import CreateTable from "@/views/table/CreateTable.vue";
import * as tableService from "@/services/table";

vi.mock("@/services/table");

const table = {
  TableName: "users",
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
  BillingMode: "PAY_PER_REQUEST",
};

describe("CreateTable", () => {
  let wrapper: VueWrapper;

  const button = (text: string) => wrapper.findAll("button").find((item) => item.text().endsWith(text))!;
  const editor = () => EditorView.findFromDOM(wrapper.find(".cm-editor").element as HTMLElement)!;

  const type = async (text: string) => {
    editor().dispatch({ changes: { from: 0, to: editor().state.doc.length, insert: text } });
    await flushPromises();
  };

  beforeEach(async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", name: "home", component: CreateTable }],
    });

    wrapper = mount(CreateTable, { attachTo: document.body, global: { plugins: [router], provide: { store } } });
    await wrapper.find('input[placeholder="Enter name for table"]').setValue("from-form");
    await button("JSON").trigger("click");
    await vi.waitUntil(() => wrapper.find(".cm-editor").exists());
    await flushPromises();
  });

  afterEach(() => wrapper.unmount());

  it("starts from what was entered in the form", () => {
    expect(JSON.parse(editor().state.doc.toString()).TableName).toBe("from-form");
  });

  it("creates the table that is defined in the editor", async () => {
    await type(JSON.stringify({ Table: { ...table, StreamSpecification: { StreamEnabled: true } } }));
    expect(wrapper.text()).toContain("will not be applied: StreamSpecification");

    await button("Create Table").trigger("click");
    await flushPromises();

    expect(tableService.createTable).toHaveBeenCalledWith(table);
  });

  it("cannot create a table that is not valid", async () => {
    await type("{}");

    expect(wrapper.text()).toContain("Missing: TableName");
    expect(button("Create Table").attributes("disabled")).toBeDefined();
  });

  it("opens a file", async () => {
    const input = wrapper.find("#table-json-file");
    Object.defineProperty(input.element, "files", { value: [new File([JSON.stringify(table)], "table.json")] });
    await input.trigger("change");
    await flushPromises();

    expect(editor().state.doc.toString()).toBe(JSON.stringify(table));
  });

  it("goes back to the form", async () => {
    await button("Form").trigger("click");
    await button("Create Table").trigger("click");
    await flushPromises();

    expect(tableService.createTable).toHaveBeenCalledWith(expect.objectContaining({ TableName: "from-form" }));
  });
});
