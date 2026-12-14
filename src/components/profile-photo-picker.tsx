import { Camera, ImageUp, Trash2 } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { profileImageError, resizeProfileImage } from "@/lib/profile-image";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The profile image is edited by clicking the avatar: a dialog accepts a dropped
 * image or one chosen from the device, then hands the resized image to onChange.
 */
export function ProfilePhotoPicker({
  user,
  value,
  onChange,
}: {
  user: User;
  value: string;
  onChange: (photoURL: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setPending(null);
    setDragging(false);
    setBusy(false);
    setError("");
  };

  const takeFile = async (file: File | undefined) => {
    if (!file) return;
    const problem = profileImageError(file);
    if (problem) return setError(problem);
    setError("");
    setBusy(true);
    try {
      setPending(await resizeProfileImage(file));
    } catch {
      setError("Couldn't read that image. Try a different file.");
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void takeFile(event.dataTransfer.files[0]);
  };

  const finish = (photoURL: string) => {
    onChange(photoURL);
    setOpen(false);
    reset();
  };

  const preview = pending ?? value;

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
          setOpen(next);
          if (!next) reset();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Profile image</DialogTitle>
            <DialogDescription>
              Drag an image here, or choose one from your files.
            </DialogDescription>
          </DialogHeader>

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
            <UserAvatar user={{ ...user, photoURL: preview || undefined }} size="xl" />
            <p className="text-sm text-muted-foreground">
              {busy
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
              disabled={busy}
            >
              <ImageUp /> Choose from files
            </Button>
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
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            {value && !pending ? (
              <Button type="button" variant="ghost" onClick={() => finish("")}>
                <Trash2 /> Remove photo
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!pending || busy}
                onClick={() => pending && finish(pending)}
              >
                Use this photo
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
