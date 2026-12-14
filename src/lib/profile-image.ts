/** Largest file accepted before resizing. */
export const MAX_PROFILE_IMAGE_BYTES = 10 * 1024 * 1024;
/** Edge length, in pixels, of the stored square profile image. */
export const PROFILE_IMAGE_SIZE = 320;

/** Returns an error message for files that can't be used as a profile image, or null. */
export function profileImageError(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Choose an image file (JPG, PNG, WebP or GIF).";
  if (file.size > MAX_PROFILE_IMAGE_BYTES) return "That image is over 10 MB. Choose a smaller one.";
  return null;
}

/**
 * Center-crops an image file to a square and scales it down to a small JPEG data URL,
 * small enough (typically 15–40 KB) to store directly in the user's Firestore document.
 */
export async function resizeProfileImage(file: File, size = PROFILE_IMAGE_SIZE): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const target = Math.min(size, side);
    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas isn't available in this browser.");
    // White backing so transparent PNGs don't turn black as JPEG.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, target, target);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      target,
      target,
    );
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
