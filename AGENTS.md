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

- Profile favorites and per-restaurant friend reactions live in the shared reducer for sample-data profiles, where only visited restaurants can be selected. Firestore-backed profiles (the signed-in user, or a user with `firestoreId`) use `FirestoreTopThree` instead: picks come from the Firestore `restaurants` collection and are stored in `topRestaurants` (`{userId}_{rank}`), and visitor reactions are stored in `restaurantVotes` (`{voterId}_{profileUserId}_{restaurantId}`) with `likeCount`/`dislikeCount` kept in step by the security rules.
- Following a real (Firestore) person writes `follows/{followerId}_{followingId}` (`followerId`, `followingId`, `createdAt`); follower and following counts are live queries on that collection, and only the follower may create or delete their own follow. Sample people keep the reducer's local follow state, and your own page never shows a Follow button. Clicking a profile's Followers count opens FollowersStat's dialog: Firestore followers (with Follow/Following per row) for real profiles and your own when signed in, reducer followers for sample people.
- Signed-in check-ins post through the store's `postCheckIn`: photos upload to Firebase Storage at `checkIns/{uid}/{checkInId}/` (storage.rules), then a Firestore `checkIns` doc is written with userId, restaurantId (Firestore restaurants only), photos (download links), rating, food/service/atmosphere/value (only when rated), review, dishes, visitDate (Timestamp) and createdAt, before the check-in is added to the shared reducer for the feed.
- Profile Check-ins counts for real accounts (and yours when signed in) are a server-side count of Firestore `checkIns` where `userId` is the Firebase uid; The Diary, Photos and Reviews tabs list Firestore `checkIns` live (`useUserCheckIns`) for real accounts, merged with reducer check-ins on your own page; Review cards for check-ins not in the reducer are `readOnly` (no likes/comments). Places is the number of distinct `restaurantId`s among those Firestore check-ins and Avg ★ is the mean of their `rating` (sample people use the reducer for both).
- Real (Firestore) people are listed on Friends and opened at `/people/$uid`. Signed-in users may read only `publicProfiles/{uid}` (name, handle, bio, photoURL), which the owner's profile saves write in the same batch as their private `users` document. Every Firestore write rule is tied to `request.auth.uid`, so no one can write on behalf of another account.
- Profile routes use AppShell's desktop right rail for the shared ProfileFavorites component; the main profile renders it only on mobile, keeping the same favorites and reactions on both layouts.

- App state lives in a single React context (`src/lib/store.tsx`) backed by a pure reducer (`src/lib/store-reducer.ts`) seeded from `src/lib/mock-data.ts`; swap these for real data calls when a backend is added, keeping components unchanged.
- Sample data relative times are computed against a fixed reference time so server and browser render identical text (avoids hydration mismatches).
- Upcoming birthdays derive from optional month/day fields on shared users and the same fixed sample clock; a pure helper handles annual ordering without introducing separate data state.
- The shared layout is `AppShell`, mounted once in `__root.tsx` around `<Outlet />`; mobile (<lg) gets a top header and bottom navigation, desktop (lg+) gets a left sidebar with logo, nav links and a Personal details entry at the bottom, and mobile content pages reserve bottom space so the nav never hides their final controls.
- People search lives in `DiningCircle`, the "My Dining Circle" main nav item (`/circle`, between Discover and Saved). `/friends` (`FriendsList`) lists only friends (people who follow each other, from Firestore `follows` for real accounts) with a friends-only search. Every profile's Friends row links to it: no search param for your own, `?of=<store id>` (`fs:<uid>` for real accounts) for others, with a return link to that profile and Follow/Following per row reflecting whom you follow. Both routes have no right rail.
- The feed check-in entry point is a dedicated composer beneath the friends row; it passes text and location to the existing check-in form through validated search parameters so posting keeps the shared reducer flow. Keep it out of the sidebar.
- Discover uses a viewport-height AppShell variant with no right rail; Mapbox GL is lazy-loaded behind ClientOnly and uses only the connector's public browser token, keeping check-in data in the shared frontend store.
- Pages fill the window width instead of sitting in a centered max-width column; keep post photos in a height-capped box (not an aspect-ratio box) so a full-width card stays viewable without shrinking its width.
- PhotoCarousel opts into a shared Radix-dialog PhotoViewer on the feed, keeping full-image viewing separate from inline photo sizing and other pages.
- Diary navigation uses the shared userSlug helper and /users/$userSlug; /u/$userId redirects to it, while /profile edits current-user details through the shared reducer. AppShell provides the desktop details entry at the sidebar bottom; ProfileView provides the mobile entry.
