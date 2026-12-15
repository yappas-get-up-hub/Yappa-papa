import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";

import { UserAvatar } from "@/components/user-avatar";
import { useStore } from "@/lib/store";

export function FeedComposer() {
  const { me } = useStore();
  const navigate = useNavigate();
  const firstName = me.name.split(" ")[0] || "there";

  return (
    <button
      type="button"
      aria-label="Start a new check-in"
      className="group flex w-full items-center gap-3 rounded-2xl bg-paper p-3.5 text-left shadow-soft transition-[transform,box-shadow] hover:shadow-lift active:scale-[0.99] sm:gap-4 sm:p-4"
      onClick={() =>
        void navigate({
          to: "/check-in",
          search: {
            restaurant: undefined,
            review: undefined,
            manual: undefined,
            name: undefined,
          },
        })
      }
    >
      <UserAvatar user={me} size="md" className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-semibold leading-tight tracking-tight">
          Start a check-in
        </span>
        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
          {firstName}, where did you eat?
        </span>
      </span>
      <span
        aria-hidden
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-soft transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} />
      </span>
    </button>
  );
}
