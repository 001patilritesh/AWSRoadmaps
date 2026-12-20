/** Longest side of an image added to a lab; bigger photos and screenshots are scaled down. */
export const MAX_IMAGE_SIDE = 1600;
/** Size of one encoded image; a few of them stay well under the lab notes limit (6 MB). */
export const MAX_IMAGE_CHARS = 900_000;
const QUALITIES = [0.85, 0.7, 0.55, 0.4];

/** The size that keeps the aspect ratio and fits in a max × max square; never enlarges. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Turns an image file (picked or pasted) into a downscaled WebP data URL, lowering the quality
 * until it fits `MAX_IMAGE_CHARS`. Browser only.
 */
export async function imageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("That file isn't an image.");
  }
  const bitmap = await createImageBitmap(file);
  const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_IMAGE_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of QUALITIES) {
    const url = canvas.toDataURL("image/webp", quality);
    if (url.length <= MAX_IMAGE_CHARS) return url;
  }
  throw new Error("This image is too large, even after shrinking it.");
}
