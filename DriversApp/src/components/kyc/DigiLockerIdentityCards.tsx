import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card, IconBadge, ListRow, StatusChip } from '../index';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { AadhaarExtractedData, DlExtractedData, PanExtractedData } from '../../types';

interface DigiLockerIdentityCardsProps {
  aadhaar?: AadhaarExtractedData;
  pan?: PanExtractedData;
  dl?: DlExtractedData;
  nameAndDobMatched?: boolean;
}

/** Unified DigiLocker identity result cards (Aadhaar, PAN, Driving Licence) reused across result & status screens. */
export function DigiLockerIdentityCards({
  aadhaar,
  pan,
  dl,
  nameAndDobMatched = true,
}: DigiLockerIdentityCardsProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ gap: spacing.sm }}>
      {nameAndDobMatched ? (
        <View style={styles.summaryChipWrap}>
          <StatusChip
            label={t('kyc.identity.matchBanner')}
            tone="online"
            icon="CheckCircle2"
          />
        </View>
      ) : null}

      {pan ? (
        <Card style={{ gap: spacing.xs }}>
          <View style={styles.cardHeader}>
            <IconBadge
              icon="CreditCard"
              tone={pan.source === 'MANUAL_UPLOAD' ? 'warning' : 'online'}
              size={38}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {t('kyc.identity.panTitle')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {pan.source === 'MANUAL_UPLOAD' ? t('kyc.identity.awaitingAdminReview') : pan.pan_status}
              </Text>
            </View>
            <StatusChip
              label={
                pan.source === 'DIGILOCKER'
                  ? t('kyc.hub.verifiedDigilocker')
                  : pan.source === 'MANUAL_UPLOAD'
                    ? t('kyc.identity.uploadedForReviewChip')
                    : t('kyc.hub.verifiedManual')
              }
              tone={pan.source === 'MANUAL_UPLOAD' ? 'warning' : 'online'}
              icon={pan.source === 'MANUAL_UPLOAD' ? 'Upload' : 'BadgeCheck'}
            />
          </View>
          <ListRow title={t('kyc.identity.nameRow')} subtitle={pan.registered_name} icon="User" />
          <ListRow title={t('kyc.identity.maskedPanRow')} subtitle={pan.masked_pan} icon="CreditCard" />
          <ListRow
            title={t('kyc.identity.dobRow')}
            subtitle={pan.dob}
            icon="Calendar"
            hideDivider={!pan.front_uri}
          />
          {pan.front_uri ? (
            <ListRow
              title={t('kyc.identity.uploadedDocsRow')}
              subtitle={t('kyc.identity.frontAttached')}
              icon="FileCheck"
              iconTone="warning"
              hideDivider
            />
          ) : null}
        </Card>
      ) : null}

      {aadhaar ? (
        <Card style={{ gap: spacing.xs }}>
          <View style={styles.cardHeader}>
            <IconBadge
              icon="UserCheck"
              tone={aadhaar.source === 'MANUAL_UPLOAD' ? 'warning' : 'online'}
              size={38}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {t('kyc.identity.aadhaarTitle')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {aadhaar.source === 'MANUAL_UPLOAD'
                  ? t('kyc.identity.awaitingAdminReview')
                  : t('kyc.identity.last4Retained')}
              </Text>
            </View>
            <StatusChip
              label={
                aadhaar.source === 'DIGILOCKER'
                  ? t('kyc.hub.verifiedDigilocker')
                  : aadhaar.source === 'MANUAL_UPLOAD'
                    ? t('kyc.identity.uploadedForReviewChip')
                    : t('kyc.hub.verifiedManual')
              }
              tone={aadhaar.source === 'MANUAL_UPLOAD' ? 'warning' : 'online'}
              icon={aadhaar.source === 'MANUAL_UPLOAD' ? 'Upload' : 'BadgeCheck'}
            />
          </View>
          <ListRow title={t('kyc.identity.nameRow')} subtitle={aadhaar.name} icon="User" />
          <ListRow
            title={t('kyc.identity.maskedAadhaarRow')}
            subtitle={aadhaar.masked_aadhaar}
            icon="CreditCard"
          />
          <ListRow
            title={t('kyc.identity.dobRow')}
            subtitle={aadhaar.dob}
            icon="Calendar"
            hideDivider={!aadhaar.front_uri && !aadhaar.back_uri}
          />
          {aadhaar.front_uri || aadhaar.back_uri ? (
            <ListRow
              title={t('kyc.identity.uploadedDocsRow')}
              subtitle={
                aadhaar.front_uri && aadhaar.back_uri
                  ? t('kyc.identity.frontBackAttached')
                  : t('kyc.identity.frontAttached')
              }
              icon="FileCheck"
              iconTone="warning"
              hideDivider
            />
          ) : null}
        </Card>
      ) : null}

      {dl ? (
        <Card style={{ gap: spacing.xs }}>
          <View style={styles.cardHeader}>
            <IconBadge
              icon="Car"
              tone={dl.source === 'MANUAL_UPLOAD' ? 'warning' : 'online'}
              size={38}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {t('kyc.identity.dlTitle')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {dl.source === 'MANUAL_UPLOAD' ? t('kyc.identity.awaitingAdminReview') : dl.issuing_rto}
              </Text>
            </View>
            <StatusChip
              label={
                dl.source === 'DIGILOCKER'
                  ? t('kyc.hub.verifiedDigilocker')
                  : dl.source === 'MANUAL_UPLOAD'
                    ? t('kyc.identity.uploadedForReviewChip')
                    : t('kyc.hub.verifiedManual')
              }
              tone={dl.source === 'MANUAL_UPLOAD' ? 'warning' : 'online'}
              icon={dl.source === 'MANUAL_UPLOAD' ? 'Upload' : 'BadgeCheck'}
            />
          </View>
          <ListRow title={t('kyc.identity.nameRow')} subtitle={dl.holder_name} icon="User" />
          <ListRow
            title={t('kyc.identity.maskedDlRow')}
            subtitle={dl.dl_number_masked}
            icon="CreditCard"
          />
          <ListRow title={t('kyc.identity.dobRow')} subtitle={dl.dob} icon="Calendar" />
          <ListRow
            title={t('kyc.identity.validityRow')}
            subtitle={t('kyc.identity.validUntil', {
              date: dl.expiry_date,
              status: dl.validity_status,
            })}
            icon="ShieldCheck"
            iconTone={dl.validity_status === 'EXPIRED' ? 'danger' : 'online'}
          />
          <ListRow
            title={t('kyc.identity.vehicleClassesRow')}
            subtitle={dl.allowed_classes.join(', ')}
            icon="Car"
            hideDivider={!dl.front_uri && !dl.back_uri}
          />
          {dl.front_uri || dl.back_uri ? (
            <ListRow
              title={t('kyc.identity.uploadedDocsRow')}
              subtitle={
                dl.front_uri && dl.back_uri
                  ? t('kyc.identity.frontBackAttached')
                  : t('kyc.identity.frontAttached')
              }
              icon="FileCheck"
              iconTone="warning"
              hideDivider
            />
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summaryChipWrap: {
    alignItems: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
});
