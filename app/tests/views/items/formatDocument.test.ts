import { EditorView } from "codemirror";
import { StateEffect } from "@codemirror/state";
import { undo, undoDepth } from "@codemirror/commands";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import codeMirrorConfig from "@/views/items/codeMirrorConfig";
import { formatDocument, formatShortcut } from "@/views/items/formatDocument";

const MINIFIED = '{"id":"a b","n":12345678901234567890,"list":[1,{}]}';
const FORMATTED = '{\n  "id": "a b",\n  "n": 12345678901234567890,\n  "list": [\n    1,\n    {}\n  ]\n}';

let view: EditorView;

const text = () => view.state.doc.toString();

const type = (insert: string) =>
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert },
    selection: { anchor: insert.length },
    userEvent: "input.type",
  });

const press = (init: KeyboardEventInit & { keyCode: number }) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  // happy-dom ignores keyCode in the event init
  Object.defineProperty(event, "keyCode", { value: init.keyCode });
  view.contentDOM.dispatchEvent(event);

  return event;
};

beforeEach(() => {
  const parent = document.createElement("div");
  const textArea = document.createElement("textarea");
  parent.append(textArea);
  document.body.append(parent);

  view = codeMirrorConfig({ value: textArea }, { value: "" });
  view.dispatch({ effects: StateEffect.appendConfig.of(formatShortcut) });
});

afterEach(() => {
  view.destroy();
  document.body.innerHTML = "";
});

describe("formatDocument", () => {
  it("formats the document as a single undo step", () => {
    type(MINIFIED);
    const depth = undoDepth(view.state);

    formatDocument(view);
    expect(text()).toBe(FORMATTED);
    expect(undoDepth(view.state)).toBe(depth + 1);

    undo(view);
    expect(text()).toBe(MINIFIED);
  });

  it("is undone separately from typing that follows immediately", () => {
    type(MINIFIED);
    formatDocument(view);
    view.dispatch({ changes: { from: text().length, insert: " " }, userEvent: "input.type" });

    undo(view);
    expect(text()).toBe(FORMATTED);
  });

  it.each(['{"id":"1",}', '{"id":', ""])("leaves invalid JSON untouched: %j", (invalid) => {
    type(invalid);
    const { state } = view;

    formatDocument(view);

    expect(view.state).toBe(state);
  });

  it("does nothing when already formatted, including blank lines at the end", () => {
    type(FORMATTED + "\n\n\n");
    const { state } = view;

    formatDocument(view);

    expect(view.state).toBe(state);
  });

  it.each([MINIFIED, FORMATTED.replace(/\n */g, "\n\t\t")])("keeps the cursor on the same token", (source) => {
    type(source);
    view.dispatch({ selection: { anchor: source.indexOf('st"') } });

    formatDocument(view);

    expect(text()).toBe(FORMATTED);
    expect(text().slice(view.state.selection.main.head)).toMatch(/^st": \[/);
  });
});

describe("formatShortcut", () => {
  it.each([
    ["Windows and Linux", "F"],
    ["macOS, where Alt types a special character", "Ï"],
  ])("formats on Shift-Alt-F: %s", (_, key) => {
    type(MINIFIED);

    const event = press({ key, code: "KeyF", keyCode: 70, shiftKey: true, altKey: true });

    expect(text()).toBe(FORMATTED);
    expect(event.defaultPrevented).toBe(true);
  });

  it("does not type a special character when the JSON is invalid", () => {
    type("{");

    const event = press({ key: "Ï", code: "KeyF", keyCode: 70, shiftKey: true, altKey: true });

    expect(text()).toBe("{");
    expect(event.defaultPrevented).toBe(true);
  });

  it.each([
    ["Shift-F", { shiftKey: true }],
    ["Alt-F", { altKey: true }],
    ["Ctrl-Shift-Alt-F", { shiftKey: true, altKey: true, ctrlKey: true }],
  ])("ignores %s", (_, modifiers) => {
    type(MINIFIED);

    press({ key: "F", code: "KeyF", keyCode: 70, ...modifiers });

    expect(text()).toBe(MINIFIED);
  });
});
