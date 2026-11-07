import { Link, useLocation } from "@tanstack/react-router";
import { Bookmark, Compass, Home, Plus, User as UserIcon, Users } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { UserAvatar } from "@/components/user-avatar";
import { restaurantStats, timeAgo } from "@/lib/format";
import { useStore } from "@/lib/store";

const NAV = [
  { to: "/", label: "Feed", icon: Home, exact: true },
  { to: "/discover", label: "Discover", icon: Compass, exact: false },
  { to: "/friends", label: "Friends", icon: Users, exact: false },
  { to: "/saved", label: "Saved", icon: Bookmark, exact: false },
  { to: "/profile", label: "Profile", icon: UserIcon, exact: false },
] as const;

const MOBILE_NAV = [
  { to: "/", label: "Feed", icon: Home, exact: true },
  { to: "/discover", label: "Discover", icon: Compass, exact: false },
  { to: "/saved", label: "Saved", icon: Bookmark, exact: false },
  { to: "/profile", label: "You", icon: UserIcon, exact: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const isMap = useLocation({ select: (location) => location.pathname === "/discover" });
  return (
    <div className="min-h-screen">
      <MobileHeader alwaysVisible={isMap} />
      <div className={isMap ? "flex w-full" : "mx-auto flex max-w-[1400px] gap-8 px-0 lg:px-6"}>
        {!isMap && <DesktopSidebar />}
        <main className={isMap ? "min-w-0 flex-1" : "pb-safe-nav min-w-0 flex-1 lg:pb-16 lg:pt-8"}>{children}</main>
        {!isMap && <RightRail />}
      </div>
      <MobileNav alwaysVisible={isMap} />
    </div>
  );
}

function MobileHeader({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  return (
    <header className={`sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/60 bg-background/85 px-4 backdrop-blur-md ${alwaysVisible ? "" : "lg:hidden"}`}>
      <Link to="/" aria-label="Morsel home">
        <Logo />
      </Link>
      <div className="flex items-center gap-1">
        <Link
          to="/friends"
          aria-label="Friends"
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-muted"
          activeProps={{ className: "text-primary" }}
        >
          <Users className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
}

function DesktopSidebar() {
  const { me } = useStore();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col py-8 lg:flex">
      <Link to="/" aria-label="Morsel home" className="px-3">
        <Logo size="lg" />
      </Link>
      <p className="mt-2 px-3 text-xs text-muted-foreground">A dining journal for friends</p>

      <nav className="mt-10 flex flex-col gap-1" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact }}
            className="flex items-center gap-3.5 rounded-full px-4 py-2.5 text-[0.95rem] font-medium text-foreground/75 transition-colors hover:bg-muted hover:text-foreground"
            activeProps={{ className: "bg-paper text-foreground font-semibold shadow-soft" }}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </nav>

      <Link
        to="/check-in"
        search={{ restaurant: undefined }}
        className="mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground shadow-lift transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
      >
        <Plus className="h-5 w-5" />
        Check in
      </Link>

      <Link
        to="/profile"
        className="mt-auto flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-muted"
      >
        <UserAvatar user={me} size="md" />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">{me.name}</p>
          <p className="truncate text-xs text-muted-foreground">@{me.handle}</p>
        </div>
      </Link>
    </aside>
  );
}

function RightRail() {
  const { state, me, getUser, getRestaurant } = useStore();

  const latestByFriend = me.following
    .map((id) => state.checkIns.find((c) => c.userId === id))
    .filter(Boolean)
    .sort((a, b) => b!.createdAt.localeCompare(a!.createdAt))
    .slice(0, 5);

  const trending = [...state.restaurants]
    .map((r) => ({ r, stats: restaurantStats(state.checkIns, r.id) }))
    .filter((x) => x.stats.visits.length > 0)
    .sort((a, b) => b.stats.visits.length - a.stats.visits.length || b.stats.avg - a.stats.avg)
    .slice(0, 4);

  return (
    <aside className="sticky top-0 hidden h-screen w-80 shrink-0 space-y-6 overflow-y-auto py-8 no-scrollbar xl:block">
      <section className="rounded-3xl bg-paper p-5 shadow-soft">
        <h2 className="text-xl font-semibold">Friends lately</h2>
        <ul className="mt-4 space-y-4">
          {latestByFriend.map((c) => {
            const u = getUser(c!.userId)!;
            const r = getRestaurant(c!.restaurantId)!;
            return (
              <li key={c!.id} className="flex items-center gap-3">
                <Link to="/u/$userId" params={{ userId: u.id }}>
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
                  <p className="text-xs text-muted-foreground">{timeAgo(c!.createdAt)}</p>
                </div>
                <img
                  src={c!.photos[0] ?? r.image}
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
    </aside>
  );
}

function MobileNav({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  const left = MOBILE_NAV.slice(0, 2);
  const right = MOBILE_NAV.slice(2);
  const item = ({ to, label, icon: Icon, exact }: (typeof MOBILE_NAV)[number]) => (
    <Link
      key={to}
      to={to}
      activeOptions={{ exact }}
      className="flex flex-1 flex-col items-center gap-1 py-2 text-[0.68rem] font-medium text-muted-foreground transition-colors"
      activeProps={{ className: "text-foreground font-semibold" }}
    >
      <Icon className="h-[1.35rem] w-[1.35rem]" />
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Main"
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-paper/95 shadow-float backdrop-blur-md ${alwaysVisible ? "" : "lg:hidden"}`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-md items-end px-2">
        {left.map(item)}
        <div className="flex flex-1 justify-center">
          <Link
            to="/check-in"
            search={{ restaurant: undefined }}
            aria-label="Check in"
            className="-mt-5 mb-1 flex flex-col items-center gap-1 text-[0.68rem] font-semibold"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift ring-4 ring-background transition-transform active:scale-95">
              <Plus className="h-6 w-6" />
            </span>
            Check in
          </Link>
        </div>
        {right.map(item)}
      </div>
    </nav>
  );
}
