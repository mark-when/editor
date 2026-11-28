import { defaultKeymap, history, historyKeymap, undo, redo } from "@codemirror/commands";
import { syntaxHighlighting, defaultHighlightStyle } from "@codemirror/language";
import { Compartment, EditorSelection } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { parse } from "@markwhen/parser";
import {
  createEditor,
  createDateCompletionExtension,
  documentFormatExtension,
  editorAppearanceExtension,
  replaceEditorText,
  selectEditorRange,
  setEditorAppearance,
  setDocumentFormat,
  type DocumentFormat,
} from "./index";
import { parseResult } from "./markwhen";
import "./style.css";

type EditorCommand =
  | { type: "load"; payload: { text: string; documentType?: "markwhen" | "markdown" } }
  | { type: "replace"; payload: { from: number; to: number; text: string } }
  | { type: "select"; payload: { from: number; to: number } }
  | { type: "command"; payload: { name: "focus" | "undo" | "redo" | "getState" } }
  | { type: "appearance"; payload: { theme: "light" | "dark" } }
  | { type: "editorAppearance"; payload: { font: string; fontSize: number } };

type NativeMessage = {
  type: string;
  payload?: unknown;
};

declare global {
  interface Window {
    meridiemEditor: { receive: (message: EditorCommand) => void };
    webkit?: {
      messageHandlers?: {
        meridiemEditor?: { postMessage: (message: NativeMessage) => void };
      };
    };
  }
}

const container = document.querySelector<HTMLElement>("#editor");
if (!container) throw new Error("Missing editor container");

const post = (type: string, payload?: unknown) => {
  const message = { type, payload };
  window.webkit?.messageHandlers?.meridiemEditor?.postMessage(message);
  window.dispatchEvent(new CustomEvent("meridiem-editor", { detail: message }));
};

const text = () => editor.state.doc.toString();
let documentType: DocumentFormat = "markwhen";
const dateCompletionCompartment = new Compartment();
const historyCompartment = new Compartment();

const fontStacks: Record<string, string> = {
  "iA-Mono": '"iA-Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  "iA-Duo": '"iA-Duo", ui-monospace, SFMono-Regular, Menlo, monospace',
  "iA-Quattro": '"iA-Quattro", ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif',
  "system-ui": "-apple-system, BlinkMacSystemFont, system-ui, sans-serif",
};

const bundledFontFaces = `
  @font-face { font-family: "iA-Mono"; src: url("fonts/iAWriterMonoS-Regular.woff2"); font-weight: 400; font-style: normal; }
  @font-face { font-family: "iA-Mono"; src: url("fonts/iAWriterMonoS-Bold.woff2"); font-weight: 700; font-style: normal; }
  @font-face { font-family: "iA-Mono"; src: url("fonts/iAWriterMonoS-Italic.woff2"); font-weight: 400; font-style: italic; }
  @font-face { font-family: "iA-Mono"; src: url("fonts/iAWriterMonoS-BoldItalic.woff2"); font-weight: 700; font-style: italic; }
  @font-face { font-family: "iA-Duo"; src: url("fonts/iAWriterDuoS-Regular.woff2"); font-weight: 400; font-style: normal; }
  @font-face { font-family: "iA-Duo"; src: url("fonts/iAWriterDuoS-Bold.woff2"); font-weight: 700; font-style: normal; }
  @font-face { font-family: "iA-Duo"; src: url("fonts/iAWriterDuoS-Italic.woff2"); font-weight: 400; font-style: italic; }
  @font-face { font-family: "iA-Duo"; src: url("fonts/iAWriterDuoS-BoldItalic.woff2"); font-weight: 700; font-style: italic; }
  @font-face { font-family: "iA-Quattro"; src: url("fonts/iAWriterQuattroS-Regular.woff2"); font-weight: 400; font-style: normal; }
  @font-face { font-family: "iA-Quattro"; src: url("fonts/iAWriterQuattroS-Bold.woff2"); font-weight: 700; font-style: normal; }
  @font-face { font-family: "iA-Quattro"; src: url("fonts/iAWriterQuattroS-Italic.woff2"); font-weight: 400; font-style: italic; }
  @font-face { font-family: "iA-Quattro"; src: url("fonts/iAWriterQuattroS-BoldItalic.woff2"); font-weight: 700; font-style: italic; }
`;
const fontStyle = document.createElement("style");
fontStyle.textContent = bundledFontFaces;
document.head.append(fontStyle);

const parseSummary = () => {
  if (documentType === "markdown") {
    post("parseResult", { eventCount: null, messages: [] });
    return;
  }
  try {
    const result = parse(text());
    editor.dispatch({ effects: parseResult.of(result) });
    const messages = (result.parseMessages ?? []).map((message: any) => ({
      from: message.pos?.[0] ?? 0,
      to: message.pos?.[1] ?? 0,
      type: message.type ?? "info",
      message: message.message ?? message.text ?? "",
    }));
    post("parseResult", {
      eventCount: result.events.children.length,
      messages,
    });
  } catch (error) {
    post("parseResult", {
      eventCount: 0,
      messages: [
        {
          from: 0,
          to: 0,
          type: "error",
          message: error instanceof Error ? error.message : "Unable to parse document",
        },
      ],
    });
  }
};

let parseFrame: number | undefined;
const scheduleParse = () => {
  if (parseFrame !== undefined) window.cancelAnimationFrame(parseFrame);
  parseFrame = window.requestAnimationFrame(() => {
    parseFrame = undefined;
    parseSummary();
  });
};

const editor = createEditor({
  parent: container,
  extensions: [
      documentFormatExtension(documentType),
      dateCompletionCompartment.of([]),
      editorAppearanceExtension({ fontFamily: fontStacks["iA-Mono"], fontSize: 14 }),
      historyCompartment.of(history()),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      syntaxHighlighting(defaultHighlightStyle),
      EditorView.lineWrapping,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          post("textChanged", { text: update.state.doc.toString() });
          scheduleParse();
        }
        if (update.selectionSet) {
          const range = update.state.selection.main;
          post("selectionChanged", { from: range.from, to: range.to });
        }
      }),
  ],
});

const replaceDocument = (nextText: string) => {
  // A native load establishes the editor's starting document; it is not a
  // user edit and must not be the first thing Undo removes.
  // Undo belongs to the loaded note. Remove the previous history field before
  // replacing its text, then install a fresh history for subsequent edits.
  editor.dispatch({ effects: historyCompartment.reconfigure([]) });
  replaceEditorText(editor, nextText, { addToHistory: false });
  editor.dispatch({ effects: historyCompartment.reconfigure(history()) });
};

const applyEditorAppearance = (font: string, fontSize: number) => {
  setEditorAppearance(editor, {
    fontFamily: fontStacks[font] ?? fontStacks["iA-Mono"],
    fontSize,
  });
};

window.meridiemEditor = {
  receive(message) {
    switch (message.type) {
      case "load":
        documentType = message.payload.documentType ?? "markwhen";
        setDocumentFormat(editor, documentType);
        editor.dispatch({
          effects: dateCompletionCompartment.reconfigure(
            documentType === "markwhen" ? createDateCompletionExtension() : [],
          ),
        });
        replaceDocument(message.payload.text);
        editor.dispatch({ selection: EditorSelection.cursor(0) });
        break;
      case "replace": {
        const { from, to, text: insert } = message.payload;
        const end = editor.state.doc.length;
        editor.dispatch({
          changes: { from: Math.max(0, Math.min(from, end)), to: Math.max(0, Math.min(to, end)), insert },
        });
        break;
      }
      case "select":
        selectEditorRange(editor, message.payload.from, message.payload.to);
        break;
      case "command":
        if (message.payload.name === "focus") editor.focus();
        if (message.payload.name === "undo") undo(editor);
        if (message.payload.name === "redo") redo(editor);
        if (message.payload.name === "getState") {
          const range = editor.state.selection.main;
          post("state", { text: text(), selection: { from: range.from, to: range.to } });
        }
        break;
      case "appearance":
        document.documentElement.dataset.theme = message.payload.theme;
        break;
      case "editorAppearance":
        applyEditorAppearance(message.payload.font, message.payload.fontSize);
        break;
    }
  },
};

post("ready", { protocolVersion: 2 });
document.querySelector("#boot-status")?.remove();
