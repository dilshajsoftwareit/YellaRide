import { COMMISSION_POLICY, SECURITY_POLICY, SUPPORT_CONTACTS, WALLET_POLICY } from '../config/policy';
import { formatPaise } from '../utils/format';

export type FaqCategoryId =
  | 'earnings_wallet'
  | 'withdrawals_dues'
  | 'rides_cancellations'
  | 'safety_sos'
  | 'documents_kyc'
  | 'account_profile'
  | 'app_problems';

export interface FaqCategoryMeta {
  id: FaqCategoryId;
  labelKey: string;
}

export interface FaqItemDefinition {
  id: string;
  category: FaqCategoryId;
  questionKey: string;
  answerKey: string;
  pendingFinanceConfirmation?: boolean;
  getParams?: () => Record<string, string | number>;
}

export const FAQ_CATEGORIES: FaqCategoryMeta[] = [
  { id: 'earnings_wallet', labelKey: 'faqs.categories.earnings_wallet' },
  { id: 'withdrawals_dues', labelKey: 'faqs.categories.withdrawals_dues' },
  { id: 'rides_cancellations', labelKey: 'faqs.categories.rides_cancellations' },
  { id: 'safety_sos', labelKey: 'faqs.categories.safety_sos' },
  { id: 'documents_kyc', labelKey: 'faqs.categories.documents_kyc' },
  { id: 'account_profile', labelKey: 'faqs.categories.account_profile' },
  { id: 'app_problems', labelKey: 'faqs.categories.app_problems' },
];

export const FAQ_ITEMS: FaqItemDefinition[] = [
  // Earnings & wallet (5)
  {
    id: 'ew_1',
    category: 'earnings_wallet',
    questionKey: 'faqs.items.ew_1.q',
    answerKey: 'faqs.items.ew_1.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
    getParams: () => ({
      commissionPct: COMMISSION_POLICY.commissionPct,
      gstPct: COMMISSION_POLICY.gstPct,
      tdsWithPanPct: COMMISSION_POLICY.tdsWithPanPct,
      tdsNoPanPct: COMMISSION_POLICY.tdsNoPanPct,
    }),
  },
  {
    id: 'ew_2',
    category: 'earnings_wallet',
    questionKey: 'faqs.items.ew_2.q',
    answerKey: 'faqs.items.ew_2.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
  },
  {
    id: 'ew_3',
    category: 'earnings_wallet',
    questionKey: 'faqs.items.ew_3.q',
    answerKey: 'faqs.items.ew_3.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
    getParams: () => ({
      holdHours: WALLET_POLICY.holdHours,
    }),
  },
  {
    id: 'ew_4',
    category: 'earnings_wallet',
    questionKey: 'faqs.items.ew_4.q',
    answerKey: 'faqs.items.ew_4.a',
  },
  {
    id: 'ew_5',
    category: 'earnings_wallet',
    questionKey: 'faqs.items.ew_5.q',
    answerKey: 'faqs.items.ew_5.a',
  },

  // Withdrawals & dues (5)
  {
    id: 'wd_1',
    category: 'withdrawals_dues',
    questionKey: 'faqs.items.wd_1.q',
    answerKey: 'faqs.items.wd_1.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
    getParams: () => ({
      minWithdraw: formatPaise(WALLET_POLICY.withdrawalMinPaise),
      maxWithdraw: formatPaise(WALLET_POLICY.withdrawalMaxPaise),
      dailyLimit: formatPaise(WALLET_POLICY.withdrawalDailyLimitPaise),
    }),
  },
  {
    id: 'wd_2',
    category: 'withdrawals_dues',
    questionKey: 'faqs.items.wd_2.q',
    answerKey: 'faqs.items.wd_2.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
  },
  {
    id: 'wd_3',
    category: 'withdrawals_dues',
    questionKey: 'faqs.items.wd_3.q',
    answerKey: 'faqs.items.wd_3.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
    getParams: () => ({
      softLimit: formatPaise(WALLET_POLICY.duesSoftLimitPaise),
      hardLimit: formatPaise(WALLET_POLICY.duesHardLimitPaise),
    }),
  },
  {
    id: 'wd_4',
    category: 'withdrawals_dues',
    questionKey: 'faqs.items.wd_4.q',
    answerKey: 'faqs.items.wd_4.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
    getParams: () => ({
      coolingHours: WALLET_POLICY.payoutCoolingHours,
    }),
  },
  {
    id: 'wd_5',
    category: 'withdrawals_dues',
    questionKey: 'faqs.items.wd_5.q',
    answerKey: 'faqs.items.wd_5.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
  },

  // Rides & cancellations (5)
  {
    id: 'rc_1',
    category: 'rides_cancellations',
    questionKey: 'faqs.items.rc_1.q',
    answerKey: 'faqs.items.rc_1.a',
    pendingFinanceConfirmation: true, // TODO(finance): confirm
    getParams: () => ({
      waitMinutes: Math.round(WALLET_POLICY.noShowWaitSeconds / 60),
      fee: WALLET_POLICY.noShowFeeRupees,
    }),
  },
  {
    id: 'rc_2',
    category: 'rides_cancellations',
    questionKey: 'faqs.items.rc_2.q',
    answerKey: 'faqs.items.rc_2.a',
  },
  {
    id: 'rc_3',
    category: 'rides_cancellations',
    questionKey: 'faqs.items.rc_3.q',
    answerKey: 'faqs.items.rc_3.a',
    getParams: () => ({
      maxPinAttempts: SECURITY_POLICY.maxRidePinAttempts,
    }),
  },
  {
    id: 'rc_4',
    category: 'rides_cancellations',
    questionKey: 'faqs.items.rc_4.q',
    answerKey: 'faqs.items.rc_4.a',
  },
  {
    id: 'rc_5',
    category: 'rides_cancellations',
    questionKey: 'faqs.items.rc_5.q',
    answerKey: 'faqs.items.rc_5.a',
  },

  // Safety & SOS (4)
  {
    id: 'ss_1',
    category: 'safety_sos',
    questionKey: 'faqs.items.ss_1.q',
    answerKey: 'faqs.items.ss_1.a',
    getParams: () => ({
      sosNumber: SUPPORT_CONTACTS.sosEmergencyNumber,
    }),
  },
  {
    id: 'ss_2',
    category: 'safety_sos',
    questionKey: 'faqs.items.ss_2.q',
    answerKey: 'faqs.items.ss_2.a',
  },
  {
    id: 'ss_3',
    category: 'safety_sos',
    questionKey: 'faqs.items.ss_3.q',
    answerKey: 'faqs.items.ss_3.a',
  },
  {
    id: 'ss_4',
    category: 'safety_sos',
    questionKey: 'faqs.items.ss_4.q',
    answerKey: 'faqs.items.ss_4.a',
  },

  // Documents & KYC (5)
  {
    id: 'dk_1',
    category: 'documents_kyc',
    questionKey: 'faqs.items.dk_1.q',
    answerKey: 'faqs.items.dk_1.a',
  },
  {
    id: 'dk_2',
    category: 'documents_kyc',
    questionKey: 'faqs.items.dk_2.q',
    answerKey: 'faqs.items.dk_2.a',
  },
  {
    id: 'dk_3',
    category: 'documents_kyc',
    questionKey: 'faqs.items.dk_3.q',
    answerKey: 'faqs.items.dk_3.a',
  },
  {
    id: 'dk_4',
    category: 'documents_kyc',
    questionKey: 'faqs.items.dk_4.q',
    answerKey: 'faqs.items.dk_4.a',
  },
  {
    id: 'dk_5',
    category: 'documents_kyc',
    questionKey: 'faqs.items.dk_5.q',
    answerKey: 'faqs.items.dk_5.a',
  },

  // Account & profile (4)
  {
    id: 'ap_1',
    category: 'account_profile',
    questionKey: 'faqs.items.ap_1.q',
    answerKey: 'faqs.items.ap_1.a',
  },
  {
    id: 'ap_2',
    category: 'account_profile',
    questionKey: 'faqs.items.ap_2.q',
    answerKey: 'faqs.items.ap_2.a',
  },
  {
    id: 'ap_3',
    category: 'account_profile',
    questionKey: 'faqs.items.ap_3.q',
    answerKey: 'faqs.items.ap_3.a',
  },
  {
    id: 'ap_4',
    category: 'account_profile',
    questionKey: 'faqs.items.ap_4.q',
    answerKey: 'faqs.items.ap_4.a',
  },

  // App problems (4)
  {
    id: 'pr_1',
    category: 'app_problems',
    questionKey: 'faqs.items.pr_1.q',
    answerKey: 'faqs.items.pr_1.a',
  },
  {
    id: 'pr_2',
    category: 'app_problems',
    questionKey: 'faqs.items.pr_2.q',
    answerKey: 'faqs.items.pr_2.a',
  },
  {
    id: 'pr_3',
    category: 'app_problems',
    questionKey: 'faqs.items.pr_3.q',
    answerKey: 'faqs.items.pr_3.a',
  },
  {
    id: 'pr_4',
    category: 'app_problems',
    questionKey: 'faqs.items.pr_4.q',
    answerKey: 'faqs.items.pr_4.a',
  },
];

export function filterFaqItems(input: {
  items: FaqItemDefinition[];
  category: FaqCategoryId | 'all';
  query: string;
  translate: (key: string, params?: Record<string, string | number>) => string;
}): (FaqItemDefinition & { question: string; answer: string })[] {
  const cleanQuery = input.query.trim().toLowerCase();
  return input.items
    .filter((item) => input.category === 'all' || item.category === input.category)
    .map((item) => {
      const params = item.getParams?.();
      return {
        ...item,
        question: input.translate(item.questionKey, params),
        answer: input.translate(item.answerKey, params),
      };
    })
    .filter((resolved) => {
      if (!cleanQuery) return true;
      return (
        resolved.question.toLowerCase().includes(cleanQuery) ||
        resolved.answer.toLowerCase().includes(cleanQuery)
      );
    });
}
