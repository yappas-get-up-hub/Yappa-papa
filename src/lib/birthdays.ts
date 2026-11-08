import type { User } from "./types";

/** Month/day birthdays use UTC and a supplied clock to keep sample rendering stable. */
export function upcomingBirthdays(users: User[], following: string[], now: number) {
  const today = new Date(now);
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return users.flatMap((user) => {
    if (!following.includes(user.id) || !user.birthday) return [];
    const [month, day] = user.birthday.split("-").map(Number);
    if (!month || !day || month > 12 || day > 31) return [];
    let date = Date.UTC(today.getUTCFullYear(), month - 1, day);
    if (date < start) date = Date.UTC(today.getUTCFullYear() + 1, month - 1, day);
    return [{ user, date, daysAway: Math.round((date - start) / 86400000) }];
  }).sort((a, b) => a.date - b.date);
}