import { Stars } from "@/components/stars";
import { ASPECTS } from "@/lib/format";
import type { AspectKey } from "@/lib/types";
import { cn } from "@/lib/utils";

interface RestaurantYappaRatingProps {
  avg: number;
  visits: number;
  aspects: Record<AspectKey, number>;
  className?: string | undefined;
  /** Compact card for the desktop right rail. */
  compact?: boolean | undefined;
}

/** Overall score + potato aspect breakdown for a restaurant. */
export function RestaurantYappaRating({
  avg,
  visits,
  aspects,
  className,
  compact = false,
}: RestaurantYappaRatingProps) {
  if (visits <= 0) {
    return (
      <section
        aria-label="Yappa rating"
        className={cn("rounded-3xl bg-paper p-5 shadow-soft", className)}
      >
        <h2 className="text-xl font-semibold">Yappa rating</h2>
        <p className="mt-3 text-sm text-muted-foreground">No check-ins yet.</p>
      </section>
    );
  }

  return (
    <section
      aria-label="Yappa rating"
      className={cn(
        "rounded-3xl bg-paper p-5 shadow-soft",
        !compact && "grid gap-4 sm:grid-cols-[auto_1fr] sm:gap-8 sm:p-6",
        compact && "space-y-5",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center gap-4",
          compact ? "flex-col items-start gap-1" : "sm:flex-col sm:items-start sm:gap-1",
        )}
      >
        <span
          className={cn(
            "font-display font-semibold leading-none tabular-nums",
            compact ? "text-5xl" : "text-6xl",
          )}
        >
          {avg.toFixed(1)}
        </span>
        <div>
          <Stars value={avg} size={compact ? 14 : 16} />
          <p className="mt-1 text-xs text-muted-foreground">
            {visits} check-in{visits > 1 ? "s" : ""}
          </p>
        </div>
      </div>
      <div className="min-w-0">
        <h2 className={cn("mb-3 font-semibold", compact ? "text-sm" : "text-sm")}>Yappa rating</h2>
        <dl className="space-y-2.5">
          {ASPECTS.map(({ key, label }) => (
            <div key={key} className="flex items-center gap-3 text-sm">
              <dt className={cn("shrink-0 font-medium", compact ? "w-20" : "w-24")}>{label}</dt>
              <dd
                className="flex flex-1 gap-0.5"
                aria-label={`${label} ${aspects[key].toFixed(1)} of 5`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <span
                    key={n}
                    className="relative inline-block h-5 w-5 shrink-0 text-base leading-5"
                    aria-hidden="true"
                  >
                    <span className="absolute inset-0 opacity-25 grayscale">🥔</span>
                    <span
                      className="absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap"
                      style={{
                        width: `${Math.max(0, Math.min(1, aspects[key] - (n - 1))) * 100}%`,
                      }}
                    >
                      🥔
                    </span>
                  </span>
                ))}
              </dd>
              <span className="w-8 text-right tabular-nums text-muted-foreground">
                {aspects[key].toFixed(1)}
              </span>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
