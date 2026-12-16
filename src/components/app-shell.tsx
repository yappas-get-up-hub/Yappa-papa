import { Link, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bookmark, Compass, Home, LogIn, LogOut, Pencil, Plus, User as UserIcon, Users } from "lucide-react";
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
import { findRestaurantByParam, restaurantSlug } from "@/lib/restaurant-slug";
import { useStore } from "@/lib/store";
import type { CheckIn } from "@/lib/types";
import { publicProfileUser } from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";
import { cn } from "@/lib/utils";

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

function isYouPath(pathname: string, authUid: string | null, meSlug: string): boolean {
  if (authUid) {
    return (
      pathname === `/people/${authUid}` ||
      pathname === `/people/${encodeURIComponent(authUid)}`
    );
  }
  return pathname === `/users/${meSlug}`;
}

/** Someone else's profile — not your own You tab. */
function isOtherProfilePath(pathname: string, authUid: string | null, meSlug: string): boolean {
  if (pathname.startsWith("/people/")) {
    const uid = decodeURIComponent(pathname.slice("/people/".length));
    return Boolean(uid) && uid !== authUid;
  }
  if (pathname.startsWith("/users/")) {
    const slug = decodeURIComponent(pathname.slice("/users/".length));
    return Boolean(slug) && slug !== meSlug;
  }
  return false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { me, authUid } = useStore();
  const meSlug = userSlug(me);
  const isMap = pathname === "/discover";
  const isCheckIn = pathname === "/check-in";
  const otherProfile = isOtherProfilePath(pathname, authUid, meSlug);
  // Logo bar on most screens; map/check-in/saved/You use their own top chrome.
  // Other profiles keep the header shell but swap in a back button.
  const hideMobileHeader =
    isCheckIn || isMap || pathname === "/saved" || isYouPath(pathname, authUid, meSlug);
  return (
    <div
      className={
        isCheckIn || isMap ? "h-dvh overflow-hidden" : "min-h-screen"
      }
    >
      {!hideMobileHeader && <MobileHeader backOnly={otherProfile} />}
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

function MobileHeader({ backOnly = false }: { backOnly?: boolean }) {
  const router = useRouter();
  if (backOnly) {
    return (
      <header className="sticky top-0 z-30 flex h-14 items-center border-b border-border/60 bg-background/85 px-2 backdrop-blur-md lg:hidden">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Go back"
          onClick={() => router.history.back()}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
      </header>
    );
  }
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
  const { state, me, authUid, getUser, getRestaurant, firestoreRestaurants } = useStore();
  const pathname = useLocation({ select: (location) => location.pathname });
  const personUid = pathname.startsWith("/people/") ? decodeURIComponent(pathname.slice(8)) : "";
  const profileUser = personUid
    ? personUid === authUid ? me : publicProfileUser({ uid: personUid, name: "", handle: "", bio: "", photoURL: "" })
    : pathname.startsWith("/users/") ? state.users.find((user) => userSlug(user) === pathname.slice(7)) : pathname === "/profile" ? me : pathname.startsWith("/u/") ? getUser(decodeURIComponent(pathname.slice(3))) : undefined;

  // Hooks must stay above the profile early-return — RightRail stays mounted across routes.
  const restaurantMatch = pathname.match(/^\/restaurants\/([^/]+)/);
  const restaurantParam = restaurantMatch?.[1] ? decodeURIComponent(restaurantMatch[1]) : null;
  const restaurantFromPath = restaurantParam
    ? findRestaurantByParam([...firestoreRestaurants, ...state.restaurants], restaurantParam)
    : undefined;
  const restaurantId = restaurantFromPath?.id ?? null;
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

  if (profileUser) {
    return (
      <aside aria-label="Profile favorites" className="sticky top-0 hidden h-screen w-80 shrink-0 overflow-y-auto py-8 no-scrollbar lg:block">
        <ProfileFavorites user={profileUser} />
      </aside>
    );
  }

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
                        to="/restaurants/$restaurantSlug"
                        params={{ restaurantSlug: restaurantSlug(r) }}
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
                  to="/restaurants/$restaurantSlug"
                  params={{ restaurantSlug: restaurantSlug(r) }}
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

function mobileNavActive(pathname: string, to: string, exact: boolean) {
  if (exact) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function MobileNav() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { me, authUid } = useStore();
  const items = MOBILE_NAV;
  const left = items.slice(0, 2);
  const right = items.slice(2);
  const youActive = authUid
    ? pathname === `/people/${authUid}` || pathname.startsWith(`/people/${encodeURIComponent(authUid)}`)
    : pathname === `/users/${userSlug(me)}` || pathname === "/profile";

  const item = ({ to, label, icon: Icon, exact }: (typeof MOBILE_NAV)[number]) => {
    const active = mobileNavActive(pathname, to, exact);
    // Compass fills solid otherwise — keep white stroke so the needle stays visible.
    const compassActive = active && to === "/discover";
    return (
      <Link
        key={to}
        to={to}
        activeOptions={{ exact }}
        className={cn(
          "flex min-w-0 flex-1 flex-col items-center gap-0 py-0.5 text-center text-[0.62rem] font-medium leading-tight transition-colors",
          active ? "font-semibold text-foreground" : "text-muted-foreground",
        )}
      >
        <span
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
            active && "bg-muted",
          )}
        >
          <Icon
            className="h-[1.15rem] w-[1.15rem]"
            strokeWidth={active ? 2 : 2.25}
            fill={active ? "currentColor" : "none"}
            stroke={compassActive ? "var(--paper)" : "currentColor"}
          />
        </span>
        {label}
      </Link>
    );
  };

  const youItem = (
    <YouNavLink
      key="you"
      exact
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center gap-0 py-0.5 text-center text-[0.62rem] font-medium leading-tight transition-colors",
        youActive ? "font-semibold text-foreground" : "text-muted-foreground",
      )}
      activeClassName="font-semibold text-foreground"
    >
      <span
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
          youActive && "bg-muted",
        )}
      >
        <UserIcon
          className="h-[1.15rem] w-[1.15rem]"
          strokeWidth={youActive ? 2 : 2.25}
          fill={youActive ? "currentColor" : "none"}
        />
      </span>
      You
    </YouNavLink>
  );

  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden"
      style={{ paddingBottom: "max(1.25rem, calc(0.5rem + env(safe-area-inset-bottom)))" }}
    >
      {/* Shared height = + button; pill and + share the same vertical center */}
      <div className="pointer-events-auto relative mx-auto h-14 w-[80%] max-w-md">
        <div className="absolute inset-x-0 top-1/2 grid -translate-y-1/2 grid-cols-5 items-center rounded-full border border-border/40 bg-paper/80 px-1 py-1 shadow-float backdrop-blur-xl supports-[backdrop-filter]:bg-paper/70">
          {left.map(item)}
          {/* Empty middle cell so tabs stay balanced around the + */}
          <span aria-hidden />
          {right.map(item)}
          {youItem}
        </div>
        <Link
          to="/check-in"
          search={{ restaurant: undefined }}
          aria-label="Check in"
          className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift ring-[3px] ring-paper transition-transform active:scale-95">
            <Plus className="h-6 w-6" strokeWidth={2.5} />
          </span>
        </Link>
      </div>
    </nav>
  );
}
