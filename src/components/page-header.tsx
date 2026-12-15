import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  onBack,
  backLabel = "Go back",
  action,
  children,
  className,
}: {
  eyebrow?: string;
  /** Large page title. Omit for a compact header (back + eyebrow + action). */
  title?: ReactNode;
  /** When set, a back control sits on the same row as the title (or eyebrow). */
  onBack?: (() => void) | undefined;
  backLabel?: string | undefined;
  /** Optional control on the title/eyebrow row (e.g. Change). */
  action?: ReactNode | undefined;
  children?: ReactNode;
  className?: string | undefined;
}) {
  const backButton = onBack ? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="shrink-0"
      aria-label={backLabel}
      onClick={onBack}
    >
      <ArrowLeft className="h-5 w-5" />
    </Button>
  ) : null;

  if (!title) {
    return (
      <div className={cn("space-y-2 px-4 pb-4 pt-6 sm:px-6 lg:px-0 lg:pt-0", className)}>
        <div className="flex items-center gap-2">
          {backButton}
          {eyebrow && <p className="eyebrow min-w-0 flex-1 truncate">{eyebrow}</p>}
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {children}
      </div>
    );
  }

  const titleRow = Boolean(onBack || action);
  return (
    <div className={cn("space-y-2 px-4 pb-5 pt-6 sm:px-6 lg:px-0 lg:pt-0", className)}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <div className={titleRow ? "flex items-start gap-2" : undefined}>
        {backButton && <div className="mt-0.5 shrink-0 sm:mt-1">{backButton}</div>}
        <h1 className="min-w-0 flex-1 text-3xl font-semibold leading-[1.05] sm:text-4xl lg:text-[2.5rem]">
          {title}
        </h1>
        {action && <div className="mt-1 shrink-0 sm:mt-2">{action}</div>}
      </div>
      {children}
    </div>
  );
}
