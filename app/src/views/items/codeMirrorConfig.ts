import * as CodeMirror from "codemirror";

import { getCurrentInstance, onUnmounted } from "vue";
import { search } from "@codemirror/search";
import { Compartment } from "@codemirror/state";
import { keymap, ViewPlugin } from "@codemirror/view";
import { oneDark } from "@codemirror/theme-one-dark";
import { linter, lintGutter } from "@codemirror/lint";
import { json, jsonParseLinter } from "@codemirror/lang-json";
import { indentWithTab, defaultKeymap } from "@codemirror/commands";

import { isDarkReaderEnabled, onThemeChange } from "@/utils/theme";

import type { Extension } from "@codemirror/state";

const Theme = CodeMirror.EditorView.theme({
  ".cm-line, .cm-line span": {
    "font-size": "13px",
    "font-weight": "bold",
    "font-family": "'JetBrains Mono', monospace !important",
  },
  ".cm-tooltip": {
    "background-color": "#3b82f6",
  },
  // https://discuss.codemirror.net/t/code-editor-with-automatic-height-that-has-a-minimum-and-maximum-height/4015/5
  "&": { maxHeight: "100%", height: "100%" },
  ".cm-gutter,.cm-content": { minHeight: "100%" },
  ".cm-scroller": { overflow: "auto" },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftWidth: "3px",
  },
});

const caret = (color: string) => ({
  ".cm-content": {
    caretColor: color,
  },

  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: color,
  },
});

const LightTheme = CodeMirror.EditorView.theme({ "&": { backgroundColor: "#ffffff" }, ...caret("#000000") });
const DarkTheme = [CodeMirror.EditorView.theme(caret("#ffffff")), oneDark];

const getColorTheme = (isDark: boolean): Extension => (isDark ? DarkTheme : LightTheme);

// Follows the light/dark switch for as long as the editor is alive
const colorTheme = (): Extension => {
  const compartment = new Compartment();

  return [
    compartment.of(getColorTheme(isDarkReaderEnabled())),
    ViewPlugin.define((view) => ({
      destroy: onThemeChange((isDark) => {
        view.dispatch({ effects: compartment.reconfigure(getColorTheme(isDark)) });
      }),
    })),
  ];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const editorFromTextArea = (textarea: any, extensions: Extension[]) => {
  const view = new CodeMirror.EditorView({
    doc: JSON.stringify({}, null, "\t"),
    extensions,
  });
  textarea.parentNode.insertBefore(view.dom, textarea);
  textarea.style.display = "none";

  return view;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const codeMirrorConfig = (textAreaRef: any, editItem: any, isReadOnly: boolean = false) => {
  const instance = editorFromTextArea(textAreaRef.value, [
    CodeMirror.basicSetup,
    json(),
    linter(jsonParseLinter()),
    lintGutter(),
    search({ top: true }),
    Theme,
    colorTheme(),
    CodeMirror.EditorView.updateListener.of((update) => {
      if (editItem) {
        editItem.value = update.state.doc.toString();
      }
    }),
    keymap.of([...defaultKeymap, indentWithTab]),
    CodeMirror.EditorView.editable.of(!isReadOnly), // Set the editor to read-only
  ]);

  if (getCurrentInstance()) {
    onUnmounted(() => instance.destroy());
  }

  return instance;
};

export default codeMirrorConfig;
