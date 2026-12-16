import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Liquid-glass bubble used for push-page back controls. */
export const glassBackClassName =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/50 bg-white/25 text-foreground shadow-[0_8px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-xl backdrop-saturate-150 transition-[transform,background-color] hover:bg-white/35 active:scale-95 supports-[backdrop-filter]:bg-white/20";

export function GlassBackButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn("absolute left-4 sm:left-6", glassBackClassName, className)}
      {...props}
    >
      {children ?? <ChevronLeft className="h-5 w-5" />}
    </button>
  );
}

/** Glass back control as a router Link. */
export function GlassBackLink({
  className,
  children,
  ...props
}: {
  to: string;
  params?: Record<string, string>;
  className?: string;
  children?: ReactNode;
  "aria-label"?: string;
}) {
  // TanStack Link overloads don't flow through wrappers; cast keeps call sites typed loosely.
  const LinkAny = Link as typeof Link & ((p: Record<string, unknown>) => ReactNode);
  return (
    <LinkAny
      {...props}
      className={cn("absolute left-4 sm:left-6", glassBackClassName, className)}
    >
      {children ?? <ChevronLeft className="h-5 w-5" />}
    </LinkAny>
  );
}

/**
 * Mobile push chrome: centered title + liquid-glass back chevron.
 * Hidden from lg up — pair with a desktop PageHeader when needed.
 */
export function PushPageHeader({
  title,
  back,
  action,
  className,
}: {
  title: ReactNode;
  /** Glass back control (GlassBackButton / GlassBackLink / DialogClose with glassBackClassName). */
  back: ReactNode;
  /** Optional trailing control (e.g. Change), mirrored on the right. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-14 items-center justify-center px-4 pb-4 pt-[max(1.25rem,calc(0.75rem+env(safe-area-inset-top)))] sm:px-6 lg:hidden",
        className,
      )}
    >
      {back}
      {title ? (
        <h1 className="px-14 text-center text-lg font-semibold leading-none tracking-tight">
          {title}
        </h1>
      ) : null}
      {action ? (
        <div className="absolute right-4 sm:right-6">{action}</div>
      ) : null}
    </div>
  );
}
