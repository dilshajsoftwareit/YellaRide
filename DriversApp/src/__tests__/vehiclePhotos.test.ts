import {
  clearVehicleImages,
  readVehicleImages,
  saveVehicleImages,
} from '../services/storage/vehiclePhotos';

jest.mock('expo-file-system/legacy', () => {
  const files = new Set<string>();
  return {
    documentDirectory: 'file:///private/',
    makeDirectoryAsync: async () => undefined,
    copyAsync: async ({ to }: { to: string }) => files.add(to),
    getInfoAsync: async (path: string) => ({ exists: files.has(path) }),
    readDirectoryAsync: async (root: string) =>
      [...files].filter((path) => path.startsWith(root)).map((path) => path.slice(root.length)),
    deleteAsync: async (root: string) => {
      for (const path of files) if (path.startsWith(root)) files.delete(path);
    },
  };
});

it('keeps vehicle images separate by driver and removes superseded photos', async () => {
  const first = '2026-01-01T00:00:00Z';
  const next = '2026-01-02T00:00:00Z';
  const photos = {
    front: 'file:///front.jpg',
    back: 'file:///back.jpg',
    extra: 'file:///extra.jpg',
  };
  await saveVehicleImages('driver1', first, photos);
  expect(Object.keys(await readVehicleImages('driver1', first))).toEqual([
    'front',
    'back',
    'extra',
  ]);
  expect(await readVehicleImages('driver2', first)).toEqual({});
  await saveVehicleImages('driver1', next, { ...photos, extra: undefined });
  expect(await readVehicleImages('driver1', first)).toEqual({});
  expect(Object.keys(await readVehicleImages('driver1', next))).toEqual(['front', 'back']);
  await clearVehicleImages('driver1');
  expect(await readVehicleImages('driver1', next)).toEqual({});
});
