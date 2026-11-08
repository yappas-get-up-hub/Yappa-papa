import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, MapPin, Search, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import { useStore } from "@/lib/store";

export function FeedComposer() {
  const { me, state, getRestaurant } = useStore();
  const navigate = useNavigate();
  const [review, setReview] = useState("");
  const [restaurantId, setRestaurantId] = useState<string>();
  const [query, setQuery] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const restaurant = restaurantId ? getRestaurant(restaurantId) : undefined;
  const options = state.restaurants.filter((r) =>
    `${r.name} ${r.neighborhood} ${r.city}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <form
      aria-label="Create a check-in"
      className="rounded-lg border border-border bg-background p-4 shadow-soft"
      onSubmit={(event) => {
        event.preventDefault();
        navigate({ to: "/check-in", search: { restaurant: restaurantId, review: review.trim() || undefined } });
      }}
    >
      <div className="flex items-start gap-3">
        <UserAvatar user={me} size="sm" />
        <textarea
          aria-label="Check-in text"
          placeholder={`What's on your plate, ${me.name.split(" ")[0]}?`}
          value={review}
          onChange={(event) => setReview(event.target.value.slice(0, 500))}
          rows={2}
          maxLength={500}
          className="min-h-20 min-w-0 flex-1 resize-none rounded-lg bg-muted/60 px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {restaurant && (
        <div className="mt-3 flex min-w-0 items-center gap-2 text-sm">
          <MapPin className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">At <span className="font-semibold">{restaurant.name}</span> · {restaurant.neighborhood}</span>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove location" onClick={() => setRestaurantId(undefined)}>
            <X />
          </Button>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
        <Popover open={locationOpen} onOpenChange={setLocationOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" className="px-2 text-primary">
              <MapPin /> {restaurant ? "Change location" : "Check in"}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 max-w-[calc(100vw-32px)] p-0">
            <label className="flex items-center gap-2 border-b border-border px-3">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input aria-label="Search check-in locations" placeholder="Search restaurants" value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </label>
            <div className="max-h-64 overflow-y-auto p-1">
              {options.map((r) => (
                <Button key={r.id} type="button" variant="ghost" onClick={() => { setRestaurantId(r.id); setLocationOpen(false); }} className="h-auto w-full justify-start rounded-md px-2 py-2 text-left whitespace-normal">
                  <MapPin className="text-primary" />
                  <span className="min-w-0"><span className="block">{r.name}</span><span className="block text-xs font-normal text-muted-foreground">{r.neighborhood} · {r.city}</span></span>
                </Button>
              ))}
              {options.length === 0 && <p className="p-4 text-sm text-muted-foreground">No restaurants found.</p>}
            </div>
          </PopoverContent>
        </Popover>
        <Button type="submit" size="sm">Continue <ArrowRight /></Button>
      </div>
    </form>
  );
}