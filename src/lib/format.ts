import { REFERENCE_NOW } from "./mock-data";
import type { AspectKey, CheckIn } from "./types";

export const ASPECTS: { key: AspectKey; label: string }[] = [
  { key: "food", label: "Food" },
  { key: "service", label: "Service" },
  { key: "atmosphere", label: "Atmosphere" },
  { key: "value", label: "Value" },
];

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = REFERENCE_NOW - then;
  if (diff < 60 * 60_000) return "Just now";
  const h = Math.floor(diff / 3600_000);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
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
