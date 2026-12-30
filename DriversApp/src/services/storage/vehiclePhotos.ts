export type VehicleImages = { front?: string; back?: string; extra?: string };
export const angles = ['front', 'back', 'extra'] as const;

function folderName(driverId: string) {
  return 'vehicle-' + Array.from(driverId, (c) => c.codePointAt(0)!.toString(16)).join('-') + '/';
}

export async function clearVehicleImages(driverId: string) {
  const fs: typeof import('expo-file-system/legacy') = require('expo-file-system/legacy');
  if (fs.documentDirectory)
    await fs.deleteAsync(fs.documentDirectory + folderName(driverId), { idempotent: true });
}

// Only keep vehicle images. Never copy identity documents or persist picker URIs.
export async function saveVehicleImages(driverId: string, stamp: string, images: VehicleImages) {
  const fs: typeof import('expo-file-system/legacy') = require('expo-file-system/legacy');
  if (!fs.documentDirectory || !driverId) return;
  const root = fs.documentDirectory + folderName(driverId);
  const prefix = Date.parse(stamp) + '-';
  await fs.makeDirectoryAsync(root, { intermediates: true });
  for (const angle of angles) {
    const uri = images[angle];
    if (!uri || !uri.startsWith('file://') || /\.pdf($|\?)/i.test(uri)) continue;
    await fs.copyAsync({ from: uri, to: root + prefix + angle }).catch(() => undefined);
  }
  for (const name of await fs.readDirectoryAsync(root)) {
    if (!name.startsWith(prefix) && Number(name.split('-')[0]) < Date.parse(stamp))
      await fs.deleteAsync(root + name, { idempotent: true });
  }
}

export async function readVehicleImages(driverId: string, stamp: string) {
  const fs: typeof import('expo-file-system/legacy') = require('expo-file-system/legacy');
  const result: VehicleImages = {};
  if (!fs.documentDirectory || !driverId) return result;
  const root = fs.documentDirectory + folderName(driverId) + Date.parse(stamp) + '-';
  for (const angle of angles) {
    if ((await fs.getInfoAsync(root + angle)).exists) result[angle] = root + angle;
  }
  return result;
}
