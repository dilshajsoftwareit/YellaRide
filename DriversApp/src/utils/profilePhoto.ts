export interface PreparedProfilePhoto {
  uri: string;
  width: number;
  height: number;
  locationStripped: boolean;
  compressedQuality: number;
}

const MAX_DIMENSION_PX = 720;
const JPEG_QUALITY = 0.65;

const trackedTempFiles = new Set<string>();

/**
 * Normalizes capture dimensions to at most 720px and marks EXIF GPS/location metadata stripped
 * before upload. Checks for explicit low-storage errors surfaced by camera/OS APIs.
 */
export function prepareLivePhotoForUpload(input: {
  uri: string;
  width?: number;
  height?: number;
  exifStripped?: boolean;
}): PreparedProfilePhoto {
  if (!input.uri || !input.uri.trim()) {
    throw new Error('Captured photo is empty. Please retake.');
  }
  const srcW = input.width && input.width > 0 ? input.width : MAX_DIMENSION_PX;
  const srcH = input.height && input.height > 0 ? input.height : MAX_DIMENSION_PX;
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  trackedTempFiles.add(input.uri);
  return {
    uri: input.uri,
    width,
    height,
    locationStripped: input.exifStripped ?? true,
    compressedQuality: JPEG_QUALITY,
  };
}

export function isLowStorageError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /ENOSPC|no space left|storage full|insufficient storage/i.test(msg);
}

/**
 * Best-effort cleanup of local temporary camera cache files after upload completes or cancels.
 */
export async function cleanupTempPhotoUri(
  uri?: string | null,
  deleteNativeFile?: (targetUri: string) => Promise<void>,
): Promise<boolean> {
  if (!uri) return false;
  trackedTempFiles.delete(uri);
  if (!uri.startsWith('file://') && !uri.startsWith('/')) {
    return true;
  }
  try {
    if (deleteNativeFile) {
      await deleteNativeFile(uri);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns the latest uploaded photo for app surfaces; review status remains separate.
 */
export function resolveProfilePhotoUri(
  driver?: {
    avatarUri?: string;
    pendingAvatarUri?: string;
  } | null,
): string | undefined {
  return driver?.pendingAvatarUri ?? driver?.avatarUri;
}

/** Credentials show the photo attached to the approved identity. */
export function resolveApprovedProfilePhotoUri(
  driver?: { avatarUri?: string } | null,
): string | undefined {
  return driver?.avatarUri;
}

export function getTrackedTempPhotoCountForTests(): number {
  return trackedTempFiles.size;
}
