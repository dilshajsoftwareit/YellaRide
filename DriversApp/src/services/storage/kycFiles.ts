import { kycConfig } from '../kyc/kycConfig';

const MAX_SIZE = 10 * 1024 * 1024;
function demoCapture(uri: string): boolean {
  return kycConfig.activeProvider === 'mock' && /^camera:\/\/mock-[a-z0-9_-]+\.jpg$/i.test(uri);
}
// App-private staging, not encrypted document storage.
export async function stageKycFile(driverId: string, uri: string, fileName?: string, mimeType?: string): Promise<string> {
  if (driverId && demoCapture(uri)) {
    if (/mock-(?:blur|dark|glare)/i.test(uri)) throw new Error('Photo is blurry or unclear. Retake a clear photo.');
    return uri;
  }
  if (!driverId || !/^(file|content):\/\//i.test(uri)) throw new Error('Select a local document first.');
  const fs = await import('expo-file-system/legacy');
  if (!fs.documentDirectory) throw new Error('Document storage unavailable.');
  const root = fs.documentDirectory + 'kyc-private-' + encodeURIComponent(driverId) + '/';
  const ext = mimeType === 'application/pdf' ? 'pdf' : mimeType === 'image/png' ? 'png' : /\.(pdf|png|jpe?g)(?:$|\?)/i.exec(fileName ?? uri)?.[1]?.toLowerCase() ?? 'jpg';
  if (!(await fs.getInfoAsync(root)).exists) await fs.makeDirectoryAsync(root, { intermediates: true });
  const target = root + Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + ext;
  try {
    try {
      await fs.copyAsync({ from: uri, to: target });
    } catch (legacyError) {
      await fs.deleteAsync(target, { idempotent: true }).catch(() => undefined);
      try {
        const { File } = await import('expo-file-system');
        const source = new File(uri);
        const destination = new File(target);
        await source.copy(destination);
      } catch (modernError) {
        const legacyMessage = legacyError instanceof Error ? legacyError.message : String(legacyError);
        const modernMessage = modernError instanceof Error ? modernError.message : String(modernError);
        throw new Error('Unable to copy selected document. Legacy: ' + legacyMessage + ' | Modern: ' + modernMessage);
      }
    }
    const info = await fs.getInfoAsync(target);
    if (!info.exists || info.isDirectory || info.size <= 0 || info.size > MAX_SIZE) {
      throw new Error('Choose a readable file of 10 MB or less.');
    }
    return target;
  } catch (error) {
    await fs.deleteAsync(target, { idempotent: true }).catch(() => undefined);
    throw error;
  }
}
export async function clearKycFiles(driverId: string) {
  const fs = await import('expo-file-system/legacy');
  if (fs.documentDirectory && driverId) await fs.deleteAsync(fs.documentDirectory + 'kyc-private-' + encodeURIComponent(driverId) + '/', { idempotent: true });
}
export function stagedUri(uri?: string, driverId?: string): string | undefined {
  if (driverId && uri && demoCapture(uri)) return uri;
  return driverId && uri?.startsWith('file://') && uri.includes('/kyc-private-' + encodeURIComponent(driverId) + '/') ? uri : undefined;
}
