import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Bookmark, Compass, Home, LogIn, LogOut, Pencil, Plus, User as UserIcon, Users } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { Logo } from "@/components/logo";
import { ProfileFavorites } from "@/components/profile-favorites";
import { RestaurantYappaRating } from "@/components/restaurant-yappa-rating";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { upcomingBirthdays } from "@/lib/birthdays";
import { useRestaurantCheckIns } from "@/lib/check-ins";
import { restaurantStats, timeAgo } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { REFERENCE_NOW } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import type { CheckIn } from "@/lib/types";
import { publicProfileUser } from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";

const DESKTOP_NAV = [
  { to: "/feed", label: "Feed", icon: Home, exact: true },
  { to: "/discover", label: "Discover", icon: Compass, exact: false },
  { to: "/circle", label: "My Dining Circle", icon: Users, exact: false },
  { to: "/saved", label: "Saved", icon: Bookmark, exact: false },
] as const;

/** Mobile bottom bar — Dining Circle lives on the You page instead. */
const MOBILE_NAV = [
  { to: "/feed", label: "Feed", icon: Home, exact: true },
  { to: "/discover", label: "Discover", icon: Compass, exact: false },
  { to: "/saved", label: "Saved", icon: Bookmark, exact: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const isMap = pathname === "/discover";
  const isCheckIn = pathname === "/check-in";
  const hideMobileHeader = isCheckIn || isMap || pathname === "/saved";
  return (
    <div
      className={
        isCheckIn || isMap ? "h-dvh overflow-hidden" : "min-h-screen"
      }
    >
      {!hideMobileHeader && <MobileHeader />}
      <div
        className={
          isMap
            ? "flex h-full w-full"
            : isCheckIn
              ? "flex h-full w-full gap-8 px-0 lg:px-6"
              : "flex w-full gap-8 px-0 lg:px-6"
        }
      >
        <DesktopSidebar />
        <main
          className={
            isMap
              ? "min-h-0 min-w-0 flex-1"
              : isCheckIn
                ? "flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto pb-[env(safe-area-inset-bottom)] lg:h-full lg:overflow-hidden"
                : "pb-safe-nav min-w-0 flex-1 lg:pt-8"
          }
        >
          {children}
        </main>
        {!isMap && !isCheckIn && pathname !== "/friends" && pathname !== "/circle" && pathname !== "/profile" && (
          <RightRail />
        )}
      </div>
      {!isCheckIn && <MobileNav />}
    </div>
  );
}

function AuthNavButton({ className }: { className?: string }) {
  const { user, logOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <Button asChild variant="ghost" className={className}>
        <Link to="/login">
          <LogIn className="h-5 w-5" />
          Sign in
        </Link>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        try {
          await logOut();
          await navigate({ to: "/login" });
        } catch {
          setBusy(false);
        }
      }}
    >
      <LogOut className="h-5 w-5" />
      Log out
    </Button>
  );
}

function YouNavLink({
  className,
  activeClassName,
  children,
  exact = true,
}: {
  className: string;
  activeClassName: string;
  children: ReactNode;
  exact?: boolean;
}) {
  const { me, authUid } = useStore();
  if (authUid) {
    return (
      <Link
        to="/people/$uid"
        params={{ uid: authUid }}
        activeOptions={{ exact }}
        className={className}
        activeProps={{ className: activeClassName }}
      >
        {children}
      </Link>
    );
  }
  return (
    <Link
      to="/users/$userSlug"
      params={{ userSlug: userSlug(me) }}
      activeOptions={{ exact }}
      className={className}
      activeProps={{ className: activeClassName }}
    >
      {children}
    </Link>
  );
}

function DesktopSidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/60 py-3 pr-6 lg:flex">
      <Link to="/feed" aria-label="Yappas home" className="px-1">
        <Logo />
      </Link>
      <nav aria-label="Main" className="mt-3 flex flex-1 flex-col gap-1">
        {DESKTOP_NAV.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact }}
            className="flex items-center gap-3 rounded-full px-4 py-2.5 text-[0.95rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            activeProps={{ className: "bg-muted text-foreground font-semibold shadow-soft" }}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
        <YouNavLink
          exact
          className="flex items-center gap-3 rounded-full px-4 py-2.5 text-[0.95rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          activeClassName="bg-muted text-foreground font-semibold shadow-soft"
        >
          <UserIcon className="h-5 w-5" />
          You
        </YouNavLink>
      </nav>
      <Button asChild variant="ghost" className="h-auto justify-start gap-3 rounded-full px-4 py-2.5 text-[0.95rem] text-muted-foreground" >
        <Link to="/profile" activeProps={{ className: "bg-muted text-foreground font-semibold" }}>
          <Pencil className="h-5 w-5" />
          Personal details
        </Link>
      </Button>
      <AuthNavButton className="mt-1 h-auto justify-start gap-3 rounded-full px-4 py-2.5 text-[0.95rem] text-muted-foreground" />
    </aside>
  );
}

function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/60 bg-background/85 px-4 backdrop-blur-md lg:hidden">
      <Link to="/feed" aria-label="Yappas home">
        <Logo />
      </Link>
      <AuthNavButton className="h-9 gap-2 rounded-full px-3 text-sm text-muted-foreground" />
    </header>
  );
}

function RightRail() {
  const { state, me, authUid, getUser, getRestaurant } = useStore();
  const pathname = useLocation({ select: (location) => location.pathname });
  const personUid = pathname.startsWith("/people/") ? decodeURIComponent(pathname.slice(8)) : "";
  const profileUser = personUid
    ? personUid === authUid ? me : publicProfileUser({ uid: personUid, name: "", handle: "", bio: "", photoURL: "" })
    : pathname.startsWith("/users/") ? state.users.find((user) => userSlug(user) === pathname.slice(7)) : pathname === "/profile" ? me : pathname.startsWith("/u/") ? getUser(decodeURIComponent(pathname.slice(3))) : undefined;

  if (profileUser) {
    return (
      <aside aria-label="Profile favorites" className="sticky top-0 hidden h-screen w-80 shrink-0 overflow-y-auto py-8 no-scrollbar lg:block">
        <ProfileFavorites user={profileUser} />
      </aside>
    );
  }

  const restaurantMatch = pathname.match(/^\/restaurants\/([^/]+)/);
  const restaurantId = restaurantMatch?.[1] ? decodeURIComponent(restaurantMatch[1]) : null;
  const firestoreVisits = useRestaurantCheckIns(authUid && restaurantId ? restaurantId : null);
  const restaurantVisits = useMemo(() => {
    if (!restaurantId) return [] as CheckIn[];
    const byId = new Map<string, CheckIn>();
    for (const checkIn of firestoreVisits ?? []) byId.set(checkIn.id, checkIn);
    for (const checkIn of state.checkIns) {
      if (checkIn.restaurantId !== restaurantId || byId.has(checkIn.id)) continue;
      byId.set(checkIn.id, checkIn);
    }
    return [...byId.values()];
  }, [firestoreVisits, state.checkIns, restaurantId]);
  const yappaStats = restaurantId ? restaurantStats(restaurantVisits, restaurantId) : null;

  const latestByFriend = me.following
    .flatMap((id) => {
      const checkIn = state.checkIns.find((c) => c.userId === id);
      return checkIn ? [checkIn] : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const birthdays = upcomingBirthdays(state.users, me.following, REFERENCE_NOW).slice(0, 5);

  const trending = [...state.restaurants]
    .map((r) => ({ r, stats: restaurantStats(state.checkIns, r.id) }))
    .filter((x) => x.stats.visits.length > 0)
    .sort((a, b) => b.stats.visits.length - a.stats.visits.length || b.stats.avg - a.stats.avg)
    .slice(0, 4);

  return (
    <aside className="sticky top-0 hidden h-screen w-80 shrink-0 space-y-6 overflow-y-auto py-8 no-scrollbar xl:block">
      {pathname === "/feed" ? (
        <section aria-label="Upcoming birthdays" className="p-5">
          <h2 className="text-xl font-semibold">Upcoming birthdays</h2>
          <ul className="mt-4 space-y-4">
            {birthdays.map(({ user, date, daysAway }) => (
              <li key={user.id}>
                <Link to="/users/$userSlug" params={{ userSlug: userSlug(user) }} className="flex items-center gap-3">
                  <UserAvatar user={user} size="sm" />
                  <div className="min-w-0 flex-1 text-sm leading-snug">
                    <p className="truncate font-semibold">{user.name}</p>
                    <p className="text-xs text-muted-foreground">{daysAway === 0 ? "Today" : daysAway === 1 ? "Tomorrow" : new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {birthdays.length === 0 && <p className="mt-4 text-sm text-muted-foreground">No upcoming birthdays.</p>}
        </section>
      ) : restaurantId && yappaStats ? (
        <RestaurantYappaRating
          compact
          avg={Number.isFinite(yappaStats.avg) ? yappaStats.avg : 0}
          visits={yappaStats.visits.length}
          aspects={yappaStats.aspects}
        />
      ) : (
        <section className="rounded-3xl bg-paper p-5 shadow-soft">
          <h2 className="text-xl font-semibold">Friends lately</h2>
          <ul className="mt-4 space-y-4">
            {latestByFriend.map((c) => {
              const u = getUser(c.userId);
              const r = getRestaurant(c.restaurantId);
              if (!u || !r) return null;
              return (
                <li key={c.id} className="flex items-center gap-3">
                  <Link to="/users/$userSlug" params={{ userSlug: userSlug(u) }}>
                    <UserAvatar user={u} size="sm" />
                  </Link>
                  <div className="min-w-0 flex-1 text-sm leading-snug">
                    <p className="truncate">
                      <span className="font-semibold">{u.name.split(" ")[0]}</span>{" "}
                      <span className="text-muted-foreground">at</span>{" "}
                      <Link
                        to="/restaurants/$restaurantId"
                        params={{ restaurantId: r.id }}
                        className="font-semibold hover:text-primary"
                      >
                        {r.name}
                      </Link>
                    </p>
                    <p className="text-xs text-muted-foreground">{timeAgo(c.createdAt)}</p>
                  </div>
                  <img
                    src={c.photos[0] ?? r.image}
                    alt=""
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!restaurantId && (
        <section className="rounded-3xl bg-paper p-5 shadow-soft">
          <h2 className="text-xl font-semibold">Trending with friends</h2>
          <ol className="mt-4 space-y-3">
            {trending.map(({ r, stats }, i) => (
              <li key={r.id}>
                <Link
                  to="/restaurants/$restaurantId"
                  params={{ restaurantId: r.id }}
                  className="group flex items-center gap-3"
                >
                  <span className="w-5 font-display text-2xl font-semibold italic text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold group-hover:text-primary">{r.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {stats.visits.length} check-in{stats.visits.length === 1 ? "" : "s"} · ★ {stats.avg.toFixed(1)} · {r.neighborhood}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}

function MobileNav() {
  const items = MOBILE_NAV;
  const left = items.slice(0, 2);
  const right = items.slice(2);
  const item = ({ to, label, icon: Icon, exact }: (typeof MOBILE_NAV)[number]) => (
    <Link
      key={to}
      to={to}
      activeOptions={{ exact }}
      className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-center text-[0.68rem] font-medium leading-tight text-muted-foreground transition-colors"
      activeProps={{ className: "text-foreground font-semibold" }}
    >
      <Icon className="h-[1.35rem] w-[1.35rem]" />
      {label}
    </Link>
  );
  const youItem = (
    <YouNavLink
      key="you"
      exact
      className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-center text-[0.68rem] font-medium leading-tight text-muted-foreground transition-colors"
      activeClassName="text-foreground font-semibold"
    >
      <UserIcon className="h-[1.35rem] w-[1.35rem]" />
      You
    </YouNavLink>
  );
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-paper/95 shadow-float backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-md items-end px-2">
        {left.map(item)}
        <div className="flex flex-1 items-center justify-center">
          <Link
            to="/check-in"
            search={{ restaurant: undefined }}
            aria-label="Check in"
            className="-mt-8 flex items-center justify-center"
          >
            <span className="flex h-[4.55rem] w-[4.55rem] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift ring-4 ring-background transition-transform active:scale-95">
              <Plus className="h-[1.95rem] w-[1.95rem]" />
            </span>
          </Link>
        </div>
        {right.map(item)}
        {youItem}
      </div>
    </nav>
  );
}
