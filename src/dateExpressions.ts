import {
  AMERICAN_DATE_FORMAT,
  EUROPEAN_DATE_FORMAT,
  parseDateRange,
  type DateFormat,
  type DateRange,
  type DateRangePart,
} from "@markwhen/parser";
import * as chrono from "chrono-node";
import { DateTime } from "luxon";

export type DisplayScale =
  | "second"
  | "quarterminute"
  | "minute"
  | "quarterhour"
  | "hour"
  | "day"
  | "month"
  | "year"
  | "decade"
  | "cent";

export type DateSearchResult = {
  dateRange: DateRangePart;
  scale?: DisplayScale;
  source: "mw" | "chrono";
};

export const floorDateTime = (dateTime: DateTime, toScale: DisplayScale) => {
  const year = dateTime.year;
  if (toScale === "cent") return DateTime.fromObject({ year: year - (year % 100) });
  if (toScale === "decade") return DateTime.fromObject({ year: year - (year % 10) });
  if (toScale === "year") return DateTime.fromObject({ year });

  const month = dateTime.month;
  if (toScale === "month") return DateTime.fromObject({ year, month });

  const day = dateTime.day;
  if (toScale === "day") return DateTime.fromObject({ year, month, day });

  const hour = dateTime.hour;
  if (toScale === "hour") return DateTime.fromObject({ year, month, day, hour });

  const minute = dateTime.minute;
  if (toScale === "quarterhour") {
    return DateTime.fromObject({ year, month, day, hour, minute: minute - (minute % 15) });
  }

  const second = dateTime.second;
  if (toScale === "quarterminute") {
    return DateTime.fromObject({
      year,
      month,
      day,
      hour,
      minute,
      second: second - (second % 15),
    });
  }
  if (toScale === "minute") return DateTime.fromObject({ year, month, day, hour, minute });
  return DateTime.fromObject({ year, month, day, hour, minute, second });
};

export const ceilDateTime = (dateTime: DateTime, toScale: DisplayScale) => {
  const increment =
    toScale === "cent"
      ? { years: 100 }
      : toScale === "decade"
        ? { years: 10 }
        : toScale === "quarterhour"
          ? { minutes: 15 }
          : toScale === "quarterminute"
            ? { seconds: 15 }
            : { [toScale]: 1 };
  return floorDateTime(dateTime, toScale).plus(increment);
};

const dateSearchScales: readonly DisplayScale[] = [
  "second",
  "minute",
  "hour",
  "day",
  "month",
  "year",
];

const possibleScalesOfParseComponent = (
  parsed?: chrono.ParsedComponents,
): DisplayScale[] => {
  if (!parsed) return [];
  const scales: DisplayScale[] = [];
  if (parsed.isCertain("hour")) scales.push("hour");
  if (parsed.isCertain("day") || parsed.isCertain("weekday")) {
    scales.push("day");
    return scales;
  }
  if (parsed.isCertain("month")) scales.push("month");
  if (parsed.isCertain("year")) scales.push("year");
  return scales;
};

/** Finds Markwhen and natural-language date expressions without host state. */
export const searchDate = (
  input: string,
  initialScale: DisplayScale = "day",
  referenceDate?: Date,
): DateSearchResult[] => {
  let scale = initialScale;
  const result: DateSearchResult[] = [];
  const markwhenParsed = parseDateRange(`${input}:`) as DateRangePart | undefined;
  if (markwhenParsed) {
    if (markwhenParsed.toDateTime.diff(markwhenParsed.fromDateTime).as("days") < 1) {
      markwhenParsed.fromDateTime = floorDateTime(markwhenParsed.fromDateTime, "day");
      markwhenParsed.toDateTime = ceilDateTime(markwhenParsed.fromDateTime, "day");
      scale = "day";
    }
    result.push({ source: "mw", dateRange: markwhenParsed, scale });
  }

  const [chronoParsed] = referenceDate
    ? chrono.parse(input, referenceDate)
    : chrono.parse(input);
  if (chronoParsed?.index === 0) {
    const scales = possibleScalesOfParseComponent(chronoParsed.start).concat(
      possibleScalesOfParseComponent(chronoParsed.end),
    );
    const from = DateTime.fromJSDate(chronoParsed.start.date());
    for (const chronoScale of scales) {
      result.push({
        dateRange: {
          fromDateTime: floorDateTime(from, chronoScale),
          toDateTime: ceilDateTime(
            chronoParsed.end ? DateTime.fromJSDate(chronoParsed.end.date()) : from,
            chronoScale,
          ),
        } as DateRangePart,
        scale: chronoScale,
        source: "chrono",
      });
    }
  }

  return result.sort(
    (a, b) =>
      (a.scale ? dateSearchScales.indexOf(a.scale) : -1) -
      (b.scale ? dateSearchScales.indexOf(b.scale) : -1),
  );
};

const isDayStartOrEnd = (dateTime: DateTime, scale: DisplayScale) =>
  ["month", "day"].includes(scale) && [23, 0, 1].includes(dateTime.hour);

const isMonthStartOrEnd = (dateTime: DateTime, scale: DisplayScale) =>
  ["decade", "year", "month"].includes(scale) &&
  [28, 29, 30, 31, 1, 2].includes(dateTime.day);

const isYearStartOrEnd = (dateTime: DateTime, scale: DisplayScale) =>
  ["cent", "decade", "year", "month"].includes(scale) &&
  ((dateTime.month === 12 && [30, 31].includes(dateTime.day)) ||
    (dateTime.month === 1 && [1, 2].includes(dateTime.day)));

const dayFormat = (dateTime: DateTime, dateFormat: DateFormat) => {
  if (dateFormat === AMERICAN_DATE_FORMAT) {
    return `${dateTime.month}/${dateTime.day}/${dateTime.year}`;
  }
  if (dateFormat === EUROPEAN_DATE_FORMAT) {
    return `${dateTime.day}/${dateTime.month}/${dateTime.year}`;
  }
  return dateTime.toISODate()!;
};

export const dateTimeToString = (
  dateTime: DateTime,
  scale: DisplayScale,
  isStartDate: boolean,
  dateFormat?: DateFormat,
): string | undefined => {
  if (isYearStartOrEnd(dateTime, scale)) {
    return `${isStartDate ? dateTime.plus({ days: 2 }).year : dateTime.minus({ days: 2 }).year}`;
  }
  if (isMonthStartOrEnd(dateTime, scale)) {
    const adjusted = isStartDate ? dateTime.plus({ days: 2 }) : dateTime.minus({ days: 2 });
    const month = String(adjusted.month).padStart(2, "0");
    return dateFormat ? `${month}/${adjusted.year}` : `${adjusted.year}-${month}`;
  }
  if (isDayStartOrEnd(dateTime, scale)) {
    const adjusted = isStartDate ? dateTime.plus({ hours: 2 }) : dateTime.minus({ hours: 2 });
    return dateFormat ? dayFormat(adjusted, dateFormat) : adjusted.toISODate() || undefined;
  }
  return undefined;
};

export const dateRangeToString = (
  range: DateRange,
  scale: DisplayScale,
  dateFormat?: DateFormat,
): string[] => {
  const from = dateTimeToString(range.fromDateTime, scale, true, dateFormat);
  const to = dateTimeToString(range.toDateTime, scale, false, dateFormat);
  if (from && to) {
    if (from === to || range.fromDateTime === range.toDateTime) return [from];
    return [dateFormat ? `${from} - ${to}` : `${from} / ${to}`];
  }
  return [`${range.fromDateTime.toISODate()} / ${range.toDateTime.toISODate()}`];
};
