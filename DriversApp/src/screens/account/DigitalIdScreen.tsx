import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import {
  AppButton,
  Avatar,
  AvatarFrame,
  Card,
  EmptyState,
  Icon,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import {
  buildDigitalIdQrMatrix,
  formatTokenCountdown,
  isVerificationTokenExpired,
  resolveDigitalIdDisplayState,
} from '../../utils/digitalId';
import { formatShortDate } from '../../utils/format';
import { formatIstDateTime } from '../../utils/istDate';
import { resolveApprovedProfilePhotoUri } from '../../utils/profilePhoto';
import { evaluateSubscriptionStatus } from '../../utils/subscriptionHelpers';
import { maskAadhaarNumber, maskDlNumber, maskPanNumber } from '../../utils/validators';

type Props = NativeStackScreenProps<AccountStackParamList, 'DigitalId'>;

export function DigitalIdScreen({ navigation }: Props) {
  useKeepAwake();
  useHardwareBackFallback(navigation, 'Account');
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const subscription = useAppStore((s) => s.subscription);
  const isOffline = useAppStore((s) => s.isOffline);
  const subEval = evaluateSubscriptionStatus(subscription);
  const digitalIdCache = useAppStore((s) => s.digitalIdCache);
  const refreshDigitalId = useAppStore((s) => s.refreshDigitalId);
  const showToast = useAppStore((s) => s.showToast);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const token = digitalIdCache?.token ?? null;
  const approvedPhotoUri = resolveApprovedProfilePhotoUri(driver);

  const fetchToken = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await refreshDigitalId();
      if (!res.ok && res.errorReason) {
        setErrorMsg(res.errorReason);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('system.genericErrorBody'));
    } finally {
      setLoading(false);
    }
  }, [refreshDigitalId, t]);

  useEffect(() => {
    let active = true;
    if (driver?.kycStatus === 'APPROVED' && (!token || isVerificationTokenExpired(token))) {
      void refreshDigitalId()
        .then((res) => {
          if (active && !res.ok && res.errorReason) {
            setErrorMsg(res.errorReason);
          }
        })
        .catch((err) => {
          if (active) {
            setErrorMsg(err instanceof Error ? err.message : t('system.genericErrorBody'));
          }
        });
    }
    return () => {
      active = false;
    };
  }, [driver?.kycStatus, token, refreshDigitalId, t]);

  useEffect(() => {
    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (
        driver?.kycStatus === 'APPROVED' &&
        !isOffline &&
        token &&
        current >= token.expiresAtMs - 5000 &&
        !loading
      ) {
        void fetchToken();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [driver?.kycStatus, isOffline, token, loading, fetchToken]);

  const displayState = useMemo(
    () => resolveDigitalIdDisplayState({ driver, token, nowMs }),
    [driver, token, nowMs],
  );

  const verificationUrl = token?.verificationUrl ?? null;
  const qrMatrix = useMemo(() => {
    if (displayState !== 'ACTIVE' || !verificationUrl) return null;
    try {
      return buildDigitalIdQrMatrix(verificationUrl);
    } catch {
      return null;
    }
  }, [displayState, verificationUrl]);

  const panDoc = kycDocuments.find((d) => d.type === 'PAN');
  const aadhaarDoc = kycDocuments.find((d) => d.type === 'AADHAAR');
  const dlDoc = kycDocuments.find((d) => d.type === 'DL');

  const handleSharePass = async () => {
    if (!driver || !token) return;
    const summary = [
      `YellaRide Verified Driver Pass`,
      `Name: ${driver.name}`,
      `Driver ID: ${driver.id}`,
      `Vehicle: ${driver.vehicle?.type?.toUpperCase() ?? 'CAB'} • ${driver.vehicle?.registrationNumber ?? '—'}`,
      `City: ${driver.city}`,
      `Status: ${displayState}`,
      `Valid Until: ${token.validUntil}`,
      `Verify Link: ${token.verificationUrl}`,
    ].join('\n');
    try {
      await Share.share({ message: summary, title: t('account.digitalId.title') });
    } catch {
      showToast(t('account.digitalId.shareCancelled'), 'info');
    }
  };

  if (displayState === 'KYC_REQUIRED') {
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('account.digitalId.title')} onBack={() => safeGoBack(navigation, 'Account')} />}
      >
        <EmptyState
          icon="ShieldCheck"
          title={t('account.digitalId.kycRequiredTitle')}
          body={t('account.digitalId.kycRequiredBody')}
          actionLabel={t('account.digitalId.completeKycCta')}
          onAction={() => navigation.navigate('IdentityVerification', { inAccountFlow: true })}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('account.digitalId.title')}
          onBack={() => safeGoBack(navigation, 'Account')}
          right={
            token && displayState === 'ACTIVE' ? (
              <AppButton
                label={t('account.digitalId.shareCta')}
                variant="secondary"
                icon="Share2"
                onPress={() => void handleSharePass()}
                style={{ minHeight: 40, paddingHorizontal: 12 }}
              />
            ) : undefined
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {displayState === 'SUSPENDED' ? (
          <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.danger }}>
            <View style={styles.rowCenter}>
              <Icon name="ShieldAlert" size={20} color={colors.danger} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.subtitle, { color: colors.danger }]}>
                {t('account.digitalId.suspendedTitle')}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textPrimary, marginTop: 4 }]}>
              {driver?.suspensionReason ?? t('account.digitalId.suspendedBody')}
            </Text>
          </Card>
        ) : null}

        {displayState === 'EXPIRED' ? (
          <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
            <View style={styles.rowCenter}>
              <Icon name="AlertTriangle" size={20} color={colors.warning} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.subtitle, { color: colors.textPrimary }]}>
                {t('account.digitalId.expiredTitle')}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
              {t('account.digitalId.expiredBody')}
            </Text>
          </Card>
        ) : null}

        {errorMsg ? (
          <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning, gap: spacing.xs }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textPrimary }]}>
              {errorMsg}
            </Text>
            <AppButton
              label={t('common.retry')}
              variant="secondary"
              loading={loading}
              onPress={() => void fetchToken()}
            />
          </Card>
        ) : null}

        <FadeUp distance={24}>
        <Card hero style={{ gap: spacing.md }}>
          <View style={styles.headerBand}>
            <AvatarFrame tier={subEval.effectiveTier} size={76}>
              <Avatar name={driver?.name ?? 'Driver'} uri={approvedPhotoUri} size={76} />
            </AvatarFrame>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary }]}>
                {driver?.name ?? '—'}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                {t('account.digitalId.driverIdLabel')}: {driver?.id ?? '—'}
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                <StatusChip
                  label={
                    displayState === 'SUSPENDED'
                      ? t('account.digitalId.statusSuspended')
                      : displayState === 'EXPIRED'
                        ? t('account.digitalId.statusExpired')
                        : t('account.digitalId.statusVerified')
                  }
                  tone={displayState === 'ACTIVE' ? 'online' : 'danger'}
                  icon={displayState === 'ACTIVE' ? 'BadgeCheck' : 'AlertTriangle'}
                />
                {driver?.avatarStatus === 'PENDING_REVIEW' ? (
                  <StatusChip label={t('account.photo.pendingChip')} tone="warning" icon="Clock" />
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.metaGrid}>
            <View style={styles.metaCell}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
                {t('account.digitalId.vehicleLabel')}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {(driver?.vehicle?.type ?? 'cab').toUpperCase()} • {driver?.vehicle?.registrationNumber ?? '—'}
              </Text>
            </View>
            <View style={styles.metaCell}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
                {t('account.digitalId.cityLabel')}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {driver?.city ?? '—'}
              </Text>
            </View>
            <View style={styles.metaCell}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
                {t('account.digitalId.memberSinceLabel')}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {token?.memberSince ? formatShortDate(token.memberSince) : '—'}
              </Text>
            </View>
            <View style={styles.metaCell}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
                {t('account.digitalId.validUntilLabel')}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {token?.validUntil ? formatShortDate(token.validUntil) : '—'}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.maskedSummary,
              { backgroundColor: colors.glassTile, borderColor: colors.border, borderRadius: radii.md },
            ]}
          >
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {t('account.digitalId.maskedDocsSummary', {
                dl: dlDoc?.masked_number ? maskDlNumber(dlDoc.masked_number) : '••••',
                pan: panDoc?.masked_number ? maskPanNumber(panDoc.masked_number) : '••••',
                aadhaar: aadhaarDoc?.masked_number ? maskAadhaarNumber(aadhaarDoc.masked_number) : 'XXXX XXXX',
              })}
            </Text>
          </View>

          {qrMatrix && token ? (
            <View style={styles.qrBlock}>
              <View
                accessible
                accessibilityLabel={t('account.digitalId.qrAccessibility')}
                style={[
                  styles.qrTile,
                  {
                    backgroundColor: colors.qrBackground,
                    borderColor: colors.borderStrong,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <Svg width={200} height={200} viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}>
                  <Rect x={0} y={0} width={qrMatrix.length} height={qrMatrix.length} fill={colors.qrBackground} />
                  {qrMatrix.map((row, r) =>
                    row.map((dark, c) =>
                      dark ? (
                        <Rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={colors.qrForeground} />
                      ) : null,
                    ),
                  )}
                </Svg>
              </View>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                {t('account.digitalId.tokenCountdown', {
                  time: formatTokenCountdown(token.expiresAtMs, nowMs),
                })}
              </Text>
              <AppButton
                label={t('account.digitalId.refreshQrCta')}
                variant="secondary"
                icon="RefreshCw"
                loading={loading}
                onPress={() => void fetchToken()}
              />
            </View>
          ) : null}

          {digitalIdCache?.lastUpdatedAt ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
            >
              {t('account.digitalId.lastUpdatedLabel', {
                time: formatIstDateTime(digitalIdCache.lastUpdatedAt),
              })}
            </Text>
          ) : null}

          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
          >
            {t('account.digitalId.privacyFooter')}
          </Text>
        </Card>
        </FadeUp>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaCell: {
    minWidth: '45%',
    flex: 1,
    gap: 2,
  },
  maskedSummary: {
    padding: 10,
    borderWidth: 1,
  },
  qrBlock: {
    alignItems: 'center',
    gap: 10,
  },
  qrTile: {
    padding: 14,
    borderWidth: 1,
  },
});