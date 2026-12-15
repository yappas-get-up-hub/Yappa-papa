import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, ImagePlus, MapPin, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { StarInput } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { MAX_CHECK_IN_PHOTO_BYTES, MAX_CHECK_IN_PHOTOS } from "@/lib/check-ins";
import { ASPECTS, priceLabel } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { AspectKey, AspectRatings } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = MAX_CHECK_IN_PHOTOS;

const RATING_WORDS: Record<number, string> = {
  0.5: "Regret",
  1: "Wouldn't return",
  1.5: "Disappointing",
  2: "Meh",
  2.5: "Fine",
  3: "Good",
  3.5: "Really good",
  4: "Great",
  4.5: "Loved it",
  5: "Perfect night",
};

export const Route = createFileRoute("/check-in")({
  validateSearch: (search: Record<string, unknown>): { restaurant?: string | undefined; review?: string | undefined } => ({
    restaurant: typeof search["restaurant"] === "string" ? search["restaurant"] : undefined,
    review: typeof search["review"] === "string" ? search["review"].slice(0, 500) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Check in — Yappas" },
      { name: "description", content: "Log a restaurant visit with photos, a rating and a review." },
      { property: "og:title", content: "Check in — Yappas" },
      { property: "og:description", content: "Log a restaurant visit with photos, a rating and a review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckInPage,
});

function CheckInPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { state, authUid, firestoreRestaurants, postCheckIn } = useStore();

  const [restaurantId, setRestaurantId] = useState<string | undefined>(search.restaurant);
  const [query, setQuery] = useState("");
  // Picked image files with local preview links; uploaded to Firebase Storage when posting.
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [dragging, setDragging] = useState(false);
  const [posting, setPosting] = useState(false);
  const [rating, setRating] = useState(0);
  const [aspects, setAspects] = useState<AspectRatings>({ food: 0, service: 0, atmosphere: 0, value: 0 });
  const [review, setReview] = useState(search.review ?? "");
  const [dishes, setDishes] = useState<string[]>([]);
  const [dishDraft, setDishDraft] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [triedSubmit, setTriedSubmit] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVisitDate(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (search.restaurant) setRestaurantId(search.restaurant);
  }, [search.restaurant]);

  // Signed in, check-ins are saved to Firestore, so the restaurant must come from the
  // Firestore restaurants collection (its id becomes the check-in's restaurantId).
  const restaurants = authUid ? firestoreRestaurants : state.restaurants;
  const restaurant = restaurantId ? restaurants.find((r) => r.id === restaurantId) : undefined;
  const q = query.trim().toLowerCase();
  const options = restaurants
    .filter((r) => !q || `${r.name} ${r.cuisine} ${r.neighborhood}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Release preview links when the page closes.
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    const fitting = images.filter((f) => f.size <= MAX_CHECK_IN_PHOTO_BYTES);
    if (images.length < files.length) toast.message("Only image files can be added.");
    if (fitting.length < images.length) toast.message("Photos must be 10 MB or smaller.");
    const room = MAX_PHOTOS - photos.length;
    if (fitting.length > room) toast.message(`You can add up to ${MAX_PHOTOS} photos.`);
    const picked = fitting.slice(0, Math.max(0, room));
    setPhotos((p) => [...p, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };

  const removePhoto = (index: number) =>
    setPhotos((list) => {
      const gone = list[index];
      if (gone) URL.revokeObjectURL(gone.url);
      return list.filter((_, j) => j !== index);
    });

  const addDish = () => {
    const d = dishDraft.trim();
    if (d && !dishes.includes(d)) setDishes((x) => [...x, d]);
    setDishDraft("");
  };

  const missing = [!restaurant && "a restaurant", rating === 0 && "a rating"].filter(Boolean) as string[];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    if (missing.length || !restaurant || posting) return;
    setPosting(true);
    try {
      await postCheckIn({
        restaurantId: restaurant.id,
        rating,
        aspects,
        review,
        dishes,
        visitDate,
        files: photos.map((p) => p.file),
        previews: photos.map((p) => p.url),
      });
    } catch (error) {
      console.error("Couldn't post check-in", error);
      toast.error("Couldn't post your check-in. Try again.");
      setPosting(false);
      return;
    }
    // Signed out, the feed shows the local previews, so keep those links alive.
    if (!authUid) photosRef.current = [];
    toast.success(`Checked in at ${restaurant.name}`, { description: "Your friends can see it now." });
    void navigate({ to: "/feed" });
  };

  return (
    <div>
      <PageHeader eyebrow="New check-in" title={<>Where did you <em className="text-primary">eat</em>?</>} />

      <form onSubmit={(e) => void submit(e)} className="space-y-8 px-4 sm:px-6 lg:px-0">
        {/* Restaurant */}
        <Section title="Restaurant" error={triedSubmit && !restaurant ? "Pick where you ate" : undefined}>
          {restaurant ? (
            <div className="flex items-center gap-3 rounded-2xl bg-card p-2.5 pr-3 shadow-soft">
              <img
                src={restaurant.image}
                alt=""
                width={1024}
                height={1024}
                className="h-16 w-16 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-xl font-semibold">{restaurant.name}</p>
                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  {restaurant.neighborhood} · {restaurant.cuisine} · {priceLabel(restaurant.price)}
                </p>
              </div>
              <Button type="button" variant="soft" size="sm" onClick={() => setRestaurantId(undefined)}>
                Change
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-paper">
              <label className="flex h-12 items-center gap-3 border-b border-border px-4">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search restaurants"
                  aria-label="Search restaurants"
                  className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </label>
              <ul className="max-h-72 overflow-y-auto">
                {options.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setRestaurantId(r.id)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted"
                    >
                      <img
                        src={r.image}
                        alt=""
                        loading="lazy"
                        width={1024}
                        height={1024}
                        className="h-11 w-11 rounded-lg object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{r.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {r.cuisine} · {r.neighborhood}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
                {options.length === 0 && (
                  <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                    {restaurants.length === 0 ? "Loading restaurants…" : "No matches"}
                  </li>
                )}
              </ul>
            </div>
          )}
        </Section>

        {/* Photos */}
        <Section title="Photos" hint={`${photos.length}/${MAX_PHOTOS}`}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          {/* The whole area accepts dropped photos, not just the add button. */}
          <div
            className={cn(
              "grid grid-cols-3 gap-2 rounded-2xl transition-shadow sm:grid-cols-4",
              dragging && "ring-2 ring-primary ring-offset-2 ring-offset-background",
            )}
            onDragEnter={(e) => {
              if (e.dataTransfer.types.includes("Files")) setDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = photos.length < MAX_PHOTOS ? "copy" : "none";
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            {photos.map((p, i) => (
              <div key={p.url} className="group relative aspect-square overflow-hidden rounded-2xl bg-muted">
                <img src={p.url} alt={`Upload ${i + 1}`} className="h-full w-full object-cover" />
                {i === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-ink/75 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-ink-foreground">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink/75 text-ink-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-primary/40 bg-accent/60 px-2 text-center text-accent-foreground transition-colors hover:bg-accent",
                  dragging && "border-primary bg-accent",
                  photos.length === 0 && "col-span-3 aspect-[3/1] sm:col-span-4 sm:aspect-[4/1]",
                )}
              >
                <ImagePlus className="h-6 w-6" />
                <span className="text-xs font-semibold">
                  {dragging
                    ? "Drop photos to add them"
                    : photos.length === 0
                      ? "Drag photos here or click to choose"
                      : "Drop or add more"}
                </span>
              </button>
            )}
          </div>
        </Section>

        {/* Overall rating */}
        <Section title="Overall rating" error={triedSubmit && rating === 0 ? "Give it a rating" : undefined}>
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-paper px-4 py-6 shadow-soft">
            <StarInput value={rating} onChange={setRating} size={42} />
            <p className="h-7 font-display text-xl italic text-primary">
              {rating > 0 ? `${rating.toFixed(1)} — ${RATING_WORDS[rating]}` : "Tap a star · left half for ½"}
            </p>
          </div>
        </Section>

        {/* Aspects */}
        <Section title="The details" hint="Optional">
          <div className="space-y-3 rounded-2xl bg-paper p-4 shadow-soft">
            {ASPECTS.map(({ key, label }) => (
              <AspectRow
                key={key}
                label={label}
                value={aspects[key]}
                onChange={(v) => setAspects((a) => ({ ...a, [key as AspectKey]: v }))}
              />
            ))}
          </div>
        </Section>

        {/* Review */}
        <Section title="Your review" hint={`${review.length}/500`}>
          <textarea
            value={review}
            onChange={(e) => setReview(e.target.value.slice(0, 500))}
            rows={4}
            placeholder="What stood out? What should your friends order?"
            className="w-full resize-none rounded-2xl border border-border bg-paper p-4 font-display text-lg leading-relaxed outline-none placeholder:font-sans placeholder:text-base placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
        </Section>

        {/* Dishes */}
        <Section title="What you ordered" hint="Optional">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-paper p-2.5">
            {dishes.map((d) => (
              <span
                key={d}
                className="flex items-center gap-1 rounded-full bg-secondary py-1 pl-3 pr-1.5 text-sm font-medium text-secondary-foreground"
              >
                {d}
                <button
                  type="button"
                  aria-label={`Remove ${d}`}
                  onClick={() => setDishes((x) => x.filter((y) => y !== d))}
                  className="rounded-full p-0.5 hover:bg-paper/60"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              value={dishDraft}
              onChange={(e) => setDishDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addDish();
                }
              }}
              onBlur={addDish}
              placeholder={dishes.length ? "Add another" : "e.g. Cacio e pepe — press Enter"}
              aria-label="Add a dish"
              className="h-8 min-w-[10rem] flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </Section>

        {/* Date */}
        <Section title="When">
          <input
            type="date"
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            aria-label="Visit date"
            className="h-12 w-full rounded-2xl border border-border bg-paper px-4 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </Section>

        <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 bg-gradient-to-t from-background via-background to-transparent px-4 pb-2 pt-6 lg:bottom-0 lg:mx-0 lg:px-0">
          <Button type="submit" size="lg" className="w-full" disabled={posting}>
            <Check className="h-5 w-5" /> {posting ? (photos.length && authUid ? "Uploading photos…" : "Posting…") : "Post check-in"}
          </Button>
          {triedSubmit && missing.length > 0 && (
            <p className="mt-2 text-center text-sm text-destructive">Add {missing.join(" and ")} to post.</p>
          )}
        </div>
      </form>
    </div>
  );
}

function Section({
  title,
  hint,
  error,
  children,
}: {
  title: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">{title}</h2>
        {error ? (
          <span className="text-xs font-semibold text-destructive">{error}</span>
        ) : (
          hint && <span className="text-xs text-muted-foreground">{hint}</span>
        )}
      </div>
      {children}
    </section>
  );
}

function AspectRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-sm font-medium">{label}</span>
      <div className="flex flex-1 gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${label} ${n} of 5`}
            onClick={() => onChange(value === n ? 0 : n)}
            className={cn(
              "h-8 flex-1 rounded-lg text-xs font-bold",
              n <= value ? "bg-sage text-sage-foreground" : "bg-muted text-muted-foreground hover:bg-border",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
