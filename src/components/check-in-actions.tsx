import { ImagePlus, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MAX_CHECK_IN_PHOTO_BYTES, MAX_CHECK_IN_PHOTOS } from "@/lib/check-ins";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import { useStore } from "@/lib/store";
import type { CheckIn } from "@/lib/types";
import { cn } from "@/lib/utils";

type PhotoDraft =
  | { kind: "existing"; url: string }
  | { kind: "new"; file: File; preview: string };

type CheckInActionsProps = {
  checkIn: CheckIn;
  restaurantName: string;
  /** Called after a successful delete (e.g. refresh Discover). */
  onRemoved?: () => void;
  /** Called after a successful edit (e.g. refresh Discover). */
  onEdited?: () => void;
  className?: string;
  /** Accessible name for the ⋯ trigger. */
  "aria-label"?: string;
};

/**
 * Owner menu for a check-in: Edit (review + photos) or Delete (with confirm).
 */
export function CheckInActions({
  checkIn,
  restaurantName,
  onRemoved,
  onEdited,
  className,
  "aria-label": ariaLabel = "Check-in options",
}: CheckInActionsProps) {
  const { editCheckIn, removeCheckIn } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [review, setReview] = useState(checkIn.review);
  const [photos, setPhotos] = useState<PhotoDraft[]>([]);
  const [originalUrls, setOriginalUrls] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const resetDelete = () => {
    setAcknowledged(false);
    setRemoving(false);
  };

  const openEdit = () => {
    const existing = checkIn.photos.filter(Boolean).map((url) => ({
      kind: "existing" as const,
      url,
    }));
    setReview(checkIn.review);
    setPhotos(existing);
    setOriginalUrls(existing.map((p) => p.url));
    setEditOpen(true);
  };

  const closeEdit = () => {
    if (saving) return;
    setEditOpen(false);
    for (const photo of photosRef.current) {
      if (photo.kind === "new") URL.revokeObjectURL(photo.preview);
    }
  };

  useEffect(() => {
    return () => {
      for (const photo of photosRef.current) {
        if (photo.kind === "new") URL.revokeObjectURL(photo.preview);
      }
    };
  }, []);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const images = Array.from(list).filter((f) => f.type.startsWith("image/"));
    const fitting = images.filter((f) => f.size <= MAX_CHECK_IN_PHOTO_BYTES);
    if (images.length < list.length) toast.message("Only image files can be added.");
    if (fitting.length < images.length) toast.message("Photos must be 10 MB or smaller.");
    const room = MAX_CHECK_IN_PHOTOS - photos.length;
    if (fitting.length > room) toast.message(`You can add up to ${MAX_CHECK_IN_PHOTOS} photos.`);
    const picked = fitting.slice(0, Math.max(0, room));
    setPhotos((current) => [
      ...current,
      ...picked.map((file) => ({
        kind: "new" as const,
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);
  };

  const removePhoto = (index: number) => {
    setPhotos((list) => {
      const gone = list[index];
      if (gone?.kind === "new") URL.revokeObjectURL(gone.preview);
      return list.filter((_, i) => i !== index);
    });
  };

  const saveEdit = async () => {
    if (saving) return;
    if (photos.length === 0) {
      toast.message("Keep at least one photo.");
      return;
    }
    setSaving(true);
    try {
      const keepPhotos = photos
        .filter((p): p is Extract<PhotoDraft, { kind: "existing" }> => p.kind === "existing")
        .map((p) => p.url);
      const addFilesList = photos
        .filter((p): p is Extract<PhotoDraft, { kind: "new" }> => p.kind === "new")
        .map((p) => p.file);
      const keptSet = new Set(keepPhotos);
      const removedPhotos = originalUrls.filter((url) => !keptSet.has(url));
      await editCheckIn(checkIn.id, {
        review,
        keepPhotos,
        addFiles: addFilesList,
        removedPhotos,
      });
      toast.success("Check-in updated");
      setEditOpen(false);
      for (const photo of photos) {
        if (photo.kind === "new") URL.revokeObjectURL(photo.preview);
      }
      onEdited?.();
    } catch (error: unknown) {
      console.error("Couldn't update check-in", error);
      toast.error("Couldn't save your edits. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    if (!acknowledged || removing) return;
    setRemoving(true);
    try {
      await removeCheckIn(checkIn.id);
      toast.success("Check-in removed");
      setDeleteOpen(false);
      resetDelete();
      onRemoved?.();
    } catch (error: unknown) {
      console.error("Couldn't remove check-in", error);
      toast.error("Couldn't remove that check-in. Try again.");
      setRemoving(false);
    }
  };

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("shrink-0 text-muted-foreground", className)}
            aria-label={ariaLabel}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onClick={(event) => event.stopPropagation()}
          className="min-w-40"
        >
          <DropdownMenuItem
            onSelect={() => {
              setMenuOpen(false);
              window.setTimeout(openEdit, 0);
            }}
          >
            <Pencil />
            Edit post
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => {
              setMenuOpen(false);
              window.setTimeout(() => setDeleteOpen(true), 0);
            }}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={editOpen} onOpenChange={(open) => (open ? setEditOpen(true) : closeEdit())}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
          onClick={(event) => event.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle>Edit check-in</DialogTitle>
            <DialogDescription>
              Update your photos and review for{" "}
              <span className="font-medium text-foreground">{restaurantName}</span>. Ratings and
              dishes stay the same.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Photos</p>
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  disabled={saving || photos.length >= MAX_CHECK_IN_PHOTOS}
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  Add
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    addFiles(event.target.files);
                    event.target.value = "";
                  }}
                />
              </div>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {photos.map((photo, index) => {
                  const src =
                    photo.kind === "existing"
                      ? resolveRestaurantImage(photo.url)
                      : photo.preview;
                  return (
                    <li
                      key={`${photo.kind}-${src}-${index}`}
                      className="relative aspect-square overflow-hidden rounded-xl bg-muted"
                    >
                      <img src={src} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove photo ${index + 1}`}
                        disabled={saving}
                        className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink/80 text-paper"
                        onClick={() => removePhoto(index)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {photos.length === 0 && (
                <p className="text-sm text-muted-foreground">Add at least one photo.</p>
              )}
            </div>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">Review</span>
              <textarea
                value={review}
                onChange={(event) => setReview(event.target.value.slice(0, 500))}
                rows={4}
                disabled={saving}
                placeholder="What stood out?"
                className="w-full resize-none rounded-2xl border border-border bg-paper px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <span className="block text-right text-xs tabular-nums text-muted-foreground">
                {review.trim().length}/500
              </span>
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={closeEdit}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving || photos.length === 0}
              onClick={() => void saveEdit()}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (removing) return;
          setDeleteOpen(open);
          if (!open) resetDelete();
        }}
      >
        <AlertDialogContent
          onClick={(event) => event.stopPropagation()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this check-in?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes your visit to{" "}
              <span className="font-medium text-foreground">{restaurantName}</span>, including its
              photos and review. This can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border"
              checked={acknowledged}
              disabled={removing}
              onChange={(event) => setAcknowledged(event.target.checked)}
            />
            <span>I understand this check-in will be permanently removed.</span>
          </label>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={!acknowledged || removing}
              onClick={() => void confirmRemove()}
            >
              {removing ? "Removing…" : "Remove check-in"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
