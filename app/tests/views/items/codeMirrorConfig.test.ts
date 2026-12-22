import { mount } from "@vue/test-utils";
import { EditorView } from "codemirror";
import { undo } from "@codemirror/commands";
import { defineComponent, h, onMounted, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setDarkReader } from "@/utils/theme";
import codeMirrorConfig from "@/views/items/codeMirrorConfig";

vi.mock("darkreader", () => ({ enable: vi.fn(), disable: vi.fn(), setFetchMethod: vi.fn() }));

const views: EditorView[] = [];

const createEditor = (editItem = {}) => {
  const textarea = document.createElement("textarea");
  document.body.appendChild(textarea);

  const view = codeMirrorConfig({ value: textarea }, editItem);
  views.push(view);

  return view;
};

const isDark = (view: EditorView) => view.state.facet(EditorView.darkTheme);
// basicSetup hides the native caret and draws a .cm-cursor element once the editor has a layout
const caretColor = (view: EditorView) => {
  const cursor = view.scrollDOM.appendChild(document.createElement("div"));
  cursor.className = "cm-cursor";

  return getComputedStyle(cursor).borderLeftColor;
};
const backgroundColor = (view: EditorView) => getComputedStyle(view.dom).backgroundColor;

beforeEach(() => localStorage.clear());

afterEach(() => {
  views.splice(0).forEach((view) => view.destroy());
  document.body.innerHTML = "";
});

describe("codeMirrorConfig theme", () => {
  it("creates a light editor with a dark caret in light mode", () => {
    const view = createEditor();

    expect(isDark(view)).toBe(false);
    expect(caretColor(view)).toBe("#000000");
    expect(backgroundColor(view)).toBe("#ffffff");
  });

  it("creates a oneDark editor with a white caret in dark mode", () => {
    setDarkReader(true);
    const view = createEditor();

    expect(isDark(view)).toBe(true);
    expect(caretColor(view)).toBe("#ffffff");
    expect(backgroundColor(view)).toBe("#282c34");
  });

  it("switches every open editor when the theme is toggled", () => {
    const editors = [createEditor(), createEditor()];

    setDarkReader(true);
    expect(editors.map(isDark)).toEqual([true, true]);
    expect(editors.map(caretColor)).toEqual(["#ffffff", "#ffffff"]);

    setDarkReader(false);
    expect(editors.map(isDark)).toEqual([false, false]);
    expect(editors.map(caretColor)).toEqual(["#000000", "#000000"]);
  });

  it("keeps the content, cursor and undo history when the theme is toggled", () => {
    const editItem = ref("");
    const view = createEditor(editItem);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: '{"id": 1}' }, selection: { anchor: 4 } });

    setDarkReader(true);

    expect(isDark(view)).toBe(true);
    expect(view.state.doc.toString()).toBe('{"id": 1}');
    expect(editItem.value).toBe('{"id": 1}');
    expect(view.state.selection.main.head).toBe(4);

    undo(view);
    expect(view.state.doc.toString()).toBe("{}");
  });

  it("stops following the theme once the editor is destroyed", () => {
    const view = createEditor();
    const dispatch = vi.spyOn(view, "dispatch");

    setDarkReader(true);
    expect(dispatch).toHaveBeenCalledTimes(1);

    view.destroy();
    setDarkReader(false);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("destroys the editor when its component is unmounted", () => {
    let view!: EditorView;
    const wrapper = mount(
      defineComponent(() => {
        const textAreaRef = ref(null);
        onMounted(() => (view = codeMirrorConfig(textAreaRef, {})));

        return () => h("div", h("textarea", { ref: textAreaRef }));
      }),
    );
    const dispatch = vi.spyOn(view, "dispatch");
    const destroy = vi.spyOn(view, "destroy");

    wrapper.unmount();
    setDarkReader(true);

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
