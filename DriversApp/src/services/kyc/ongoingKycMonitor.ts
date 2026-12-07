import { KycDocumentRecord, KycDocumentType, KycVehicleDetails } from '../../types';
import { daysUntilExpiry } from '../../utils/kycStateMachine';

export type ExpiryFieldKey = 'DL' | 'FITNESS' | 'INSURANCE' | 'PERMIT' | 'PUC';

export interface ExpiryReminderItem {
  key: ExpiryFieldKey;
  docType: KycDocumentType;
  label: string;
  expiryDate: string;
  daysLeft: number;
  threshold: 30 | 15 | 7 | 0;
  expired: boolean;
}

export interface OngoingKycEvaluation {
  blocked: boolean;
  blockReason?: string;
  blockDocType?: KycDocumentType;
  expiredItems: ExpiryReminderItem[];
  reminders: ExpiryReminderItem[];
}

function classifyThreshold(daysLeft: number): 30 | 15 | 7 | 0 | null {
  if (daysLeft <= 0) return 0;
  if (daysLeft <= 7) return 7;
  if (daysLeft <= 15) return 15;
  if (daysLeft <= 30) return 30;
  return null;
}

export function evaluateOngoingKycCompliance(input: {
  documents: KycDocumentRecord[];
  vehicle?: KycVehicleDetails;
  vehicleChangePending?: boolean;
  now?: Date;
}): OngoingKycEvaluation {
  const now = input.now ?? new Date();
  const expiredItems: ExpiryReminderItem[] = [];
  const reminders: ExpiryReminderItem[] = [];

  if (input.vehicleChangePending) {
    return {
      blocked: true,
      blockReason: 'Vehicle changed — complete Stage B vehicle & RC verification before going online.',
      blockDocType: 'VEHICLE',
      expiredItems,
      reminders,
    };
  }

  if (input.vehicle?.rc_status && input.vehicle.rc_status !== 'ACTIVE') {
    return {
      blocked: true,
      blockReason: `VAHAN re-sync flagged RC status as ${input.vehicle.rc_status}. Ride acceptance is blocked.`,
      blockDocType: 'RC',
      expiredItems,
      reminders,
    };
  }

  const dlDoc = input.documents.find((d) => d.type === 'DL');
  const checks: {
    key: ExpiryFieldKey;
    docType: KycDocumentType;
    label: string;
    expiryDate?: string;
    required: boolean;
  }[] = [
    {
      key: 'DL',
      docType: 'DL',
      label: 'Driving Licence',
      expiryDate: dlDoc?.expiry_date,
      required: true,
    },
    {
      key: 'FITNESS',
      docType: 'RC',
      label: 'Vehicle Fitness Certificate',
      expiryDate: input.vehicle?.fitness_exp,
      required: true,
    },
    {
      key: 'INSURANCE',
      docType: 'RC',
      label: 'Vehicle Insurance',
      expiryDate: input.vehicle?.insurance_exp,
      required: true,
    },
    {
      key: 'PERMIT',
      docType: 'RC',
      label: 'Commercial Permit',
      expiryDate: input.vehicle?.permit_exp,
      required: input.vehicle?.type !== 'bike',
    },
    {
      key: 'PUC',
      docType: 'RC',
      label: 'Pollution Under Control (PUC)',
      expiryDate: input.vehicle?.puc_exp,
      required: true,
    },
  ];

  for (const item of checks) {
    if (!item.expiryDate) continue;
    const daysLeft = daysUntilExpiry(item.expiryDate, now);
    const threshold = classifyThreshold(daysLeft);
    if (threshold === null) continue;
    const entry: ExpiryReminderItem = {
      key: item.key,
      docType: item.docType,
      label: item.label,
      expiryDate: item.expiryDate,
      daysLeft,
      threshold,
      expired: daysLeft <= 0,
    };
    if (daysLeft <= 0 && item.required) {
      expiredItems.push(entry);
    } else if (daysLeft > 0) {
      reminders.push(entry);
    }
  }

  const expiredDoc = input.documents.find((d) => d.status === 'EXPIRED' || d.status === 'FAILED');
  if (expiredItems.length > 0) {
    const first = expiredItems[0];
    return {
      blocked: true,
      blockReason: `${first.label} expired on ${first.expiryDate}. Renew document to go online.`,
      blockDocType: first.docType,
      expiredItems,
      reminders,
    };
  }

  if (expiredDoc) {
    return {
      blocked: true,
      blockReason:
        expiredDoc.reject_reason ||
        `${expiredDoc.type} requires renewal before accepting rides.`,
      blockDocType: expiredDoc.type,
      expiredItems,
      reminders,
    };
  }

  return {
    blocked: false,
    expiredItems,
    reminders,
  };
}
