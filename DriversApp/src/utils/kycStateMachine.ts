import {
  KycAttemptRecord,
  KycDocumentRecord,
  KycDocumentStatus,
  KycDocumentType,
  KycOverallStatus,
  KycProfile,
  KycVehicleDetails,
  RcOcrData,
  RcTallyOutcome,
  RcTallyResult,
  RcTallyRow,
  VahanRecord,
  VehicleType,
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
        return 'Complete DigiLocker verification (PAN, Aadhaar & DL) first.';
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
  rcTally?: RcTallyResult;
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

  if (input.rcTally && input.rcTally.outcome !== 'ALL_MATCH') {
    riskFlags.push(`RC tally outcome: ${input.rcTally.outcome}`);
  }

  if (input.vehicle?.rc_status && input.vehicle.rc_status !== 'ACTIVE') {
    riskFlags.push(`RC status is ${input.vehicle.rc_status}`);
  }

  if (input.profile.vehicle_change_pending) {
    riskFlags.push('Vehicle change re-verification');
  }

  const allStrictlyVerified = KYC_STAGE_ORDER.every((type) => {
    const doc = input.documents.find((item) => item.type === type);
    const passed = doc?.status === 'VERIFIED' || (doc?.status === 'RE_SUBMITTED' && Boolean(doc.verified_at));
    return passed && (doc?.attempt_count ?? 0) < MAX_KYC_ATTEMPTS;
  });

  if (allStrictlyVerified && riskFlags.length === 0) {
    return {
      overallStatus: 'AUTO_APPROVED',
      riskFlags: [],
    };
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

export function checkDlAllowsVehicleType(
  allowedClasses: string[],
  vehicleType: VehicleType,
): { allowed: boolean; requiredClasses: string[]; message?: string } {
  const normalized = allowedClasses.map((c) => c.trim().toUpperCase());
  const requiredByType: Record<VehicleType, string[]> = {
    bike: ['MCWG', 'MCWOG', '2W'],
    auto: ['3W', 'AUTO', 'LMV', 'LMV-TR', 'TRANS'],
    cab: ['LMV', 'LMV-TR', 'TRANS', 'CAB'],
  };
  const required = requiredByType[vehicleType];
  const allowed = normalized.some((cls) => required.includes(cls));
  if (allowed) {
    return { allowed: true, requiredClasses: required };
  }
  return {
    allowed: false,
    requiredClasses: required,
    message: `Your Driving Licence classes (${normalized.join(', ') || 'None'}) do not permit driving a ${vehicleType.toUpperCase()}. Required: ${required.join(' / ')}.`,
  };
}

export function vehicleTypeMatchesRcClass(vehicleType: VehicleType, rcClass: string): boolean {
  const upper = rcClass.trim().toUpperCase();
  if (vehicleType === 'bike') return /2W|MCW|SCOOTER|MOTOR CYCLE|MOTORCYCLE|BIKE/.test(upper);
  if (vehicleType === 'auto') return /3W|AUTO|RICKSHAW/.test(upper);
  return /LMV|CAB|CAR|MOTOR CAB|SEDAN|TAXI|4W/.test(upper);
}

export function daysUntilExpiry(isoDate: string, now = new Date()): number {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return -1;
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function normVal(value: string | number | undefined): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

export function computeRcTally(
  entered: KycVehicleDetails,
  rcOcr: RcOcrData,
  vahan: VahanRecord,
): RcTallyResult {
  const hardFailReasons: string[] = [];
  const minorMismatchFields: string[] = [];

  // Hard checks on VAHAN / RC compliance status
  if (vahan.rc_status !== 'ACTIVE' || rcOcr.rc_status !== 'ACTIVE') {
    const badStatus = vahan.rc_status !== 'ACTIVE' ? vahan.rc_status : rcOcr.rc_status;
    hardFailReasons.push(`RC status is ${badStatus} in official VAHAN records.`);
  }

  const regMatch =
    normVal(entered.reg_no) === normVal(rcOcr.reg_no) &&
    normVal(rcOcr.reg_no) === normVal(vahan.reg_no);
  if (!regMatch) {
    hardFailReasons.push('Registration number does not match RC and VAHAN records.');
  }

  const rcClassMatchesType = vehicleTypeMatchesRcClass(entered.type, vahan.vehicle_class);
  const ocrClassMatchesType = vehicleTypeMatchesRcClass(entered.type, rcOcr.vehicle_class);
  if (!rcClassMatchesType || !ocrClassMatchesType) {
    hardFailReasons.push(
      `Vehicle type (${entered.type.toUpperCase()}) does not match RC/VAHAN class (${vahan.vehicle_class}).`,
    );
  }

  const fitnessDays = daysUntilExpiry(vahan.fitness_exp);
  const insuranceDays = daysUntilExpiry(vahan.insurance_exp);
  const pucDays = daysUntilExpiry(vahan.puc_exp);
  const permitDays = daysUntilExpiry(vahan.permit_exp);

  if (fitnessDays <= 0) hardFailReasons.push('Vehicle Fitness Certificate has expired.');
  if (insuranceDays <= 0) hardFailReasons.push('Vehicle Insurance has expired.');

  const makeMatch =
    normVal(entered.make) === normVal(rcOcr.make) &&
    normVal(rcOcr.make) === normVal(vahan.make);
  if (!makeMatch) minorMismatchFields.push('Make');

  const modelMatch =
    normVal(entered.model) === normVal(rcOcr.model) &&
    normVal(rcOcr.model) === normVal(vahan.model);
  if (!modelMatch) minorMismatchFields.push('Model');

  const fuelMatch =
    normVal(entered.fuel) === normVal(rcOcr.fuel) &&
    normVal(rcOcr.fuel) === normVal(vahan.fuel);
  if (!fuelMatch) minorMismatchFields.push('Fuel');

  const yearMatch = entered.year === rcOcr.year && rcOcr.year === vahan.year;
  if (!yearMatch) minorMismatchFields.push('Year');

  const chassisEngineMatch =
    normVal(rcOcr.chassis_partial) === normVal(vahan.chassis_partial) &&
    normVal(rcOcr.engine_partial) === normVal(vahan.engine_partial);
  if (!chassisEngineMatch) {
    hardFailReasons.push('Chassis/Engine number on RC does not match VAHAN (possible fake/tampered RC).');
  }

  if (pucDays <= 0) minorMismatchFields.push('PUC Validity');
  if (permitDays <= 0 && entered.type !== 'bike') minorMismatchFields.push('Permit Validity');

  const rows: RcTallyRow[] = [
    {
      key: 'reg_no',
      label: 'Reg. number',
      entered: entered.reg_no,
      rc: rcOcr.reg_no,
      vahan: vahan.reg_no,
      status: regMatch ? 'MATCH' : 'HARD_FAIL',
    },
    {
      key: 'make',
      label: 'Make',
      entered: entered.make,
      rc: rcOcr.make,
      vahan: vahan.make,
      status: makeMatch ? 'MATCH' : 'MINOR_MISMATCH',
    },
    {
      key: 'model',
      label: 'Model',
      entered: entered.model,
      rc: rcOcr.model,
      vahan: vahan.model,
      status: modelMatch ? 'MATCH' : 'MINOR_MISMATCH',
    },
    {
      key: 'fuel',
      label: 'Fuel',
      entered: entered.fuel,
      rc: rcOcr.fuel,
      vahan: vahan.fuel,
      status: fuelMatch ? 'MATCH' : 'MINOR_MISMATCH',
    },
    {
      key: 'year',
      label: 'Mfg. year',
      entered: String(entered.year),
      rc: String(rcOcr.year),
      vahan: String(vahan.year),
      status: yearMatch ? 'MATCH' : 'MINOR_MISMATCH',
    },
    {
      key: 'chassis_engine',
      label: 'Chassis / Engine',
      entered: '—',
      rc: `${rcOcr.chassis_partial} / ${rcOcr.engine_partial}`,
      vahan: `${vahan.chassis_partial} / ${vahan.engine_partial}`,
      status: chassisEngineMatch ? 'MATCH' : 'HARD_FAIL',
    },
    {
      key: 'class',
      label: 'Vehicle class',
      entered: entered.type.toUpperCase(),
      rc: rcOcr.vehicle_class,
      vahan: vahan.vehicle_class,
      status: rcClassMatchesType && ocrClassMatchesType ? 'MATCH' : 'HARD_FAIL',
    },
    {
      key: 'rc_status',
      label: 'RC status',
      entered: entered.ownership,
      rc: rcOcr.rc_status,
      vahan: vahan.rc_status,
      status: vahan.rc_status === 'ACTIVE' && rcOcr.rc_status === 'ACTIVE' ? 'MATCH' : 'HARD_FAIL',
      note: 'Borrowed vehicles allowed; owner name is not checked.',
    },
    {
      key: 'fitness',
      label: 'Fitness valid',
      entered: '—',
      rc: rcOcr.fitness_exp,
      vahan: vahan.fitness_exp,
      status: fitnessDays > 0 ? 'MATCH' : 'HARD_FAIL',
    },
    {
      key: 'insurance',
      label: 'Insurance valid',
      entered: '—',
      rc: rcOcr.insurance_exp,
      vahan: vahan.insurance_exp,
      status: insuranceDays > 0 ? 'MATCH' : 'HARD_FAIL',
    },
    {
      key: 'puc',
      label: 'PUC valid',
      entered: '—',
      rc: rcOcr.puc_exp,
      vahan: vahan.puc_exp,
      status: pucDays > 0 ? 'MATCH' : 'MINOR_MISMATCH',
    },
    {
      key: 'permit',
      label: 'Permit valid',
      entered: '—',
      rc: rcOcr.permit_exp,
      vahan: vahan.permit_exp,
      status: permitDays > 0 || entered.type === 'bike' ? 'MATCH' : 'MINOR_MISMATCH',
    },
  ];

  let outcome: RcTallyOutcome = 'ALL_MATCH';
  let summaryReason: string | undefined;

  if (hardFailReasons.length > 0) {
    outcome = 'HARD_FAIL';
    summaryReason = hardFailReasons[0];
  } else if (minorMismatchFields.length > 0) {
    outcome = 'MINOR_MISMATCH';
    summaryReason = `Minor mismatch in: ${minorMismatchFields.join(', ')}. Edit vehicle details or re-upload RC.`;
  }

  return {
    outcome,
    rows,
    minor_mismatch_fields: minorMismatchFields,
    hard_fail_reasons: hardFailReasons,
    summary_reason: summaryReason,
    evaluated_at: new Date().toISOString(),
  };
}
