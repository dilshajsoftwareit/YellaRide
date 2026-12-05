let monotonicSeq = 0;

/**
 * Generates collision-resistant IDs for mock records, transactions, and events.
 */
export function createUniqueId(prefix: string): string {
  monotonicSeq = (monotonicSeq + 1) % 1_000_000;
  const cryptoUuid =
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.floor(Math.random() * 0xffffffff)
          .toString(36)
          .padStart(6, '0');
  const timePart = Date.now().toString(36);
  const seqPart = monotonicSeq.toString(36).padStart(3, '0');
  return `${prefix}_${timePart}_${seqPart}_${cryptoUuid}`;
}
