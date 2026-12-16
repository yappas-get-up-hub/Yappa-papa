import type { ReactNode } from "react";

import { GlassBackButton, PushPageHeader } from "@/components/push-page-header";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  onBack,
  backLabel = "Go back",
  mobileTitle,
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
  /** Compact centered title for the mobile push chrome. Defaults to `title` or `eyebrow`. */
  mobileTitle?: ReactNode;
  /** Optional control on the title/eyebrow row (e.g. Change). */
  action?: ReactNode | undefined;
  children?: ReactNode;
  className?: string | undefined;
}) {
  const pushTitle = mobileTitle ?? title ?? eyebrow;
  const showPush = Boolean(onBack && pushTitle);

  return (
    <>
      {showPush && (
        <PushPageHeader
          title={pushTitle}
          back={<GlassBackButton aria-label={backLabel} onClick={onBack} />}
          action={action}
        />
      )}
      <div
        className={cn(
          "space-y-2 px-4 pb-5 pt-6 sm:px-6 lg:px-0 lg:pt-0",
          showPush && "hidden lg:block",
          !title && "pb-4",
          className,
        )}
      >
        {!title ? (
          <>
            <div className="flex items-center gap-2">
              {eyebrow && <p className="eyebrow min-w-0 flex-1 truncate">{eyebrow}</p>}
              {action && <div className="shrink-0">{action}</div>}
            </div>
            {children}
          </>
        ) : (
          <>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <div className={action ? "flex items-start gap-2" : undefined}>
              <h1 className="min-w-0 flex-1 text-3xl font-semibold leading-[1.05] sm:text-4xl lg:text-[2.5rem]">
                {title}
              </h1>
              {action && <div className="mt-1 shrink-0 sm:mt-2">{action}</div>}
            </div>
            {children}
          </>
        )}
      </div>
    </>
  );
}
