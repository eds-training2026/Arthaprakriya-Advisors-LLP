import crypto from "node:crypto";

type StoredMedia = {
  bytes: Uint8Array;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
};

const mediaStore = new Map<string, StoredMedia>();

export function savePreviewMedia(
  bytes: Uint8Array,
  mimeType: "image/jpeg" | "image/png" | "image/webp",
): string {
  const id = crypto.randomUUID();
  mediaStore.set(id, { bytes, mimeType });
  return id;
}

export function getPreviewMedia(id: string): StoredMedia | undefined {
  if (!/^[a-f0-9-]+$/i.test(id)) return undefined;
  return mediaStore.get(id);
}
