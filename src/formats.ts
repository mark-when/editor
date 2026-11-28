import { Compartment, type Extension } from "@codemirror/state";
import { markdown } from "@codemirror/lang-markdown";
import type { EditorView } from "@codemirror/view";
import {
  createMarkwhenSyntaxExtension,
  createParseMessagesExtension,
  markwhenField,
} from "./markwhen";

export type DocumentFormat = "markwhen" | "markdown";
export type MarkdownExtensionConfig = Parameters<typeof markdown>[0];

/** The shared Markdown language extension, customizable for host-specific code languages. */
export const createMarkdownExtension = (
  config: MarkdownExtensionConfig = {},
): ReturnType<typeof markdown> => markdown(config);

/**
 * The minimum common document-language layer. Hosts may add product-specific
 * behavior (toolbars, media, collaboration), but should use this for format
 * semantics so Markwhen and Markdown do not drift between surfaces.
 */
export const createDocumentExtensions = (
  format: DocumentFormat,
  markdownConfig: MarkdownExtensionConfig = {},
): Extension[] => [
  createMarkdownExtension(markdownConfig),
  ...(format === "markwhen"
    ? [
        markwhenField.extension,
        createMarkwhenSyntaxExtension(),
        createParseMessagesExtension(),
      ]
    : []),
];

const documentFormatCompartment = new Compartment();

/** Install a document-format layer that can later be reconfigured in-place. */
export const documentFormatExtension = (
  format: DocumentFormat,
  markdownConfig: MarkdownExtensionConfig = {},
): Extension => documentFormatCompartment.of(
  createDocumentExtensions(format, markdownConfig),
);

/** Change an existing editor between Markdown and Markwhen without recreating it. */
export const setDocumentFormat = (
  editor: EditorView,
  format: DocumentFormat,
  markdownConfig: MarkdownExtensionConfig = {},
) => {
  editor.dispatch({
    effects: documentFormatCompartment.reconfigure(
      createDocumentExtensions(format, markdownConfig),
    ),
  });
};
