import { DisputeTicket, TaxDocument, WalletNotificationItem } from './types';

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86400 * 1000).toISOString();

export const INITIAL_DISPUTES: DisputeTicket[] = [
  {
    id: 'DSP-4012',
    reason: 'Failed withdrawal debited',
    note: 'Withdrawal WD-9004 of ₹1,200.00 failed at bank but took time to reflect reversal.',
    relatedReference: 'WD-9004',
    status: 'RESOLVED',
    createdAt: daysAgo(6),
    updatedAt: daysAgo(5),
    resolutionNote: 'Bank confirmed NEFT timeout; ₹1,200.00 reversed to Withdrawable bucket (REV-9004).',
    timeline: [
      { label: 'OPEN', timestamp: daysAgo(6), detail: 'Ticket raised by driver' },
      { label: 'UNDER REVIEW', timestamp: daysAgo(6), detail: 'Assigned to Payout Ops' },
      { label: 'RESOLVED', timestamp: daysAgo(5), detail: 'Reversal credited to wallet' },
    ],
  },
  {
    id: 'DSP-4018',
    reason: 'Wrong deduction',
    note: 'Check GST calculation on airport trip RD-1024.',
    relatedReference: 'RD-1024',
    status: 'UNDER_REVIEW',
    createdAt: daysAgo(2),
    updatedAt: daysAgo(1),
    timeline: [
      { label: 'OPEN', timestamp: daysAgo(2), detail: 'Ticket raised from Entry Detail' },
      { label: 'UNDER REVIEW', timestamp: daysAgo(1), detail: 'Finance team verifying rate snapshot' },
    ],
  },
  {
    id: 'DSP-4021',
    reason: 'Missing credit',
    note: 'Peak hour streak bonus ₹150.00 not showing yet.',
    status: 'OPEN',
    createdAt: hoursAgo(8),
    updatedAt: hoursAgo(8),
    timeline: [{ label: 'OPEN', timestamp: hoursAgo(8), detail: 'Waiting for finance review' }],
  },
];

export const INITIAL_TAX_DOCS: TaxDocument[] = [
  {
    id: 'tax_tds_nov',
    kind: 'TDS_CERTIFICATE',
    title: 'Form 16A / TDS Summary — Nov 2026',
    periodLabel: 'Nov 2026',
    amountPaise: 1420,
    documentRef: 'TDS-2026-11-DRV101',
    issuedAt: daysAgo(1),
    summaryLines: [
      'Deductor: YellaRide Mobility Pvt Ltd (TAN: HYDY09182A)',
      'Section: 194-O E-Commerce Operator TDS @ 0.10%',
      'Gross Taxable Trips Value: ₹14,200.00',
      'Total TDS Deposited: ₹14.20',
    ],
  },
  {
    id: 'tax_inv_nov',
    kind: 'COMMISSION_INVOICE',
    title: 'Platform Commission Tax Invoice — Nov 2026',
    periodLabel: 'Nov 2026',
    amountPaise: 335120,
    documentRef: 'INV-YR-2026-11-4821',
    issuedAt: daysAgo(1),
    summaryLines: [
      'SAC 996411 Platform Facilitation Fee (20%): ₹2,840.00',
      'CGST (9%): ₹255.60 | SGST (9%): ₹255.60',
      'Total Invoice Value (incl. 18% GST): ₹3,351.20',
    ],
  },
  {
    id: 'tax_tds_oct',
    kind: 'TDS_CERTIFICATE',
    title: 'Form 16A / TDS Summary — Oct 2026',
    periodLabel: 'Oct 2026',
    amountPaise: 2150,
    documentRef: 'TDS-2026-10-DRV101',
    issuedAt: daysAgo(30),
    summaryLines: [
      'Deductor: YellaRide Mobility Pvt Ltd',
      'Gross Taxable Trips Value: ₹21,500.00',
      'Total TDS Deposited: ₹21.50',
    ],
  },
];

export const INITIAL_WALLET_NOTIFICATIONS: WalletNotificationItem[] = [
  {
    id: 'wn_1',
    title: 'Ride settled • Madhurawada -> Airport',
    body: 'Net ₹583.00 credited (₹780.00 fare minus commission, GST & TDS).',
    category: 'RIDE_SETTLED',
    read: false,
    createdAt: hoursAgo(1),
  },
  {
    id: 'wn_2',
    title: 'Hold released • ₹382.00',
    body: '24h ride hold moved from On hold to Withdrawable balance.',
    category: 'HOLD_RELEASED',
    read: false,
    createdAt: hoursAgo(3),
  },
  {
    id: 'wn_3',
    title: 'Dues notice • ₹85.00 pending',
    body: 'Cash trip commission created ₹85.00 dues. Pay dues or settle from next online ride.',
    category: 'DUES_WARNING',
    read: false,
    createdAt: hoursAgo(5),
  },
  {
    id: 'wn_4',
    title: 'HDFC Bank account in 24h cooling',
    body: 'New bank account ••••4821 verified. Withdrawals unlock after cooling ends.',
    category: 'PAYOUT_METHOD',
    read: true,
    createdAt: hoursAgo(6),
  },
  {
    id: 'wn_5',
    title: 'Withdrawal WD-9001 completed',
    body: '₹1,500.00 transferred to ramesh.driver@okaxis (UTR 633219401122).',
    category: 'WITHDRAWAL_RESULT',
    read: true,
    createdAt: daysAgo(1),
  },
  {
    id: 'wn_6',
    title: 'Dispute DSP-4012 resolved',
    body: '₹1,200.00 failed withdrawal reversed back to your Withdrawable balance.',
    category: 'DISPUTE_UPDATE',
    read: true,
    createdAt: daysAgo(5),
  },
  {
    id: 'wn_7',
    title: 'October statement ready',
    body: 'Your monthly ledger summary & TDS certificate are ready to download.',
    category: 'STATEMENT_READY',
    read: true,
    createdAt: daysAgo(10),
  },
];
