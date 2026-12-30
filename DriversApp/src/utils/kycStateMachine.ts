import {
  KycAttemptRecord,
  KycDocumentRecord,
  KycDocumentStatus,
  KycDocumentType,
  KycOverallStatus,
  KycProfile,
  KycVehicleDetails,
} from '../types';

export const MAX_KYC_ATTEMPTS = 3;

export const KYC_STAGE_ORDER: KycDocumentType[] = [
  'AADHAAR',
  'PAN',
  'DL',
  'VEHICLE',
  'RC',
  'PHOTOS',
];

export const KYC_DOC_META: Record<
  KycDocumentType,
  { title: string; stage: 'A' | 'B'; stepNumber: number; shortLabel: string }
> = {
  AADHAAR: { title: 'Aadhaar Identity', stage: 'A', stepNumber: 1, shortLabel: 'Aadhaar' },
  PAN: { title: 'PAN Card', stage: 'A', stepNumber: 2, shortLabel: 'PAN' },
  DL: { title: 'Driving Licence', stage: 'A', stepNumber: 3, shortLabel: 'Licence' },
  VEHICLE: { title: 'Vehicle Details', stage: 'B', stepNumber: 4, shortLabel: 'Vehicle' },
  RC: { title: 'Registration Certificate (RC)', stage: 'B', stepNumber: 5, shortLabel: 'RC' },
  FITNESS: { title: 'Fitness Certificate', stage: 'B', stepNumber: 4, shortLabel: 'Fitness' },
  INSURANCE: { title: 'Insurance Certificate', stage: 'B', stepNumber: 4, shortLabel: 'Insurance' },
  PUC: { title: 'Pollution Under Control', stage: 'B', stepNumber: 4, shortLabel: 'PUC' },
  PERMIT: { title: 'Vehicle Permit', stage: 'B', stepNumber: 4, shortLabel: 'Permit' },
  PHOTOS: { title: 'Live Vehicle Photos', stage: 'B', stepNumber: 6, shortLabel: 'Photos' },
};

export type KycDocEvent =
  | 'START'
  | 'VERIFY_SUCCESS'
  | 'VERIFY_FAIL'
  | 'RESUBMIT'
  | 'EXPIRE'
  | 'ADMIN_APPROVE'
  | 'ADMIN_REJECT'
  | 'ADMIN_REQUEST_INFO';

export function isDocCompletedForProgression(status: KycDocumentStatus): boolean {
  return status === 'VERIFIED' || status === 'NEEDS_REVIEW' || status === 'RE_SUBMITTED';
}

export function transitionDocumentStatus(
  current: KycDocumentStatus,
  event: KycDocEvent,
  nextAttemptCount: number,
): KycDocumentStatus {
  switch (event) {
    case 'START':
      return current === 'NOT_STARTED' ? 'IN_PROGRESS' : current;
    case 'VERIFY_SUCCESS':
      return 'VERIFIED';
    case 'VERIFY_FAIL':
      return nextAttemptCount >= MAX_KYC_ATTEMPTS ? 'NEEDS_REVIEW' : 'FAILED';
    case 'RESUBMIT':
      return 'RE_SUBMITTED';
    case 'EXPIRE':
      return 'EXPIRED';
    case 'ADMIN_APPROVE':
      return 'VERIFIED';
    case 'ADMIN_REJECT':
      return 'FAILED';
    case 'ADMIN_REQUEST_INFO':
      return 'NEEDS_REVIEW';
    default:
      return current;
  }
}

export function getLockedDocReason(
  docType: KycDocumentType,
  documents: KycDocumentRecord[],
): string | null {
  const byType = new Map(documents.map((doc) => [doc.type, doc]));
  switch (docType) {
    case 'AADHAAR':
    case 'PAN':
    case 'DL':
      return null;
    case 'VEHICLE': {
      const identityReady = (['AADHAAR', 'PAN', 'DL'] as KycDocumentType[]).every((idType) => {
        const doc = byType.get(idType);
        return Boolean(doc && isDocCompletedForProgression(doc.status));
      });
      if (!identityReady) {
        return 'Upload identity documents for manual review first.';
      }
      return null;
    }
    case 'RC': {
      const vehicle = byType.get('VEHICLE');
      if (!vehicle || !isDocCompletedForProgression(vehicle.status)) {
        return 'RC verification is locked until Vehicle Details are saved.';
      }
      return null;
    }
    case 'PHOTOS': {
      const rc = byType.get('RC');
      if (!rc || !isDocCompletedForProgression(rc.status)) {
        return 'Live Vehicle Photos are locked until RC Tally is completed.';
      }
      return null;
    }
    default:
      return null;
  }
}

export function canSubmitKycProfile(documents: KycDocumentRecord[]): boolean {
  if (documents.length < KYC_STAGE_ORDER.length) return false;
  return KYC_STAGE_ORDER.every((type) => {
    const doc = documents.find((item) => item.type === type);
    return Boolean(doc && isDocCompletedForProgression(doc.status));
  });
}

export function evaluateDecisionEngine(input: {
  profile: KycProfile;
  documents: KycDocumentRecord[];
  vehicle?: KycVehicleDetails;
  attempts: KycAttemptRecord[];
}): {
  overallStatus: Extract<KycOverallStatus, 'AUTO_APPROVED' | 'UNDER_REVIEW'>;
  riskFlags: string[];
  reasonSummary?: string;
} {
  const riskFlags: string[] = [];

  for (const doc of input.documents) {
    if (doc.status === 'FAILED' || doc.status === 'EXPIRED') {
      riskFlags.push(`${KYC_DOC_META[doc.type].shortLabel} is ${doc.status}`);
    }
    if (doc.status === 'NEEDS_REVIEW') {
      riskFlags.push(`${KYC_DOC_META[doc.type].shortLabel} flagged for manual review`);
    }
    if (doc.status === 'RE_SUBMITTED' && !doc.verified_at) {
      riskFlags.push(`${KYC_DOC_META[doc.type].shortLabel} pending re-verification`);
    }
    if (doc.attempt_count >= MAX_KYC_ATTEMPTS) {
      riskFlags.push(`${KYC_DOC_META[doc.type].shortLabel} reached ${doc.attempt_count} attempts`);
    }
    if (doc.expiry_date) {
      const days = daysUntilExpiry(doc.expiry_date);
      if (days <= 0) {
        riskFlags.push(`${KYC_DOC_META[doc.type].shortLabel} expired`);
      }
    }
  }

  if (input.vehicle?.rc_status && input.vehicle.rc_status !== 'ACTIVE') {
    riskFlags.push(`RC status is ${input.vehicle.rc_status}`);
  }

  if (input.profile.vehicle_change_pending) {
    riskFlags.push('Vehicle change re-verification');
  }

  return {
    overallStatus: 'UNDER_REVIEW',
    riskFlags,
    reasonSummary:
      riskFlags.length > 0
        ? riskFlags.join('; ')
        : 'Application routed to compliance review queue.',
  };
}

function normalizeNameTokens(name: string): string[] {
  return name
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function tokenSimilarOrInitial(t1: string, t2: string): boolean {
  if (t1 === t2) return true;
  if ((t1.length === 1 && t2.startsWith(t1)) || (t2.length === 1 && t1.startsWith(t2))) {
    return true;
  }
  const maxLen = Math.max(t1.length, t2.length);
  if (maxLen <= 2) return t1 === t2;
  const dist = levenshtein(t1, t2);
  return dist <= (maxLen >= 6 ? 2 : 1);
}

/** Fuzzy name matcher supporting word order changes, initials (e.g. R Kumar vs Ramesh Kumar), and minor typos. */
export function fuzzyNameMatch(
  nameA: string,
  nameB: string,
): { matched: boolean; score: number; reason?: string } {
  const tokensA = normalizeNameTokens(nameA);
  const tokensB = normalizeNameTokens(nameB);
  if (tokensA.length === 0 || tokensB.length === 0) {
    return { matched: false, score: 0, reason: 'Missing name to compare.' };
  }

  const joinedA = tokensA.join(' ');
  const joinedB = tokensB.join(' ');
  if (joinedA === joinedB) {
    return { matched: true, score: 100 };
  }

  const sortedA = [...tokensA].sort().join(' ');
  const sortedB = [...tokensB].sort().join(' ');
  if (sortedA === sortedB) {
    return { matched: true, score: 96 };
  }

  const shorter = tokensA.length <= tokensB.length ? tokensA : tokensB;
  const longer = tokensA.length <= tokensB.length ? tokensB : tokensA;

  const used = new Set<number>();
  let matchedCount = 0;
  let exactCount = 0;

  for (const sTok of shorter) {
    const idx = longer.findIndex((lTok, i) => !used.has(i) && tokenSimilarOrInitial(sTok, lTok));
    if (idx >= 0) {
      used.add(idx);
      matchedCount += 1;
      if (sTok === longer[idx]) exactCount += 1;
    }
  }

  if (matchedCount === shorter.length && longer.length - matchedCount <= 1) {
    const baseScore = exactCount === longer.length ? 96 : 82 + Math.round((exactCount / longer.length) * 14);
    return { matched: true, score: Math.min(99, baseScore) };
  }

  const fullDist = levenshtein(joinedA.replace(/\s+/g, ''), joinedB.replace(/\s+/g, ''));
  const maxChars = Math.max(joinedA.replace(/\s+/g, '').length, joinedB.replace(/\s+/g, '').length);
  const charScore = Math.max(0, Math.round((1 - fullDist / Math.max(1, maxChars)) * 100));

  if (charScore >= 78) {
    return { matched: true, score: charScore };
  }

  return {
    matched: false,
    score: charScore,
    reason: `Name mismatch ("${nameA.trim()}" vs "${nameB.trim()}").`,
  };
}

export function daysUntilExpiry(isoDate: string, now = new Date()): number {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return -1;
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
