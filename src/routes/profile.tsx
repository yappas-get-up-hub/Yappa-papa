import { createFileRoute } from "@tanstack/react-router";
import { Save } from "lucide-react";
import { useState, type FormEvent } from "react";

import { userSlug } from "@/lib/user-slug";
import { useStore } from "@/lib/store";
import type { ProfileDetails } from "@/lib/store-reducer";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CityInput } from "@/components/city-input";
import { ProfilePhotoPicker } from "@/components/profile-photo-picker";
import { GlassBackLink, PushPageHeader } from "@/components/push-page-header";
import { UserAvatar } from "@/components/user-avatar";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Personal details — Yappas" },
      { name: "description", content: "Manage your Yappas personal details, birthday, location and biography." },
      { property: "og:title", content: "Personal details — Yappas" },
      { property: "og:description", content: "Manage your Yappas personal details, birthday, location and biography." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MyProfile,
});

function MyProfile() {
  const { me, authUid, state, getRestaurant, updateProfile, updateProfilePhoto, profileSync } = useStore();
  const cuisineCounts = new Map<string, number>();
  state.checkIns.filter((checkIn) => checkIn.userId === me.id).forEach((checkIn) => {
    const restaurant = getRestaurant(checkIn.restaurantId);
    if (restaurant) cuisineCounts.set(restaurant.cuisine, (cuisineCounts.get(restaurant.cuisine) ?? 0) + 1);
  });
  const topCuisines = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const maxCuisine = topCuisines[0]?.[1] ?? 1;
  const back = authUid ? (
    <GlassBackLink to="/people/$uid" params={{ uid: authUid }} aria-label="Back to You" />
  ) : (
    <GlassBackLink
      to="/users/$userSlug"
      params={{ userSlug: userSlug(me) }}
      aria-label="Back to You"
    />
  );
  return (
    <section className="lg:pt-0">
      <PushPageHeader title="Personal details" back={back} />
      <div className="px-4 sm:px-6 lg:px-0">
        <div className="hidden items-center gap-4 border-b border-border pb-6 pt-6 lg:flex">
          <UserAvatar user={me} size="lg" />
          <div>
            <h1 className="text-3xl font-semibold">Personal details</h1>
            <p className="mt-1 text-sm text-muted-foreground">@{me.handle}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 border-b border-border pb-6 lg:hidden">
          <UserAvatar user={me} size="lg" />
          <div>
            <p className="text-sm text-muted-foreground">@{me.handle}</p>
          </div>
        </div>
        {profileSync === "loading" ? (
          <p role="status" className="py-6 text-sm text-muted-foreground">Loading your profile…</p>
        ) : profileSync === "error" ? (
          <p role="alert" className="py-6 text-sm text-destructive">
            Couldn&apos;t load your profile. Refresh the page to try again.
          </p>
        ) : (
          // Remount once loading finishes so the form starts from the loaded document.
          <ProfileForm
            key={profileSync}
            me={me}
            updateProfile={updateProfile}
            updateProfilePhoto={updateProfilePhoto}
          />
        )}
        {topCuisines.length > 0 && (
          <section aria-label="Taste profile" className="border-t border-border py-6">
            <h2 className="mb-4 text-xl font-semibold">Taste profile</h2>
            <div className="space-y-3">
              {topCuisines.map(([cuisine, count]) => (
                <div key={cuisine} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 truncate font-medium">{cuisine}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-sage"
                      style={{ width: `${(count / maxCuisine) * 100}%` }}
                    />
                  </span>
                  <span className="w-6 text-right tabular-nums text-muted-foreground">{count}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}

function ProfileForm({ me, updateProfile, updateProfilePhoto }: {
  me: User;
  updateProfile: (details: ProfileDetails) => Promise<void>;
  updateProfilePhoto: (photoURL: string) => Promise<void>;
}) {
  const [details, setDetails] = useState({
    name: me.name, handle: me.handle, bio: me.bio, city: me.city, birthDate: me.birthDate ?? "", photoURL: me.photoURL ?? "",
  });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const change = (key: keyof typeof details, value: string) => { setDetails((current) => ({ ...current, [key]: value })); setStatus("idle"); };
  // The photo saves on its own; keep the form in step so a later "Save details" doesn't undo it.
  const savePhoto = async (photoURL: string) => {
    await updateProfilePhoto(photoURL);
    setDetails((current) => ({ ...current, photoURL }));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus("saving");
    try {
      await updateProfile(details);
      setStatus("saved");
    } catch (err) {
      console.error("Couldn't save profile", err);
      setError(err instanceof Error && err.message.includes("permission") ? "Firestore refused the save. Check the security rules." : "Couldn't save your details. Try again.");
      setStatus("error");
    }
  };
  return (
    <form className="space-y-6 py-6" onSubmit={submit}>
      <div className="flex items-center gap-4">
        <ProfilePhotoPicker user={{ ...me, name: details.name || me.name }} value={details.photoURL} onSave={savePhoto} />
        <div className="text-sm"><p className="font-semibold">Profile image</p><p className="text-muted-foreground">Click your photo to change or reposition it.</p></div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-semibold">Full name<Input value={details.name} onChange={(event) => change("name", event.target.value)} required maxLength={80} autoComplete="name" className="mt-2" /></label>
        <label className="space-y-2 text-sm font-semibold">Username<Input value={details.handle} onChange={(event) => change("handle", event.target.value)} required maxLength={40} autoComplete="username" className="mt-2" /></label>
        <label className="space-y-2 text-sm font-semibold">Birthday<Input type="date" value={details.birthDate} onChange={(event) => change("birthDate", event.target.value)} autoComplete="bday" className="mt-2" /></label>
        <label className="space-y-2 text-sm font-semibold">Location<CityInput value={details.city} onChange={(city) => change("city", city)} placeholder="Start typing a city" maxLength={100} autoComplete="off" className="mt-2" /></label>
      </div>
      <label className="block text-sm font-semibold">About you<Textarea value={details.bio} onChange={(event) => change("bio", event.target.value)} maxLength={500} rows={4} className="mt-2" /></label>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={status === "saving"}><Save /> {status === "saving" ? "Saving…" : "Save details"}</Button>
        {status === "saved" && <p role="status" className="text-sm text-sage">Details saved</p>}
        {status === "error" && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </form>
  );
}
