import { Camera, ImageUp, Trash2 } from "lucide-react";
import { useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { UserAvatar } from "@/components/user-avatar";
import {
  centeredCrop,
  clampCrop,
  cropScale,
  loadImageFile,
  MAX_PROFILE_ZOOM,
  profileImageError,
  renderCrop,
  zoomCrop,
  type CropPosition,
  type ImageSize,
} from "@/lib/profile-image";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

/** On-screen size, in CSS pixels, of the round reposition frame. */
const FRAME = 256;
/** How far one arrow-key press moves the image, in frame pixels. */
const KEY_STEP = 10;

interface Editing {
  image: HTMLImageElement;
  url: string;
  release: () => void;
  size: ImageSize;
  position: CropPosition;
}

/**
 * The profile image is edited by clicking the avatar: a dialog accepts a dropped
 * image or one chosen from the device, lets the person drag and zoom it to recenter
 * it in the round frame, then saves the framed square.
 */
export function ProfilePhotoPicker({
  user,
  value,
  onSave,
}: {
  user: User;
  value: string;
  /** Persists the new image; an empty string removes it. Rejects if the save fails. */
  onSave: (photoURL: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<"preparing" | "saving" | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pan = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);

  const clearEditing = () =>
    setEditing((current) => {
      current?.release();
      return null;
    });

  const reset = () => {
    clearEditing();
    setDragging(false);
    setBusy(null);
    setError("");
  };

  const close = () => {
    setOpen(false);
    reset();
  };

  const save = async (photoURL: string) => {
    setError("");
    setBusy("saving");
    try {
      await onSave(photoURL);
      close();
    } catch (err) {
      console.error("Couldn't save profile image", err);
      setError("Couldn't save your photo. Try again.");
      setBusy(null);
    }
  };

  const takeFile = async (file: File | undefined) => {
    if (!file) return;
    const problem = profileImageError(file);
    if (problem) return setError(problem);
    setError("");
    setBusy("preparing");
    try {
      const loaded = await loadImageFile(file);
      const size = { width: loaded.image.naturalWidth, height: loaded.image.naturalHeight };
      clearEditing();
      setEditing({ ...loaded, size, position: centeredCrop(size, FRAME) });
    } catch {
      setError("Couldn't read that image. Try a different file.");
    } finally {
      setBusy(null);
    }
  };

  const move = (update: (position: CropPosition) => CropPosition) =>
    setEditing((current) =>
      current
        ? { ...current, position: clampCrop(update(current.position), current.size, FRAME) }
        : current,
    );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!editing) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pan.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: editing.position.x,
      y: editing.position.y,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = pan.current;
    if (!start) return;
    move((position) => ({
      ...position,
      x: start.x + event.clientX - start.pointerX,
      y: start.y + event.clientY - start.pointerY,
    }));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    move((position) => ({
      ...position,
      x: position.x + step[0] * KEY_STEP,
      y: position.y + step[1] * KEY_STEP,
    }));
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void takeFile(event.dataTransfer.files[0]);
  };

  const scale = editing ? cropScale(editing.size, FRAME, editing.position.zoom) : 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Change profile image"
        className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <UserAvatar user={{ ...user, photoURL: value || undefined }} size="xl" />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="h-6 w-6" aria-hidden />
        </span>
        <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-foreground text-background group-hover:hidden">
          <Camera className="h-3.5 w-3.5" aria-hidden />
        </span>
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (busy === "saving") return;
          if (next) setOpen(true);
          else close();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Reposition photo" : "Profile image"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Drag the photo to recenter it, and use the slider to zoom."
                : "Drag an image here, or choose one from your files."}
            </DialogDescription>
          </DialogHeader>

          {editing ? (
            <div className="flex flex-col items-center gap-5">
              <div
                role="application"
                aria-label="Photo position. Drag, or use the arrow keys, to move the photo."
                tabIndex={0}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => (pan.current = null)}
                onPointerCancel={() => (pan.current = null)}
                onKeyDown={onKeyDown}
                className="relative cursor-grab touch-none select-none overflow-hidden rounded-full bg-muted ring-1 ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
                style={{ width: FRAME, height: FRAME }}
              >
                <img
                  src={editing.url}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute max-w-none"
                  style={{
                    left: editing.position.x,
                    top: editing.position.y,
                    width: editing.size.width * scale,
                    height: editing.size.height * scale,
                  }}
                />
              </div>
              <div className="w-full max-w-64 text-sm font-medium">
                <span id="profile-photo-zoom">Zoom</span>
                <Slider
                  className="mt-3"
                  min={1}
                  max={MAX_PROFILE_ZOOM}
                  step={0.01}
                  value={[editing.position.zoom]}
                  onValueChange={([zoom]) =>
                    setEditing((current) =>
                      current && zoom !== undefined
                        ? {
                            ...current,
                            position: zoomCrop(current.position, zoom, current.size, FRAME),
                          }
                        : current,
                    )
                  }
                  aria-labelledby="profile-photo-zoom"
                />
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => move(() => centeredCrop(editing.size, FRAME))}
                >
                  Recenter
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => input.current?.click()}
                >
                  Choose another
                </Button>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex flex-col items-center gap-4 rounded-lg border-2 border-dashed border-border px-6 py-8 text-center transition-colors",
                dragging && "border-primary bg-muted",
              )}
            >
              <UserAvatar user={{ ...user, photoURL: value || undefined }} size="xl" />
              <p className="text-sm text-muted-foreground">
                {busy === "preparing"
                  ? "Preparing image…"
                  : dragging
                    ? "Drop to use this image"
                    : "Drop an image here"}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => input.current?.click()}
                disabled={busy !== null}
              >
                <ImageUp /> Choose from files
              </Button>
            </div>
          )}
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              void takeFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="flex-wrap gap-2 sm:justify-between sm:space-x-0">
            {!editing && value ? (
              <Button
                type="button"
                variant="ghost"
                disabled={busy !== null}
                onClick={() => void save("")}
              >
                <Trash2 /> Remove photo
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={busy === "saving"} onClick={close}>
                Cancel
              </Button>
              {editing && (
                <Button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void save(renderCrop(editing.image, editing.position, FRAME))}
                >
                  {busy === "saving" ? "Saving…" : "Save photo"}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
