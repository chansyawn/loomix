import { Temporal } from "temporal-polyfill";
import type { Birthday } from "@/features/neighbors/birthdays";

const beijingOffset = "+08:00";

export function beijingDay(time: number) {
  return Temporal.Instant.fromEpochMilliseconds(time)
    .toZonedDateTimeISO(beijingOffset)
    .startOfDay();
}

export function upcomingBirthdays(birthdays: readonly Birthday[], day: Temporal.ZonedDateTime) {
  const today = day.toPlainDate();
  return birthdays
    .flatMap((birthday) => {
      const { month, day } = birthday;
      const reference = Temporal.PlainDate.from({ year: 2000, month, day });
      if (reference.day !== day) return [];

      let date = reference.with({ year: today.year });
      while (date.day !== day || Temporal.PlainDate.compare(date, today) < 0) {
        date = reference.with({ year: date.year + 1 });
      }
      return [{ birthday, date }];
    })
    .sort(
      (left, right) =>
        Temporal.PlainDate.compare(left.date, right.date) || left.birthday.id - right.birthday.id,
    )
    .map(({ birthday }) => birthday);
}
