import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, MapPin, Search, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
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
      className="rounded-lg border border-border bg-background p-3 shadow-soft sm:p-4"
      onSubmit={(event) => {
        event.preventDefault();
        navigate({ to: "/check-in", search: { restaurant: restaurantId, review: review.trim() || undefined } });
      }}
    >
      <TooltipProvider delayDuration={200}>
      <div className="flex items-center gap-2 sm:gap-3">
        <UserAvatar user={me} size="sm" />
        <input
          type="text"
          aria-label="Check-in text"
          placeholder={`What's on your plate, ${me.name.split(" ")[0]}?`}
          value={review}
          onChange={(event) => setReview(event.target.value.slice(0, 500))}
          maxLength={500}
          className="h-10 min-w-0 flex-1 rounded-lg bg-background px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Popover open={locationOpen} onOpenChange={setLocationOpen}>
          <PopoverTrigger asChild>
            <span className="shrink-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant={restaurant ? "secondary" : "ghost"} size="icon" className="text-primary" aria-label={restaurant ? `Change location: ${restaurant.name}` : "Check in at a location"}>
                    <MapPin />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{restaurant ? restaurant.name : "Check in at a location"}</TooltipContent>
              </Tooltip>
            </span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 max-w-[calc(100vw-32px)] p-0">
            {restaurant && (
              <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{restaurant.name}</span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove location" title="Remove location" onClick={() => setRestaurantId(undefined)}><X /></Button>
              </div>
            )}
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
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="submit" size="icon" className="shrink-0" aria-label="Continue check-in"><ArrowRight /></Button>
          </TooltipTrigger>
          <TooltipContent>Continue check-in</TooltipContent>
        </Tooltip>
      </div>
      </TooltipProvider>
    </form>
  );
}