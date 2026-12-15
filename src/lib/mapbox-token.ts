/**
 * Public Mapbox token for browser maps and Search Box.
 * Prefer a project-owned token; fall back to the Lovable connector env var.
 */
export function getMapboxToken(): string | undefined {
  const owned = import.meta.env["VITE_MAPBOX_ACCESS_TOKEN"] as string | undefined;
  const connector = import.meta.env["VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN"] as
    | string
    | undefined;
  const token = (owned?.trim() || connector?.trim() || "") || undefined;
  return token?.startsWith("pk.") ? token : undefined;
}
