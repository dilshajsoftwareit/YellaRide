import { useUiText } from '../../i18n/useUiText';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, BottomSheet, Card, IconBadge, StatusChip } from '../index';
import { GlassPressable as Pressable } from '../glass/GlassPressable';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { isMockKycProvider } from '../../services/kyc';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentType } from '../../types';
import { KYC_DOC_META } from '../../utils/kycStateMachine';

type MockScenario = 'valid' | 'name_mismatch' | 'expired' | 'blacklisted';

interface DigiLockerModalProps {
  visible: boolean;
  docType: KycDocumentType;
  loading?: boolean;
  onClose: () => void;
  onApprove: (scenario?: MockScenario) => void;
}

export function DigiLockerModal({
  visible,
  docType,
  loading = false,
  onClose,
  onApprove,
}: DigiLockerModalProps) {
  const ui = useUiText();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const isMock = isMockKycProvider() && isDemoMode();
  const [scenario, setScenario] = useState<MockScenario>('valid');

  const scenarios: { key: MockScenario; label: string }[] = [
    { key: 'valid', label: 'Valid Record' },
    ...(docType !== 'RC' ? [{ key: 'name_mismatch' as const, label: 'Name Mismatch' }] : []),
    ...(docType === 'DL' ? [{ key: 'expired' as const, label: 'Expired DL' }] : []),
    ...(docType === 'RC' ? [{ key: 'blacklisted' as const, label: 'Blacklisted RC' }] : []),
  ];

  const docTitle = KYC_DOC_META[docType].title;

  return (
    <BottomSheet visible={visible} onClose={onClose} dismissible={!loading}>
      <View style={{ gap: spacing.md }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <IconBadge icon="ShieldCheck" tone="primary" size={52} />
          <StatusChip label={isMock ? 'DIGILOCKER SANDBOX' : ui("DIGILOCKER")} tone="info" />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {t('kyc.digiModal.fetchTitle', { doc: docTitle })}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('kyc.digiModal.fetchBody', { doc: docTitle })}
          </Text>
        </View>

        <Card tinted style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {t('kyc.digiModal.consentScope')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {t('kyc.digiModal.scopeLines', { doc: docTitle })}
          </Text>
        </Card>

        {isMock ? (
          <View style={{ gap: spacing.xs }}>
            <View style={[styles.chipRow, { gap: spacing.xs }]}>
              {scenarios.map((item) => {
                const selected = scenario === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="radio"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected }}
                    onPress={() => setScenario(item.key)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radii.pill,
                        borderColor: selected ? colors.primary : colors.glassBorder,
                        backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                      },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[
                        typography.caption,
                        { color: selected ? colors.primary : colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={{ gap: spacing.xs }}>
          <AppButton
            label={t('kyc.digiModal.grantConsentCta')}
            variant="primary"
            icon="ShieldCheck"
            loading={loading}
            onPress={() => onApprove(scenario)}
          />
          <AppButton
            label={t('kyc.digiModal.denyCta')}
            variant="ghost"
            disabled={loading}
            onPress={onClose}
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
