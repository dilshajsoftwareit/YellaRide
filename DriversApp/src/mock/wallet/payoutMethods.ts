import { PayoutMethod } from './types';

const now = Date.now();

export const INITIAL_PAYOUT_METHODS: PayoutMethod[] = [
  {
    id: 'pm_upi_1',
    kind: 'UPI',
    label: 'Primary UPI',
    maskedDetail: 'ramesh.driver@okaxis',
    accountHolderName: 'Ramesh Kumar',
    vpa: 'ramesh.driver@okaxis',
    status: 'ACTIVE',
    isDefault: true,
    createdAt: new Date(now - 86400000 * 45).toISOString(),
  },
  {
    id: 'pm_bank_2',
    kind: 'BANK',
    label: 'HDFC Bank Savings',
    maskedDetail: '••••4821 • HDFC0001234',
    accountHolderName: 'Ramesh Kumar',
    ifsc: 'HDFC0001234',
    bankName: 'HDFC Bank',
    branchName: 'Madhapur HITEC City',
    status: 'COOLING',
    isDefault: false,
    coolingEndsAt: new Date(now + 18 * 3600 * 1000).toISOString(),
    createdAt: new Date(now - 6 * 3600 * 1000).toISOString(),
  },
  {
    id: 'pm_upi_3',
    kind: 'UPI',
    label: 'Old YBL Handle',
    maskedDetail: 'ramesh.old@ybl',
    accountHolderName: 'Suresh Verma',
    vpa: 'ramesh.old@ybl',
    status: 'BLOCKED',
    isDefault: false,
    blockReason: 'Account holder name mismatch against KYC Aadhaar (Suresh Verma != Ramesh Kumar).',
    createdAt: new Date(now - 86400000 * 20).toISOString(),
  },
];
