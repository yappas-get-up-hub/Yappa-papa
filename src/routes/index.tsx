import { createFileRoute, Link } from "@tanstack/react-router";

import checkInImage from "@/assets/landing-checkin.jpg";
import foodBrunch from "@/assets/food-brunch.jpg";
import foodPasta from "@/assets/food-pasta.jpg";
import foodRamen from "@/assets/food-ramen.jpg";
import foodSushi from "@/assets/food-sushi.jpg";
import { Logo } from "@/components/logo";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Yappas — A dining journal for friends" },
      {
        name: "description",
        content:
          "Check in at restaurants, share photos, and leave recommendations your friends will actually trust.",
      },
      { property: "og:title", content: "Yappas — A dining journal for friends" },
      {
        property: "og:description",
        content:
          "Check in at restaurants, share photos, and leave recommendations your friends will actually trust.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const SAMPLE_RECCOS = [
  {
    image: foodPasta,
    place: "Osteria Nuova",
    note: "Ask for the cacio e pepe. Quiet enough to talk, loud enough to feel alive.",
    friend: "Maya",
  },
  {
    image: foodRamen,
    place: "North Loop Noodle",
    note: "Late-night miso with the perfect soft egg. Worth the wait every time.",
    friend: "Jordan",
  },
  {
    image: foodSushi,
    place: "Harbor Omakase",
    note: "Birthday-spot energy. Sit at the counter if you can.",
    friend: "Sam",
  },
  {
    image: foodBrunch,
    place: "Sunday Mercantile",
    note: "Best patio brunch in the city. Get the citrus ricotta toast.",
    friend: "Alex",
  },
] as const;

function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/50 bg-background/90 px-2 py-1.5 backdrop-blur-md sm:px-3">
        <Logo />
        <div className="flex items-center gap-1">
          <Button
            asChild
            className="rounded-full bg-purple-600 px-3 text-white hover:bg-purple-700"
          >
            <Link to={user ? "/feed" : "/login"}>{user ? "Open feed" : "Sign in"}</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full max-w-none gap-0 overflow-y-auto border-0 px-6 pb-12 pt-28 shadow-none sm:max-w-none motion-reduce:animate-none motion-reduce:transition-none [&>button]:right-6 [&>button]:top-8 [&>button]:flex [&>button]:size-10 [&>button]:items-center [&>button]:justify-center [&>button]:bg-transparent [&>button]:text-foreground [&>button]:opacity-100 [&>button>svg]:size-8 [&>button>svg]:stroke-[1.5]"
            >
              <SheetTitle className="sr-only">Yappas menu</SheetTitle>
              <SheetDescription className="sr-only">
                Sign in or jump to sections of the site.
              </SheetDescription>
              <nav
                aria-label="Mobile navigation"
                className="flex flex-col items-center gap-9 text-center text-[28px] font-normal leading-normal"
              >
                <SheetClose asChild>
                  <Link
                    to={user ? "/feed" : "/login"}
                    className="inline-flex min-w-[12rem] items-center justify-center rounded-full bg-purple-600 px-8 py-3 text-lg font-semibold text-white transition-colors hover:bg-purple-700"
                  >
                    {user ? "Open feed" : "Sign in"}
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="#how-it-works"
                    className="py-1 text-foreground transition-colors hover:text-primary"
                  >
                    How it works
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <Link
                    to="/privacy"
                    className="py-1 text-foreground transition-colors hover:text-primary"
                  >
                    Privacy
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link
                    to="/terms"
                    className="py-1 text-foreground transition-colors hover:text-primary"
                  >
                    Terms
                  </Link>
                </SheetClose>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <section className="relative isolate overflow-hidden">
        <img
          src={foodBrunch}
          alt="Plates and coffee shared across a restaurant table"
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-background/65" />
        <div className="flex min-h-[calc(100svh-2.75rem)] items-center justify-center text-center px-3 py-6 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-2xl animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-6xl">
              Where your friends eat next.
            </h1>
            <p className="mt-2 text-base leading-relaxed text-foreground/80 sm:text-lg">
              Check in at the places you love, leave honest reviews, and follow the trail of
              recommendations from people you actually trust.
            </p>
            <div className="mt-3.5">
              <Button asChild size="lg" className="rounded-none px-6 font-semibold uppercase tracking-[0.14em]">
                <a href="#how-it-works">See how it works</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-2 py-7 sm:px-3 sm:py-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            A shared dining journal for your circle.
          </h2>
          <p className="mt-1.5 text-muted-foreground sm:text-lg">
            Yappas turns nights out into a living map of taste — so the next great table is never
            just a random search result.
          </p>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-5">
          <img
            src={checkInImage}
            alt="Phone on a restaurant table next to a plated dish"
            className="aspect-[4/3] w-full rounded-2xl object-cover shadow-lift"
          />
          <ol className="space-y-3.5">
            <li className="animate-in fade-in slide-in-from-bottom-2 duration-500">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">01</p>
              <h3 className="mt-0.5 text-xl font-semibold">Check in where you are</h3>
              <p className="mt-0.5 text-muted-foreground">
                Drop a pin on the restaurant, add a few photos, and capture the night while it’s
                still warm.
              </p>
            </li>
            <li>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">02</p>
              <h3 className="mt-0.5 text-xl font-semibold">Leave the real review</h3>
              <p className="mt-0.5 text-muted-foreground">
                Rate the food, service, and vibe. Tell friends what to order — and what to skip.
              </p>
            </li>
            <li>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">03</p>
              <h3 className="mt-0.5 text-xl font-semibold">Follow your friends’ trails</h3>
              <p className="mt-0.5 text-muted-foreground">
                Discover new spots from people whose taste you already know, then save the ones you
                want to try next.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section className="bg-paper py-7 sm:py-8">
        <div className="mx-auto max-w-6xl px-2 sm:px-3">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Sample recommendations from the circle
            </h2>
            <p className="mt-1.5 text-muted-foreground sm:text-lg">
              Placeholder notes for now — this is the kind of friend-first guidance Yappas is built
              around.
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_RECCOS.map((item) => (
              <article key={item.place} className="group">
                <img
                  src={item.image}
                  alt={`Dish from ${item.place}`}
                  className="aspect-[4/5] w-full rounded-2xl object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <p className="mt-1.5 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  From {item.friend}
                </p>
                <h3 className="mt-0.5 text-lg font-semibold">{item.place}</h3>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.note}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-2 py-7 sm:px-3 sm:py-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Built for nights out with people you know.
          </h2>
          <p className="mt-1.5 text-muted-foreground sm:text-lg">
            Less noise from strangers. More signal from your friends’ tables, tastes, and recurring
            favorites.
          </p>
          <Button asChild size="lg" className="mt-3.5 rounded-full px-5">
            <Link to={user ? "/feed" : "/login"}>
              {user ? "Jump back into Yappas" : "Join your friends on Yappas"}
            </Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border/60 px-2 py-3 sm:px-3">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <Logo />
            <p>A dining journal for friends.</p>
          </div>
          <nav className="flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
