import { EditorView } from "codemirror";
import { isolateHistory } from "@codemirror/commands";

import { formatJson } from "@/utils/json";

const isBlank = (char: string) => char !== undefined && " \t\r\n".includes(char);

/** Changes that turn text into formatted, given that they only differ in the whitespace between tokens. */
const getWhitespaceChanges = (text: string, formatted: string) => {
  const changes = [];

  let from = 0;
  let start = 0;

  while (from < text.length || start < formatted.length) {
    if (text[from] === formatted[start]) {
      from++;
      start++;
      continue;
    }

    let to = from;
    let end = start;

    while (isBlank(text[to])) to++;
    while (isBlank(formatted[end])) end++;

    changes.push({ from, to, insert: formatted.slice(start, end) });

    from = to;
    start = end;
  }

  return changes;
};

export const formatDocument = (view: EditorView) => {
  const text = view.state.doc.toString();
  const formatted = formatJson(text);

  if (formatted === null) return;

  // The editor may be padded with blank lines at the end, keep them
  const padding = text.slice(text.trimEnd().length);
  const changes = getWhitespaceChanges(text, formatted + padding);

  if (!changes.length) return;

  // Changing only the whitespace keeps the cursor on the same token
  view.dispatch({
    changes,
    scrollIntoView: true,
    userEvent: "format",
    annotations: isolateHistory.of("full"),
  });
};

/**
 * Shift-Alt-F. This is not a CodeMirror key binding because those ignore Alt with a letter on macOS,
 * where it types a special character.
 */
export const formatShortcut = EditorView.domEventHandlers({
  keydown: (event, view) => {
    const isShortcut = event.shiftKey && event.altKey && !event.ctrlKey && !event.metaKey && event.keyCode === 70;

    if (isShortcut) formatDocument(view);

    return isShortcut;
  },
});
