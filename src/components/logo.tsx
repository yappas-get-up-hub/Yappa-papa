import { cn } from "@/lib/utils";

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", size === "lg" ? "text-3xl" : "text-2xl")}>
      <span className="font-sans font-semibold uppercase tracking-[0.04em]">Yappas</span>
      <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
    </span>
  );
}
