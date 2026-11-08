import type { User } from "./types";

export function userSlug(user: Pick<User, "name">): string {
  return user.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}