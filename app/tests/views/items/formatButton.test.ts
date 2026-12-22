import { EditorView } from "codemirror";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import EditItem from "@/views/items/EditItem.vue";
import CreateItem from "@/views/items/CreateItem.vue";

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { tableName: "users" }, query: { id: "1" } }),
  useRouter: () => ({}),
}));

vi.mock("@/services/table", () => ({
  getTable: async () => ({
    TableName: "users",
    KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
    AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
  }),
}));

vi.mock("@/services/item", () => ({
  getItem: async () => ({ Item: { id: "1" } }),
}));

const mountView = async (component) => {
  const store = { ui: { state: { isLoading: false } }, table: { state: {}, setters: { setTable: vi.fn() } } };
  const wrapper = mount(component, { attachTo: document.body, global: { provide: { store } } });
  await flushPromises();

  const editor = EditorView.findFromDOM(wrapper.element as HTMLElement)!;
  const button = wrapper.findAll("button").find((element) => element.text() === "Format")!;
  const setText = async (insert: string) => {
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert } });
    await flushPromises();
  };

  return { wrapper, editor, button, setText };
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe.each([
  ["CreateItem", CreateItem],
  ["EditItem", EditItem],
])("%s", (_, component) => {
  it("formats the item with the Format button", async () => {
    const { wrapper, editor, button, setText } = await mountView(component);
    await setText('{"id":"1","n":1.0}');

    await button.trigger("click");

    expect(editor.state.doc.toString()).toBe('{\n  "id": "1",\n  "n": 1.0\n}');
    wrapper.unmount();
  });

  it("formats the item with Shift-Alt-F", async () => {
    const { wrapper, editor, setText } = await mountView(component);
    await setText('{"id":"1"}');

    const event = new KeyboardEvent("keydown", { key: "Ï", shiftKey: true, altKey: true, cancelable: true });
    Object.defineProperty(event, "keyCode", { value: 70 });
    editor.contentDOM.dispatchEvent(event);

    expect(editor.state.doc.toString()).toBe('{\n  "id": "1"\n}');
    wrapper.unmount();
  });

  it("disables the Format button while the JSON is invalid", async () => {
    const { wrapper, button, setText } = await mountView(component);
    expect(button.attributes("disabled")).toBeUndefined();

    await setText('{"id":');

    expect(button.attributes("disabled")).toBeDefined();
    wrapper.unmount();
  });
});
