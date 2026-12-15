/** Largest file accepted before resizing. */
export const MAX_PROFILE_IMAGE_BYTES = 10 * 1024 * 1024;
/** Edge length, in pixels, of the stored square profile image. */
export const PROFILE_IMAGE_SIZE = 320;
/** Largest zoom the reposition step allows, relative to the image just covering the frame. */
export const MAX_PROFILE_ZOOM = 4;

/** Returns an error message for files that can't be used as a profile image, or null. */
export function profileImageError(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Choose an image file (JPG, PNG, WebP or GIF).";
  if (file.size > MAX_PROFILE_IMAGE_BYTES) return "That image is over 10 MB. Choose a smaller one.";
  return null;
}

/**
 * Where the image sits inside the square crop frame: `x`/`y` are the frame-pixel
 * position of the image's top-left corner (zero or negative), and `zoom` multiplies
 * the scale at which the image's short side exactly fills the frame.
 */
export interface CropPosition {
  x: number;
  y: number;
  zoom: number;
}

export interface ImageSize {
  width: number;
  height: number;
}

/** Image scale, in frame pixels per image pixel, at the given zoom. */
export function cropScale(image: ImageSize, frame: number, zoom: number) {
  return (frame / Math.min(image.width, image.height)) * zoom;
}

/** Keeps zoom in range and the image covering the whole frame. */
export function clampCrop(position: CropPosition, image: ImageSize, frame: number): CropPosition {
  const zoom = Math.min(MAX_PROFILE_ZOOM, Math.max(1, position.zoom));
  const scale = cropScale(image, frame, zoom);
  const clamp = (value: number, shown: number) => Math.min(0, Math.max(frame - shown, value));
  return {
    zoom,
    x: clamp(position.x, image.width * scale),
    y: clamp(position.y, image.height * scale),
  };
}

/** The starting position: image centered, short side filling the frame. */
export function centeredCrop(image: ImageSize, frame: number): CropPosition {
  const scale = cropScale(image, frame, 1);
  return {
    zoom: 1,
    x: (frame - image.width * scale) / 2,
    y: (frame - image.height * scale) / 2,
  };
}

/** Changes zoom while keeping the point at the frame's center in place. */
export function zoomCrop(
  position: CropPosition,
  zoom: number,
  image: ImageSize,
  frame: number,
): CropPosition {
  const before = cropScale(image, frame, position.zoom);
  const after = cropScale(image, frame, Math.min(MAX_PROFILE_ZOOM, Math.max(1, zoom)));
  const center = frame / 2;
  return clampCrop(
    {
      zoom,
      x: center - ((center - position.x) / before) * after,
      y: center - ((center - position.y) / before) * after,
    },
    image,
    frame,
  );
}

/** The square of the source image, in image pixels, that the frame shows. */
export function cropSourceRect(position: CropPosition, image: ImageSize, frame: number) {
  const scale = cropScale(image, frame, position.zoom);
  // 0 - x rather than -x, so an edge position gives 0 instead of -0.
  return { x: (0 - position.x) / scale, y: (0 - position.y) / scale, side: frame / scale };
}

/** Decodes an image file; call the returned release() when done with it. */
export async function loadImageFile(file: File) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  return { image, url, release: () => URL.revokeObjectURL(url) };
}

/**
 * Renders the framed part of the image as a small square JPEG data URL, small
 * enough (typically 15–40 KB) to store directly in the user's Firestore document.
 */
export function renderCrop(
  image: HTMLImageElement,
  position: CropPosition,
  frame: number,
  size = PROFILE_IMAGE_SIZE,
): string {
  const natural = { width: image.naturalWidth, height: image.naturalHeight };
  const source = cropSourceRect(position, natural, frame);
  const target = Math.max(1, Math.round(Math.min(size, source.side)));
  const canvas = document.createElement("canvas");
  canvas.width = target;
  canvas.height = target;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas isn't available in this browser.");
  // White backing so transparent PNGs don't turn black as JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, target, target);
  context.drawImage(image, source.x, source.y, source.side, source.side, 0, 0, target, target);
  return canvas.toDataURL("image/jpeg", 0.85);
}
