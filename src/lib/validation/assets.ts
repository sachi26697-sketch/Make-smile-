export const MAX_ASSET_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ASSET_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
export type AssetMimeType = (typeof ALLOWED_ASSET_TYPES)[number];
export const ALLOWED_AUDIO_TYPES = ['audio/mpeg', 'audio/wav', 'audio/ogg'] as const;
export type AudioMimeType = (typeof ALLOWED_AUDIO_TYPES)[number];
export type ProjectAssetMimeType = AssetMimeType | AudioMimeType;

function ascii(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...bytes.subarray(start, end));
}

function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((byte, index) => bytes[index] === byte);
}

export function detectImageMime(bytes: Uint8Array): AssetMimeType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp';
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp') {
    const header = ascii(bytes, 0, Math.min(bytes.length, 32));
    if (header.includes('avif') || header.includes('avis')) return 'image/avif';
  }
  return null;
}

export function validateImageAsset(declaredType: string, declaredSize: number, bytes: Uint8Array) {
  if (!ALLOWED_ASSET_TYPES.includes(declaredType as AssetMimeType)) {
    return { ok: false as const, error: 'Unsupported file type' };
  }
  if (!Number.isSafeInteger(declaredSize) || declaredSize < 1 || declaredSize > MAX_ASSET_BYTES) {
    return { ok: false as const, error: 'File exceeds the 10 MB limit' };
  }
  if (declaredSize !== bytes.byteLength) return { ok: false as const, error: 'File size does not match its contents' };
  const mediaType = detectImageMime(bytes);
  if (!mediaType || mediaType !== declaredType) {
    return { ok: false as const, error: 'File contents do not match an allowed image type' };
  }
  return { ok: true as const, mediaType };
}

export function detectAudioMime(bytes: Uint8Array): AudioMimeType | null {
  if (ascii(bytes, 0, 3) === 'ID3') return 'audio/mpeg';
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0) return 'audio/mpeg';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(bytes, 0, 4) === 'OggS') return 'audio/ogg';
  return null;
}

export function validateAudioAsset(declaredType: string, declaredSize: number, bytes: Uint8Array) {
  if (!ALLOWED_AUDIO_TYPES.includes(declaredType as AudioMimeType)) {
    return { ok: false as const, error: 'Unsupported audio type' };
  }
  if (!Number.isSafeInteger(declaredSize) || declaredSize < 1 || declaredSize > MAX_ASSET_BYTES) {
    return { ok: false as const, error: 'Audio exceeds the 10 MB limit' };
  }
  if (declaredSize !== bytes.byteLength) return { ok: false as const, error: 'File size does not match its contents' };
  const mediaType = detectAudioMime(bytes);
  if (!mediaType || mediaType !== declaredType) {
    return { ok: false as const, error: 'Audio contents do not match an allowed audio type' };
  }
  return { ok: true as const, mediaType };
}

export function assetExtension(mediaType: ProjectAssetMimeType) {
  return {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/ogg': 'ogg',
  }[mediaType];
}
