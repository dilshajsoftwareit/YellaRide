import { COMMISSION_POLICY, WALLET_POLICY } from '../../config/policy';
import { WalletConfig } from './types';

export const DEFAULT_WALLET_CONFIG: WalletConfig = {
  commissionPct: COMMISSION_POLICY.commissionPct,
  gstPct: COMMISSION_POLICY.gstPct,
  tdsPct: COMMISSION_POLICY.tdsWithPanPct,
  noPanTdsPct: COMMISSION_POLICY.tdsNoPanPct,
  holdHours: WALLET_POLICY.holdHours,
  duesSoftLimitPaise: WALLET_POLICY.duesSoftLimitPaise, // Rs 500.00
  duesHardLimitPaise: WALLET_POLICY.duesHardLimitPaise, // Rs 1,500.00
  withdrawalMinPaise: WALLET_POLICY.withdrawalMinPaise, // Rs 100.00
  withdrawalMaxPaise: WALLET_POLICY.withdrawalMaxPaise, // Rs 25,000.00
  withdrawalDailyLimitPaise: WALLET_POLICY.withdrawalDailyLimitPaise, // Rs 50,000.00
  coolingHours: WALLET_POLICY.payoutCoolingHours,
};
