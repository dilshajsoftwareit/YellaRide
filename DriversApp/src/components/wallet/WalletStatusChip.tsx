import React from 'react';
import { useTranslation } from 'react-i18next';

import { StatusChip } from '../index';
import { IconName } from '../Icon';
import { StatusTone } from '../StatusChip';
import { WalletStatusTag } from '../../mock/wallet/types';

export function getWalletStatusTone(status: WalletStatusTag | string): StatusTone {
  switch (status) {
    case 'SUCCESS':
    case 'ACTIVE':
    case 'RELEASED':
    case 'MATCH':
    case 'RESOLVED':
      return 'online';
    case 'PENDING':
    case 'COOLING':
      return 'warning';
    case 'REVERSED':
    case 'REMOVED':
      return 'offline';
    case 'FAILED':
    case 'BLOCKED':
    case 'EXPIRED':
    case 'MISMATCH':
    case 'REJECTED':
      return 'danger';
    case 'PROCESSING':
    case 'OPEN':
    case 'UNDER_REVIEW':
    case 'ON_HOLD':
      return 'info';
    default:
      return 'offline';
  }
}

export function getWalletStatusIcon(status: WalletStatusTag | string): IconName {
  switch (status) {
    case 'SUCCESS':
    case 'ACTIVE':
    case 'RELEASED':
    case 'MATCH':
    case 'RESOLVED':
      return 'CheckCircle2';
    case 'PENDING':
    case 'COOLING':
    case 'ON_HOLD':
      return 'Clock';
    case 'PROCESSING':
    case 'OPEN':
    case 'UNDER_REVIEW':
      return 'RefreshCw';
    case 'REVERSED':
      return 'ArrowDownLeft';
    case 'FAILED':
    case 'BLOCKED':
    case 'EXPIRED':
    case 'MISMATCH':
    case 'REJECTED':
      return 'AlertTriangle';
    default:
      return 'Info';
  }
}

export function WalletStatusChip({
  status,
  label,
}: {
  status: WalletStatusTag | string;
  label?: string;
}) {
  const { t } = useTranslation();
  const key = `wallet.status.${status}`;
  const translated = t(key);
  const resolvedLabel =
    label ?? (translated !== key ? translated : status.replace(/_/g, ' '));

  return (
    <StatusChip
      label={resolvedLabel}
      tone={getWalletStatusTone(status)}
      icon={getWalletStatusIcon(status)}
    />
  );
}
