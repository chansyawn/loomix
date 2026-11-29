import { Temporal } from "temporal-polyfill";

export interface CalendarSelection {
  date: string;
  month: string;
}

export function selectDate(date: string): CalendarSelection {
  return { date, month: date.slice(0, 7) + "-01" };
}

export function moveMonth(month: string, step: number) {
  return selectDate(Temporal.PlainDate.from(month).add({ months: step }).toString());
}
