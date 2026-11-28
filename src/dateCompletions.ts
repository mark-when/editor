import {
  autocompletion,
  type Completion,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import type { Extension } from "@codemirror/state";
import { dateRangeToString, searchDate } from "./dateExpressions";

export type DateCompletionOptions = {
  /** Supplies the reference date for natural-language phrases such as `tomorrow`. */
  now?: () => Date;
};


/**
 * A host-neutral source for Markwhen date completion. It intentionally has no
 * persistence, framework, or platform dependencies.
 */
export const createDateCompletionSource = (
  { now = () => new Date() }: DateCompletionOptions = {},
): CompletionSource => (context) => {
  const possibleDate = context.matchBefore(/^\w[\w\s,\/-]+/);
  if (!possibleDate) return null;

  const seen = new Set<string>();
  const options = searchDate(possibleDate.text, "day", now())
    .flatMap((date) =>
      dateRangeToString(date.dateRange, date.scale ?? "day").map((suggestion) => {
        const completion: Completion = {
          label: possibleDate.text,
          type: "date",
          apply: (date.source === "mw" ? possibleDate.text : suggestion) + ": ",
          info: suggestion,
        };
        if (date.source === "chrono") completion.displayLabel = suggestion;
        return completion;
      }),
    )
    .filter((completion) => {
      const apply = completion.apply as string;
      if (seen.has(apply)) return false;
      seen.add(apply);
      return true;
    });

  if (!options.length) return null;
  return { from: possibleDate.from, to: possibleDate.to, options } as CompletionResult;
};

/** A standalone completion extension for hosts that do not compose other sources. */
export const createDateCompletionExtension = (
  options: DateCompletionOptions = {},
): Extension => autocompletion({ override: [createDateCompletionSource(options)] });
