// One slow viewport can produce many identical failures. Keep the first
// diagnostic while leaving tile loading and caching with the native client.
let nextWarning = 0;
const osmTimeout = /Failed to load tile \d+\/\d+\/\d+(?:=>\d+)? for source osm: timeout\s*$/i;

export function handleTileLog(event: { level: string; tag: string; message: string }) {
  if (event.level !== 'error' || event.tag !== 'Mbgl' || !osmTimeout.test(event.message)) {
    return false;
  }
  const now = Date.now();
  if (now >= nextWarning) {
    nextWarning = now + 30_000;
    console.warn('MapLibre: OpenStreetMap tile timed out. Some map details may be missing.', event.message);
  }
  return true;
}
