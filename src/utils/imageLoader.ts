const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 35 * 1024 * 1024;

export interface LoadedImageAsset {
  bitmap: HTMLImageElement;
  width: number;
  height: number;
  name: string;
  sizeBytes: number;
  objectUrl: string;
}

export function validateImageFile(file: File): string | null {
  if (!file) return 'No file selected.';
  const lower = file.name.toLowerCase();
  const hasValidExt = lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp');
  if (!SUPPORTED_TYPES.has(file.type) && !hasValidExt) {
    return 'Unsupported format. Please upload a JPG, JPEG, PNG, or WebP photograph.';
  }
  if (file.size === 0) return 'This file appears to be empty or corrupted.';
  if (file.size > MAX_FILE_BYTES) return 'File is larger than 35 MB. Please choose a smaller photograph.';
  return null;
}

export async function loadLocalImageFile(file: File): Promise<LoadedImageAsset> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = 'async';
      el.onload = () => {
        if (el.naturalWidth === 0 || el.naturalHeight === 0) {
          reject(new Error('Image has invalid dimensions or is corrupted.'));
          return;
        }
        resolve(el);
      };
      el.onerror = () => reject(new Error('Unable to read this image. The file may be corrupted.'));
      el.src = objectUrl;
    });
    return { bitmap: img, width: img.naturalWidth, height: img.naturalHeight, name: file.name, sizeBytes: file.size, objectUrl };
  } catch (e) {
    URL.revokeObjectURL(objectUrl);
    throw e;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
