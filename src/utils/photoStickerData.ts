/** Raster-only thumbnails. Never allow SVG, remote URLs or arbitrary data payloads. */
export function isSafePhotoStickerDataUrl(value: string): boolean {
  return value.length <= 28000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(value);
}
