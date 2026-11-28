import { StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  ViewPlugin,
  type PluginValue,
  type ViewUpdate,
} from "@codemirror/view";
import {
  emptyTimeline,
  RangeType,
  type ParseMessage,
  type Range,
  type Timeline,
} from "@markwhen/parser";

/** A host applies this after it has parsed the editor document. */
export const parseResult = StateEffect.define<Timeline>();

/** The latest parsed Markwhen timeline, shared by host extensions. */
export const markwhenField = StateField.define<Timeline>({
  create() {
    return { ...emptyTimeline() };
  },
  update(timeline, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(parseResult)) return effect.value;
    }
    return timeline;
  },
});

const mark = (className: string) => Decoration.mark({ class: className });

const markMap: Partial<Record<RangeType, Decoration>> = {
  [RangeType.DateRange]: mark("cm-daterange"),
  [RangeType.Section]: mark("cm-section"),
  [RangeType.Viewer]: mark("cm-tag"),
  [RangeType.Editor]: mark("cm-tag"),
  [RangeType.Title]: mark("cm-section"),
  [RangeType.Description]: mark("cm-section"),
  [RangeType.View]: mark("cm-section"),
  [RangeType.Edit]: mark("cm-section"),
  [RangeType.Comment]: mark("cm-comment"),
  [RangeType.Recurrence]: mark("cm-recurrence"),
  [RangeType.listItemIndicator]: mark("cm-listItemIndicator"),
  [RangeType.CheckboxItemIndicator]: mark("cm-listItemIndicator"),
  [RangeType.FrontmatterDelimiter]: mark("cm-frontMatterDelimiter"),
  [RangeType.DateRangeColon]: mark("cm-daterangeColon"),
  [RangeType.HeaderKey]: mark("cm-headerKey"),
  [RangeType.Tag]: mark("cm-tag"),
  [RangeType.HeaderKeyColon]: mark("cm-headerKeyColon"),
  [RangeType.HeaderValue]: mark("cm-headerValue"),
  [RangeType.PropertyKey]: mark("cm-propertyKey"),
  [RangeType.PropertyKeyColon]: mark("cm-propertyKeyColon"),
  [RangeType.PropertyValue]: mark("cm-propertyValue"),
};

const syntaxDecorations = (ranges: readonly Range[]): DecorationSet =>
  Decoration.set(
    ranges
      .flatMap((range) => {
        const decoration = markMap[range.type];
        return decoration && range.to > range.from
          ? [decoration.range(range.from, range.to)]
          : [];
      })
      .sort((a, b) => a.from - b.from),
  );

class MarkwhenSyntaxPlugin implements PluginValue {
  ranges: readonly Range[] = [];

  update(update: ViewUpdate): void {
    if (update.docChanged) {
      this.ranges = this.ranges.map((range) => ({
        ...range,
        from: update.changes.mapPos(range.from),
        to: update.changes.mapPos(
          Math.min(range.to, update.state.doc.length - 1),
        ),
      }));
      return;
    }
    for (const transaction of update.transactions) {
      for (const effect of transaction.effects) {
        if (effect.is(parseResult)) this.ranges = effect.value.ranges;
      }
    }
  }
}

export const createMarkwhenSyntaxExtension = () =>
  ViewPlugin.fromClass(MarkwhenSyntaxPlugin, {
    decorations: (plugin) => syntaxDecorations(plugin.ranges),
  });

const messageDecorations = (messages: readonly ParseMessage[]): DecorationSet =>
  Decoration.set(
    messages
      .flatMap(({ pos, type }) =>
        pos[0] < pos[1]
          ? [Decoration.mark({ class: `cm-message-${type}` }).range(pos[0], pos[1])]
          : [],
      )
      .sort((a, b) => a.from - b.from),
  );

class ParseMessagesPlugin implements PluginValue {
  messages: readonly ParseMessage[] = [];

  update(update: ViewUpdate): void {
    if (update.docChanged) {
      this.messages = this.messages.map(({ pos, ...message }) => ({
        ...message,
        pos: [
          update.changes.mapPos(pos[0]),
          update.changes.mapPos(Math.min(pos[1], update.state.doc.length - 1)),
        ],
      }));
      return;
    }
    for (const transaction of update.transactions) {
      for (const effect of transaction.effects) {
        if (effect.is(parseResult)) this.messages = effect.value.parseMessages;
      }
    }
  }
}

export const createParseMessagesExtension = () =>
  ViewPlugin.fromClass(ParseMessagesPlugin, {
    decorations: (plugin) => messageDecorations(plugin.messages),
  });
