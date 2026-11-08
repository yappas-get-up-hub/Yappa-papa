import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";

export function PhotoViewer({ photos, alt, index, onIndexChange, open, onOpenChange }: {
  photos: string[];
  alt: string;
  index: number;
  onIndexChange: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const move = (direction: number) => onIndexChange((index + direction + photos.length) % photos.length);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay className="bg-ink/95 motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex items-center justify-center px-3 py-16 outline-none sm:px-16"
          onClick={(event) => { if (event.target === event.currentTarget) onOpenChange(false); }}
          onKeyDown={(event) => {
            if (photos.length < 2) return;
            if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
            if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
          }}
        >
          <DialogTitle className="sr-only">{alt} — full photo</DialogTitle>
          <img src={photos[index]} alt={`${alt} — full photo ${index + 1}`} className="max-h-full max-w-full object-contain" />
          <DialogPrimitive.Close asChild>
            <Button variant="ink" size="icon" aria-label="Close photo" title="Close photo" className="absolute right-3 top-3">
              <X />
            </Button>
          </DialogPrimitive.Close>
          {photos.length > 1 && <>
            <span className="absolute left-4 top-5 text-sm font-semibold text-ink-foreground">{index + 1} / {photos.length}</span>
            <Button variant="ink" size="icon" aria-label="Previous photo" title="Previous photo" onClick={() => move(-1)} className="absolute bottom-3 left-1/2 -translate-x-14 sm:bottom-auto sm:left-3 sm:translate-x-0"><ChevronLeft /></Button>
            <Button variant="ink" size="icon" aria-label="Next photo" title="Next photo" onClick={() => move(1)} className="absolute bottom-3 left-1/2 translate-x-4 sm:bottom-auto sm:left-auto sm:right-3 sm:translate-x-0"><ChevronRight /></Button>
          </>}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}