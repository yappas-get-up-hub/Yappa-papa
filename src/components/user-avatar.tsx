import { useState } from "react";

import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import type { User } from "@/lib/types";

const TONES: Record<User["tone"], string> = {
  1: "bg-tone-1",
  2: "bg-tone-2",
  3: "bg-tone-3",
  4: "bg-tone-4",
  5: "bg-tone-5",
  6: "bg-tone-6",
};

const SIZES = {
  xs: "h-6 w-6 text-[0.6rem]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-24 w-24 text-3xl",
};

export function UserAvatar({
  user,
  size = "md",
  ring = false,
  className,
}: {
  user: User;
  size?: keyof typeof SIZES;
  ring?: boolean;
  className?: string;
}) {
  const [failedURL, setFailedURL] = useState<string | null>(null);
  const photo = user.photoURL && user.photoURL !== failedURL ? user.photoURL : null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-display font-semibold text-foreground",
        TONES[user.tone],
        SIZES[size],
        ring && "ring-2 ring-background",
        className,
      )}
      aria-hidden
    >
      {photo ? (
        <img
          src={photo}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailedURL(photo)}
        />
      ) : (
        initials(user.name)
      )}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }: { users: User[]; max?: number }) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <div className="flex items-center -space-x-2">
      {shown.map((u) => (
        <UserAvatar key={u.id} user={u} size="xs" ring />
      ))}
      {extra > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[0.6rem] font-semibold ring-2 ring-background">
          +{extra}
        </span>
      )}
    </div>
  );
}
