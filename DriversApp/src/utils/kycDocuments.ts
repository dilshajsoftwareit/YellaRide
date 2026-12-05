import { initialDocuments } from '../mocks/defaults';
import { Document } from '../types';

/** Replace legacy insurance entries from persisted/API data with a fresh PAN document. */
export function normalizeKycDocuments(documents: Document[]): Document[] {
  const legacyIndex = documents.findIndex((document) => (document.type as string) === 'insurance');
  const hasPan = documents.some((document) => document.type === 'pan');
  const normalized = documents.filter((document) => (document.type as string) !== 'insurance');

  if (!hasPan && legacyIndex >= 0) {
    const panTemplate = initialDocuments.find((document) => document.type === 'pan');
    if (panTemplate) {
      normalized.splice(Math.min(legacyIndex, normalized.length), 0, { ...panTemplate });
    }
  }

  return normalized.map((document) =>
    document.type === 'rc' ? { ...document, otpVerified: false } : document,
  );
}
