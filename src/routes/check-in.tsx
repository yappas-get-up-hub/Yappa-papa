import { ClientOnly, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { Check, ImagePlus, X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { PhotoCarousel } from "@/components/photo-carousel";
import { RestaurantSearchPicker } from "@/components/restaurant-search-picker";
import { Button } from "@/components/ui/button";
import type { PinCoords } from "@/components/pin-drop-map";
import { MAX_CHECK_IN_PHOTO_BYTES, MAX_CHECK_IN_PHOTOS } from "@/lib/check-ins";
import { reverseGeocode } from "@/lib/city-search";
import { createManualRestaurant } from "@/lib/ensure-restaurant";
import { ASPECTS } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { AspectKey, AspectRatings, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

const PinDropMap = lazy(() => import("@/components/pin-drop-map"));

const MAX_PHOTOS = MAX_CHECK_IN_PHOTOS;

const REVIEW_STEPS = ["photos", "details", "story"] as const;
type ReviewStep = (typeof REVIEW_STEPS)[number];

/** Overall ★ from the detail scores, snapped to the nearest half-star. */
function averageAspectRating(aspects: AspectRatings): number {
  const values = ASPECTS.map(({ key }) => aspects[key]).filter((value) => value >= 1);
  if (values.length === 0) return 0;
  const mean = values.reduce((total, value) => total + value, 0) / values.length;
  return Math.min(5, Math.max(0.5, Math.round(mean * 2) / 2));
}

type CheckInSearch = {
  restaurant?: string | undefined;
  review?: string | undefined;
  /** Full-page manual place form (instead of inline in the picker). */
  manual?: boolean | undefined;
  /** Prefill for the manual place name. */
  name?: string | undefined;
};

export const Route = createFileRoute("/check-in")({
  validateSearch: (search: Record<string, unknown>): CheckInSearch => ({
    restaurant: typeof search["restaurant"] === "string" ? search["restaurant"] : undefined,
    review: typeof search["review"] === "string" ? search["review"].slice(0, 500) : undefined,
    manual: search["manual"] === true || search["manual"] === "true" || search["manual"] === "1",
    name: typeof search["name"] === "string" ? search["name"].slice(0, 120) : undefined,
  }),
  head: ({ match }) => {
    const manual = match.search.manual;
    return {
      meta: [
        { title: manual ? "Add a place — Yappas" : "Check in — Yappas" },
        {
          name: "description",
          content: manual
            ? "Add a restaurant that isn’t listed yet, then check in."
            : "Log a restaurant visit with photos, a rating and a review.",
        },
        { property: "og:title", content: manual ? "Add a place — Yappas" : "Check in — Yappas" },
        {
          property: "og:description",
          content: manual
            ? "Add a restaurant that isn’t listed yet, then check in."
            : "Log a restaurant visit with photos, a rating and a review.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: CheckInPage,
});

function CheckInPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const { state, authUid, firestoreRestaurants, getRestaurant, registerFirestoreRestaurant, postCheckIn } =
    useStore();

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
      return;
    }
    void navigate({ to: "/feed" });
  };

  const [restaurantId, setRestaurantId] = useState<string | undefined>(search.restaurant);
  // Picked image files with local preview links; uploaded to Firebase Storage when posting.
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [fileDragging, setFileDragging] = useState(false);
  const [dragPhotoIndex, setDragPhotoIndex] = useState<number | null>(null);
  const [overPhotoIndex, setOverPhotoIndex] = useState<number | null>(null);
  const [posting, setPosting] = useState(false);
  const [aspects, setAspects] = useState<AspectRatings>({ food: 0, service: 0, atmosphere: 0, value: 0 });
  const [review, setReview] = useState(search.review ?? "");
  const [dishesText, setDishesText] = useState("");
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [step, setStep] = useState<ReviewStep>("photos");
  const fileRef = useRef<HTMLInputElement>(null);
  const allAspectsRated = ASPECTS.every(({ key }) => aspects[key] >= 1);
  const rating = allAspectsRated ? averageAspectRating(aspects) : 0;

  useEffect(() => {
    if (search.restaurant) setRestaurantId(search.restaurant);
  }, [search.restaurant]);

  useEffect(() => {
    if (restaurantId) setStep("photos");
  }, [restaurantId]);

  // Signed in, check-ins are saved to Firestore, so the restaurant must come from the
  // Firestore restaurants collection (its id becomes the check-in's restaurantId).
  const restaurants = authUid ? firestoreRestaurants : state.restaurants;
  const restaurant = restaurantId ? getRestaurant(restaurantId) ?? restaurants.find((r) => r.id === restaurantId) : undefined;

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

  const reorderPhoto = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    setPhotos((list) => {
      if (from >= list.length || to >= list.length) return list;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      if (!moved) return list;
      next.splice(to, 0, moved);
      return next;
    });
  };

  const dishes = dishesText
    .split(/[\n,]+/)
    .map((dish) => dish.trim())
    .filter(Boolean)
    .slice(0, 30);

  const missing = [
    !restaurant && "a restaurant",
    photos.length === 0 && "at least one photo",
    !allAspectsRated && "ratings for food, service, atmosphere, and value",
  ].filter(Boolean) as string[];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "photos") {
      if (photos.length === 0) return;
      setStep("details");
      return;
    }
    if (step === "details") {
      setTriedSubmit(true);
      if (!allAspectsRated) return;
      setStep("story");
      setTriedSubmit(false);
      return;
    }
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

  // Bottom-nav check-in starts with place picking (nearby + search); the rest of
  // the form opens after a restaurant is chosen (or when one arrives via search params).
  if (!restaurant && search.manual) {
    return (
      <ManualPlacePage
        initialName={search.name ?? ""}
        authUid={authUid}
        onBack={() =>
          void navigate({
            to: "/check-in",
            search: { restaurant: undefined, review: search.review, manual: undefined, name: undefined },
          })
        }
        onCreated={(created) => {
          registerFirestoreRestaurant(created);
          setRestaurantId(created.id);
          void navigate({
            to: "/check-in",
            search: { restaurant: created.id, review: search.review, manual: undefined, name: undefined },
          });
        }}
      />
    );
  }

  if (!restaurant) {
    return (
      <CheckInShell>
        <PageHeader
          className="px-0 sm:px-0 lg:px-0"
          eyebrow="New check-in"
          onBack={goBack}
          backLabel="Close check-in"
          title={
            <>
              Where did you <em className="text-primary">eat</em>?
            </>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col pb-4">
          <RestaurantSearchPicker
            catalog={restaurants}
            selected={undefined}
            authUid={authUid}
            placeFirst
            className="min-h-0 flex-1"
            onSelect={(r) => setRestaurantId(r.id)}
            onClear={() => setRestaurantId(undefined)}
            onRestaurantCreated={registerFirestoreRestaurant}
            onAddManually={(draft) =>
              void navigate({
                to: "/check-in",
                search: {
                  restaurant: undefined,
                  review: search.review,
                  manual: true,
                  name: draft.name || undefined,
                },
              })
            }
          />
          {triedSubmit && (
            <p className="pt-2 text-center text-sm text-destructive">Pick where you ate to continue.</p>
          )}
        </div>
      </CheckInShell>
    );
  }

  const changeRestaurant = () => {
    setRestaurantId(undefined);
    setStep("photos");
    void navigate({
      to: "/check-in",
      search: {
        restaurant: undefined,
        review: review.trim() || search.review,
        manual: undefined,
        name: undefined,
      },
    });
  };

  const goReviewBack = () => {
    if (step === "story") {
      setStep("details");
      return;
    }
    if (step === "details") {
      setStep("photos");
      return;
    }
    changeRestaurant();
  };

  const ctaLabel =
    step === "photos" || step === "details"
      ? "Continue"
      : posting
        ? authUid
          ? "Uploading photos…"
          : "Posting…"
        : "Post check-in";

  return (
    <CheckInShell>
      <PageHeader
        className="px-0 sm:px-0 lg:px-0"
        eyebrow={restaurant.name}
        onBack={goReviewBack}
        backLabel={step === "photos" ? "Change place" : "Previous step"}
        action={
          <Button type="button" variant="soft" size="sm" onClick={changeRestaurant}>
            Change
          </Button>
        }
      />

      <form
        onSubmit={(e) => void submit(e)}
        className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div
          key={step}
          className={cn(
            "min-h-0 flex-1 animate-in fade-in slide-in-from-right-3 duration-300 fill-mode-both",
            step === "details" || step === "photos" ? "overflow-y-auto" : "overflow-hidden",
          )}
        >
          {step === "photos" && (
            <div className="space-y-3">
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
              {photos.length > 0 && (
                <div className="mx-auto w-full max-w-[min(100%,22rem)] sm:max-w-[min(100%,26rem)]">
                  <PhotoCarousel
                    key={photos.map((p) => p.url).join("|")}
                    photos={photos.map((p) => p.url)}
                    alt={restaurant.name}
                    className="aspect-square w-full animate-in zoom-in-95 fade-in rounded-2xl duration-300"
                  />
                </div>
              )}
              <div
                className={cn(
                  "mx-auto grid w-full max-w-[min(100%,22rem)] grid-cols-3 gap-2 rounded-2xl transition-shadow sm:max-w-[min(100%,26rem)] sm:grid-cols-4",
                  fileDragging && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                )}
                onDragEnter={(e) => {
                  if (e.dataTransfer.types.includes("Files")) setFileDragging(true);
                }}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes("Files")) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = photos.length < MAX_PHOTOS ? "copy" : "none";
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFileDragging(false);
                }}
                onDrop={(e) => {
                  if (!e.dataTransfer.types.includes("Files") || e.dataTransfer.files.length === 0) return;
                  e.preventDefault();
                  setFileDragging(false);
                  addFiles(e.dataTransfer.files);
                }}
              >
                {photos.map((p, i) => (
                  <div
                    key={p.url}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", String(i));
                      e.dataTransfer.effectAllowed = "move";
                      setDragPhotoIndex(i);
                    }}
                    onDragEnd={() => {
                      setDragPhotoIndex(null);
                      setOverPhotoIndex(null);
                    }}
                    onDragOver={(e) => {
                      if (dragPhotoIndex === null) return;
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = "move";
                      if (overPhotoIndex !== i) setOverPhotoIndex(i);
                    }}
                    onDragLeave={() => {
                      if (overPhotoIndex === i) setOverPhotoIndex(null);
                    }}
                    onDrop={(e) => {
                      if (dragPhotoIndex === null) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const raw = e.dataTransfer.getData("text/plain");
                      const from = raw === "" ? dragPhotoIndex : Number(raw);
                      if (Number.isInteger(from)) reorderPhoto(from, i);
                      setDragPhotoIndex(null);
                      setOverPhotoIndex(null);
                    }}
                    className={cn(
                      "group relative aspect-square cursor-grab overflow-hidden rounded-2xl bg-muted active:cursor-grabbing",
                      dragPhotoIndex === i && "opacity-40",
                      overPhotoIndex === i && dragPhotoIndex !== i && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                      i === 0 && "ring-1 ring-primary/40",
                    )}
                  >
                    <img
                      src={p.url}
                      alt={`Upload ${i + 1}`}
                      draggable={false}
                      className="pointer-events-none h-full w-full object-cover"
                    />
                    {i === 0 && (
                      <span className="absolute bottom-1.5 left-1.5 rounded-full bg-ink/75 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-ink-foreground">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      onPointerDown={(e) => e.stopPropagation()}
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
                      "flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-primary/40 bg-accent/60 px-2 text-center text-accent-foreground transition-[transform,background-color,border-color] hover:bg-accent active:scale-[0.99]",
                      fileDragging && "border-primary bg-accent",
                      photos.length === 0 && "col-span-3 sm:col-span-4",
                    )}
                  >
                    <ImagePlus className="h-6 w-6" />
                    <span className="text-xs font-semibold">
                      {fileDragging
                        ? "Drop photos to add them"
                        : photos.length === 0
                          ? "Drag photos here or click to choose"
                          : "Drop or add more"}
                    </span>
                  </button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {photos.length}/{MAX_PHOTOS} photos · drag to reorder · first is cover
              </p>
            </div>
          )}

          {step === "details" && (
            <div className="space-y-5">
              <div className="space-y-3">
                {ASPECTS.map(({ key, label }, index) => (
                  <div
                    key={key}
                    className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                    style={{ animationDelay: `${index * 60}ms`, animationDuration: "350ms" }}
                  >
                    <AspectRow
                      label={label}
                      value={aspects[key]}
                      onChange={(v) => setAspects((a) => ({ ...a, [key as AspectKey]: v }))}
                    />
                  </div>
                ))}
              </div>
              {triedSubmit && !allAspectsRated && (
                <p className="text-center text-sm text-destructive">Tap a score for food, service, atmosphere, and value.</p>
              )}
            </div>
          )}

          {step === "story" && (
            <div className="flex h-full min-h-0 flex-col gap-4">
              <div className="flex min-h-0 flex-[3] flex-col gap-2">
                <div className="flex shrink-0 items-baseline justify-between gap-3">
                  <p className="text-sm font-medium text-muted-foreground">Your review</p>
                  <p className="text-xs text-muted-foreground">{review.length}/500</p>
                </div>
                <div className="relative min-h-0 flex-1">
                  <textarea
                    value={review}
                    onChange={(e) => setReview(e.target.value.slice(0, 500))}
                    autoFocus
                    placeholder="What stood out? What should your friends order?"
                    className="absolute inset-0 h-full w-full resize-none overflow-y-auto overscroll-contain bg-transparent font-display text-xl leading-relaxed outline-none placeholder:font-sans placeholder:text-base placeholder:text-muted-foreground"
                  />
                </div>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2">
                <p className="shrink-0 text-sm font-medium text-muted-foreground">What you ordered · optional</p>
                <div className="relative min-h-0 flex-1">
                  <textarea
                    value={dishesText}
                    onChange={(e) => setDishesText(e.target.value)}
                    placeholder={"One dish per line\ne.g. Cacio e pepe\nTiramisu"}
                    aria-label="What you ordered"
                    className="absolute inset-0 h-full w-full resize-none overflow-y-auto overscroll-contain bg-transparent text-base leading-relaxed outline-none placeholder:text-muted-foreground"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 space-y-2 pb-3 pt-4">
          <Button
            type="submit"
            size="lg"
            className="w-full transition-transform active:scale-[0.99]"
            disabled={
              posting ||
              (step === "photos" && photos.length === 0) ||
              (step === "details" && !allAspectsRated)
            }
          >
            {step === "story" && <Check className="h-5 w-5" />}
            {ctaLabel}
          </Button>
          {step === "photos" && photos.length === 0 && (
            <p className="text-center text-xs text-muted-foreground">Add a photo to continue</p>
          )}
          {step === "details" && !allAspectsRated && (
            <p className="text-center text-xs text-muted-foreground">Rate all four to continue</p>
          )}
        </div>
      </form>
    </CheckInShell>
  );
}

function ManualPlacePage({
  initialName,
  authUid,
  onBack,
  onCreated,
}: {
  initialName: string;
  authUid: string | null;
  onBack: () => void;
  onCreated: (restaurant: Restaurant) => void;
}) {
  const [name, setName] = useState(initialName);
  const [pin, setPin] = useState<PinCoords | null>(null);
  const [placeLabel, setPlaceLabel] = useState("");
  const [geo, setGeo] = useState<{ city: string; state: string; address: string } | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => nameRef.current?.focus(), 80);
    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    if (!pin) {
      setPlaceLabel("");
      setGeo(null);
      return;
    }
    const controller = new AbortController();
    setLookingUp(true);
    void reverseGeocode(pin.lat, pin.lng, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result) {
          setPlaceLabel("Pinned location");
          setGeo({ city: "Unknown", state: "", address: "" });
          return;
        }
        setPlaceLabel(result.placeFormatted || [result.city, result.state].filter(Boolean).join(", "));
        setGeo({ city: result.city, state: result.state, address: result.address });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setPlaceLabel("Pinned location");
        setGeo({ city: "Unknown", state: "", address: "" });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLookingUp(false);
      });
    return () => controller.abort();
  }, [pin]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authUid || saving || !pin || !geo) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;
    setSaving(true);
    try {
      const restaurant = await createManualRestaurant(
        {
          name: trimmedName,
          city: geo.city,
          state: geo.state || undefined,
          address: geo.address || undefined,
          lat: pin.lat,
          lng: pin.lng,
        },
        authUid,
      );
      onCreated(restaurant);
    } catch (error) {
      console.error("Couldn't create restaurant", error);
      toast.error(error instanceof Error ? error.message : "Couldn't create that place.");
      setSaving(false);
    }
  };

  const canSubmit = Boolean(authUid && name.trim() && pin && geo && !lookingUp);

  return (
    <CheckInShell>
      <PageHeader
        className="px-0 sm:px-0 lg:px-0"
        eyebrow="New check-in"
        onBack={onBack}
        backLabel="Back to places"
        title={
          <>
            Add a <em className="text-primary">place</em>
          </>
        }
      />
      <form
        onSubmit={(e) => void submit(e)}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <label className="block shrink-0 space-y-1.5">
          <span className="text-sm font-medium">Restaurant name</span>
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Corner Deli"
            required
            maxLength={120}
            className="h-12 w-full rounded-2xl border border-border bg-paper px-4 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="flex shrink-0 items-baseline justify-between gap-3">
            <span className="text-sm font-medium">Location</span>
            <span className="text-xs text-muted-foreground">
              {lookingUp ? "Finding address…" : placeLabel || "Drop a pin"}
            </span>
          </div>
          <div className="min-h-[14rem] flex-1">
            <ClientOnly
              fallback={
                <div className="flex h-full min-h-0 items-center justify-center rounded-2xl border border-border bg-muted text-sm text-muted-foreground">
                  Loading map…
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="flex h-full min-h-0 items-center justify-center rounded-2xl border border-border bg-muted text-sm text-muted-foreground">
                    Loading map…
                  </div>
                }
              >
                <PinDropMap value={pin} onChange={setPin} className="h-full min-h-[14rem]" />
              </Suspense>
            </ClientOnly>
          </div>
        </div>
        <div className="shrink-0 space-y-2 pb-1 pt-1">
          <Button type="submit" size="lg" className="w-full" disabled={saving || !canSubmit}>
            {saving ? "Saving…" : "Use this place"}
          </Button>
          {!authUid && (
            <p className="text-center text-sm text-destructive">Sign in to add a place.</p>
          )}
          {authUid && !pin && (
            <p className="text-center text-sm text-muted-foreground">Drop a pin to continue.</p>
          )}
        </div>
      </form>
    </CheckInShell>
  );
}

/** Centered phone-width column that fills the check-in viewport on mobile and desktop. */
function CheckInShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-lg flex-col overflow-hidden px-4 no-scrollbar sm:px-6 lg:h-full lg:max-w-xl lg:px-4">
      {children}
    </div>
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
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-xs tabular-nums text-muted-foreground">{value > 0 ? `${value}/5` : "—"}</span>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => {
          const selected = n <= value;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${label} ${n} of 5`}
              onClick={() => onChange(value === n ? 0 : n)}
              className={cn(
                "flex h-11 flex-1 items-center justify-center rounded-xl text-xl transition-[transform,opacity,filter] duration-150 active:scale-95",
                selected ? "opacity-100" : "opacity-30 grayscale hover:opacity-50",
              )}
            >
              <span aria-hidden>🥔</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
