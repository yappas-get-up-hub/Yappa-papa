import type { AspectKey, CheckIn } from "./types";

export const ASPECTS: { key: AspectKey; label: string }[] = [
  { key: "food", label: "Food" },
  { key: "service", label: "Service" },
  { key: "atmosphere", label: "Atmosphere" },
  { key: "value", label: "Value" },
];

/** Relative time for the feed. Uses wall-clock `now` so live check-ins age correctly. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, now - then);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const week = 7 * day;

  if (diff < 5 * minute) return "Just now";
  if (diff < hour) {
    const minutes = Math.floor(diff / minute);
    return `${minutes}m ago`;
  }
  if (diff < day) {
    const hours = Math.floor(diff / hour);
    return `${hours}h ago`;
  }
  if (diff < week) {
    const days = Math.floor(diff / day);
    return `${days}d ago`;
  }
  const weeks = Math.floor(diff / week);
  return `${weeks}w ago`;
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...opts,
  });
}

export const priceLabel = (p: number) => "$".repeat(p);

export function average(nums: number[]) {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function restaurantStats(checkIns: CheckIn[], restaurantId: string) {
  const visits = checkIns.filter((c) => c.restaurantId === restaurantId);
  const avg = average(visits.map((v) => v.rating));
  const aspects = Object.fromEntries(
    ASPECTS.map(({ key }) => [key, average(visits.map((v) => v.aspects[key]))]),
  ) as Record<AspectKey, number>;
  const visitorIds = Array.from(new Set(visits.map((v) => v.userId)));
  return { visits, avg, aspects, visitorIds };
}

export const initials = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
