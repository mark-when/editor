import { Compartment, type Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

export type EditorAppearance = {
  fontFamily: string;
  fontSize: number;
};

const appearanceCompartment = new Compartment();

const normalizeAppearance = ({ fontFamily, fontSize }: EditorAppearance): EditorAppearance => ({
  fontFamily: fontFamily.trim() || "ui-monospace, monospace",
  fontSize: Math.max(8, Math.min(20, fontSize)),
});

const createAppearanceTheme = (appearance: EditorAppearance): Extension => {
  const { fontFamily, fontSize } = normalizeAppearance(appearance);
  const fontSizeCSS = `${fontSize}px`;

  // Use a CodeMirror theme rather than host CSS. Theme modules are installed
  // after CodeMirror's base monospace rule, so every consumer gets the same
  // precedence without relying on selector specificity or !important.
  return EditorView.theme({
    "&": { fontSize: fontSizeCSS },
    ".cm-scroller": { fontFamily },
    ".cm-content": { fontFamily },
    ".cm-gutters": { fontFamily },
    ".cm-tooltip": { fontFamily },
    ".cm-panels": { fontFamily },
  });
};

/** Install a reconfigurable shared base font treatment for an editor. */
export const editorAppearanceExtension = (appearance: EditorAppearance): Extension =>
  appearanceCompartment.of(createAppearanceTheme(appearance));

/** Update an editor's base font treatment without recreating the editor. */
export const setEditorAppearance = (editor: EditorView, appearance: EditorAppearance) => {
  editor.dispatch({
    effects: appearanceCompartment.reconfigure(createAppearanceTheme(appearance)),
  });
};
