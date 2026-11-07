import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

export function Stars({
  value,
  size = 14,
  className,
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
      aria-label={`${value} out of 5 stars`}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star className="absolute inset-0 text-border" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="text-star" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Letterboxd-style input: tap the left half of a star for a half rating. */
export function StarInput({
  value,
  onChange,
  size = 36,
}: {
  value: number;
  onChange: (v: number) => void;
  size?: number;
}) {
  return (
    <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Overall rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className="relative inline-block" style={{ width: size, height: size }}>
            <Star className="absolute inset-0 text-border" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            <span
              className="pointer-events-none absolute inset-0 overflow-hidden transition-[width] duration-150"
              style={{ width: `${fill * 100}%` }}
            >
              <Star className="text-star" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            </span>
            <button
              type="button"
              aria-label={`${n - 0.5} stars`}
              role="radio"
              aria-checked={value === n - 0.5}
              className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
              onClick={() => onChange(n - 0.5)}
            />
            <button
              type="button"
              aria-label={`${n} stars`}
              role="radio"
              aria-checked={value === n}
              className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
              onClick={() => onChange(n)}
            />
          </span>
        );
      })}
    </div>
  );
}

export function RatingNumber({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("font-display text-lg font-semibold tabular-nums", className)}>
      {value.toFixed(1)}
    </span>
  );
}
