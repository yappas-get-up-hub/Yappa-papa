import type { User } from "@/lib/types";

/** True when the person's name or username contains the search text (case-insensitive). */
export function matchesPersonQuery(person: Pick<User, "name" | "handle">, query: string) {
  const text = query.trim().toLowerCase().replace(/^@/, "");
  return !text || `${person.name} ${person.handle}`.toLowerCase().includes(text);
}
