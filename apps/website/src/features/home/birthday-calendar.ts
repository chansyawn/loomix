import { Temporal } from "temporal-polyfill";
import type { Birthday } from "@/features/neighbors/birthdays";

export function upcomingBirthdays(birthdays: readonly Birthday[], today: Temporal.PlainDate) {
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
