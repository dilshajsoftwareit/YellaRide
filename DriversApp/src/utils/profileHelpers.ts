import { PaymentOrder, WithdrawalRecord } from '../mock/wallet/types';
import { Driver, KycDocumentRecord } from '../types';
import { normalizeIndianMobile } from './otpAuth';
import {
  isValidEmail,
  isValidIndianMobile,
  maskAadhaarNumber,
  maskDlNumber,
  maskPanNumber,
} from './validators';

export interface ProfileFormErrors {
  name?: string;
  email?: string;
  emergencyContactPhone?: string;
}

export interface VerifiedIdentityField {
  key: 'legalName' | 'dob' | 'pan' | 'aadhaar' | 'licence';
  value: string;
  locked: boolean;
}

export function checkPhoneChangeEligibility(input: {
  withdrawals: WithdrawalRecord[];
  paymentOrders: PaymentOrder[];
}): { allowed: boolean; reason?: string } {
  const hasPendingWithdrawal = input.withdrawals.some(
    (w) => w.status === 'PENDING' || w.status === 'PROCESSING',
  );
  if (hasPendingWithdrawal) {
    return {
      allowed: false,
      reason:
        'A withdrawal is currently processing. Wait until it completes before changing your mobile number.',
    };
  }
  const hasPendingPayment = input.paymentOrders.some(
    (o) => o.state === 'CREATED' || o.state === 'PENDING',
  );
  if (hasPendingPayment) {
    return {
      allowed: false,
      reason:
        'A wallet payment is pending confirmation. Complete or resolve it before changing your mobile number.',
    };
  }
  return { allowed: true };
}

export function validateProfileForm(input: {
  name: string;
  email: string;
  emergencyContactPhone: string;
}): ProfileFormErrors {
  const errors: ProfileFormErrors = {};
  if (input.name.trim().length < 2) {
    errors.name = 'Enter at least 2 characters for display name.';
  }
  if (input.email.trim() && !isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.emergencyContactPhone.trim()) {
    const clean = normalizeIndianMobile(input.emergencyContactPhone);
    if (!isValidIndianMobile(clean)) {
      errors.emergencyContactPhone = 'Enter a valid 10-digit Indian mobile number.';
    }
  }
  return errors;
}

export function getVerifiedIdentityFields(input: {
  driver: Driver | null;
  kycDocuments: KycDocumentRecord[];
  legalName?: string;
  dob?: string;
}): VerifiedIdentityField[] {
  const locked = input.driver?.kycStatus === 'APPROVED';
  const panDoc = input.kycDocuments.find((d) => d.type === 'PAN');
  const aadhaarDoc = input.kycDocuments.find((d) => d.type === 'AADHAAR');
  const dlDoc = input.kycDocuments.find((d) => d.type === 'DL');

  return [
    {
      key: 'legalName',
      value: input.legalName || input.driver?.name || '—',
      locked,
    },
    {
      key: 'dob',
      value: input.dob || '—',
      locked,
    },
    {
      key: 'pan',
      value: panDoc?.masked_number ? maskPanNumber(panDoc.masked_number) : '—',
      locked,
    },
    {
      key: 'aadhaar',
      value: aadhaarDoc?.masked_number ? maskAadhaarNumber(aadhaarDoc.masked_number) : '—',
      locked,
    },
    {
      key: 'licence',
      value: dlDoc?.masked_number ? maskDlNumber(dlDoc.masked_number) : '—',
      locked,
    },
  ];
}
