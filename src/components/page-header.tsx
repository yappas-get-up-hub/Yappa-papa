import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2 px-4 pb-5 pt-6 sm:px-6 lg:px-0 lg:pt-0">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl">{title}</h1>
      {children}
    </div>
  );
}
