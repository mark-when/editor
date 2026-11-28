import {
  EditorSelection,
  EditorState,
  Transaction,
  type Extension,
  type StateEffect,
} from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/**
 * The minimum host-independent surface shared by the web and WebKit hosts.
 * Hosts provide their own persistence, collaboration, and product extensions.
 */
export type CreateEditorOptions = {
  parent: HTMLElement;
  doc?: string;
  extensions?: Extension;
  initialEffects?: readonly StateEffect<any>[];
};

export const createEditor = ({
  parent,
  doc = "",
  extensions = [],
  initialEffects = [],
}: CreateEditorOptions): EditorView => {
  let state = EditorState.create({ doc, extensions });
  if (initialEffects.length) {
    state = state.update({ effects: initialEffects }).state;
  }
  return new EditorView({ state, parent });
};

export const getEditorText = (editor: EditorView) => editor.state.doc.toString();

export const replaceEditorText = (
  editor: EditorView,
  text: string,
  { addToHistory = true }: { addToHistory?: boolean } = {},
) => {
  editor.dispatch({
    changes: { from: 0, to: editor.state.doc.length, insert: text },
    ...(addToHistory ? {} : { annotations: Transaction.addToHistory.of(false) }),
  });
};

export const selectEditorRange = (
  editor: EditorView,
  from: number,
  to: number = from,
) => {
  const end = editor.state.doc.length;
  editor.dispatch({
    selection: EditorSelection.range(
      Math.max(0, Math.min(from, end)),
      Math.max(0, Math.min(to, end)),
    ),
  });
};
