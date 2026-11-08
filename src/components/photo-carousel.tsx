import { useRef, useState } from "react";

import { PhotoViewer } from "@/components/photo-viewer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PhotoCarousel({
  photos,
  alt,
  className,
  onDoubleTap,
  enableFullView = false,
}: {
  photos: string[];
  alt: string;
  className?: string;
  onDoubleTap?: () => void;
  enableFullView?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  if (photos.length === 0) return null;

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      <div
        ref={ref}
        className="no-scrollbar snap-row flex h-full w-full overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        onDoubleClick={onDoubleTap}
      >
        {photos.map((src, i) => enableFullView ? (
          <Button key={src + i} variant="ghost" aria-label={`Open ${alt} — photo ${i + 1}`} className="h-full w-full shrink-0 rounded-none p-0 hover:bg-transparent active:scale-100" onClick={() => { setViewerIndex(i); setViewerOpen(true); }}>
            <img src={src} alt={`${alt} — photo ${i + 1}`} loading={i === 0 ? "eager" : "lazy"} width={1024} height={1024} className="h-full w-full object-cover" draggable={false} />
          </Button>
        ) : (
          <img
            key={src + i}
            src={src}
            alt={`${alt} — photo ${i + 1}`}
            loading={i === 0 ? "eager" : "lazy"}
            width={1024}
            height={1024}
            className="h-full w-full shrink-0 object-cover"
            draggable={false}
          />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <span className="absolute right-3 top-3 rounded-full bg-ink/70 px-2 py-0.5 text-[0.7rem] font-semibold text-ink-foreground backdrop-blur">
            {index + 1}/{photos.length}
          </span>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {photos.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show photo ${i + 1}`}
                onClick={() =>
                  ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: "smooth" })
                }
                className={cn(
                  "h-1.5 rounded-full bg-paper/60 transition-all",
                  i === index ? "w-5 bg-paper" : "w-1.5",
                )}
              />
            ))}
          </div>
        </>
      )}
      {enableFullView && <PhotoViewer photos={photos} alt={alt} index={viewerIndex} onIndexChange={setViewerIndex} open={viewerOpen} onOpenChange={setViewerOpen} />}
    </div>
  );
}
