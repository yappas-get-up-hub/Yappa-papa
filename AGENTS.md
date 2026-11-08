<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Profile favorites and per-restaurant friend reactions live in the shared reducer; only visited restaurants can be selected, so profile controls remain ready for a future data provider.
- Profile routes use AppShell's desktop right rail for the shared ProfileFavorites component; the main profile renders it only on mobile, keeping the same favorites and reactions on both layouts.

- App state lives in a single React context (`src/lib/store.tsx`) backed by a pure reducer (`src/lib/store-reducer.ts`) seeded from `src/lib/mock-data.ts`; swap these for real data calls when a backend is added, keeping components unchanged.
- Sample data relative times are computed against a fixed reference time so server and browser render identical text (avoids hydration mismatches).
- Upcoming birthdays derive from optional month/day fields on shared users and the same fixed sample clock; a pure helper handles annual ordering without introducing separate data state.
- The shared layout is `AppShell`, mounted once in `__root.tsx` around `<Outlet />`; mobile (<lg) gets a top header and bottom navigation, desktop (lg+) gets a left sidebar with logo, nav links and a Personal details entry at the bottom, and mobile content pages reserve bottom space so the nav never hides their final controls.
- Friends remains a separate route reached from the current user's profile with an explicit return link, keeping secondary navigation out of AppShell.
- The feed check-in entry point is a dedicated composer beneath the friends row; it passes text and location to the existing check-in form through validated search parameters so posting keeps the shared reducer flow. Keep it out of the sidebar.
- Discover uses a viewport-height AppShell variant with no right rail; Mapbox GL is lazy-loaded behind ClientOnly and uses only the connector's public browser token, keeping check-in data in the shared frontend store.
- Pages fill the window width instead of sitting in a centered max-width column; keep post photos in a height-capped box (not an aspect-ratio box) so a full-width card stays viewable without shrinking its width.
- PhotoCarousel opts into a shared Radix-dialog PhotoViewer on the feed, keeping full-image viewing separate from inline photo sizing and other pages.
- Diary navigation uses the shared userSlug helper and /users/$userSlug; /u/$userId redirects to it, while /profile edits current-user details through the shared reducer. AppShell provides the desktop details entry at the sidebar bottom; ProfileView provides the mobile entry.
