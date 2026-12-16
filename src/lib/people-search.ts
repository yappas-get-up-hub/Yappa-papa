import type { User } from "@/lib/types";

/** True when the person's full name or username contains the search text (case-insensitive). */
export function matchesPersonQuery(person: Pick<User, "name" | "handle">, query: string) {
  const text = query.trim().toLowerCase().replace(/^@+/, "").replace(/\s+/g, " ");
  if (!text) return true;

  const name = person.name.trim().toLowerCase().replace(/\s+/g, " ");
  const handle = person.handle.trim().toLowerCase().replace(/^@+/, "");

  // Full name or handle substring (e.g. "ana díaz", "anad", "@anad")
  if (name.includes(text) || handle.includes(text)) return true;

  // Multi-word name: every token must appear in the name (e.g. "ana diaz" → first + last)
  const tokens = text.split(" ").filter(Boolean);
  if (tokens.length > 1) return tokens.every((token) => name.includes(token));

  return false;
}
