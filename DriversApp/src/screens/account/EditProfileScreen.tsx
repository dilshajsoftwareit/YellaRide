import { isMockBackend } from '../../services/api';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Avatar,
  AvatarFrame,
  BottomSheet,
  Card,
  Icon,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  StatusChip,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { LiveProfilePhotoModal } from '../../components/profile/LiveProfilePhotoModal';
import { SUBSCRIPTION_PLANS } from '../../config/subscriptionPlans';
import { resolveProfilePhotoUri } from '../../utils/profilePhoto';
import { evaluateSubscriptionStatus } from '../../utils/subscriptionHelpers';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { AppLanguage } from '../../types';
import { normalizeIndianMobile } from '../../utils/otpAuth';
import {
  checkPhoneChangeEligibility,
  getVerifiedIdentityFields,
  validateProfileForm,
} from '../../utils/profileHelpers';
import { isValidEmail, isValidIndianMobile, isValidOtp } from '../../utils/validators';

type Props = NativeStackScreenProps<AccountStackParamList, 'EditProfile'>;

const LANGUAGES: { code: AppLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'te', label: 'తెలుగు' },
];

export function EditProfileScreen({ navigation }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const language = useAppStore((s) => s.language);
  const kycDrafts = useAppStore((s) => s.kycDrafts);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const subscription = useAppStore((s) => s.subscription);
  const subEval = evaluateSubscriptionStatus(subscription);
  const activePlan =
    subEval.effectiveTier !== 'none' ? SUBSCRIPTION_PLANS[subEval.effectiveTier] : null;
  const updateDriverProfile = useAppStore((s) => s.updateDriverProfile);
  const changeContact = useAppStore((s) => s.changeContact);
  const showToast = useAppStore((s) => s.showToast);

  const withdrawals = useWalletPrototypeStore((s) => s.withdrawals);
  const paymentOrders = useWalletPrototypeStore((s) => s.paymentOrders);

  const [name, setName] = useState(driver?.name ?? '');
  const email = driver?.email ?? '';
  const [emergencyContact, setEmergencyContact] = useState(driver?.emergencyContactPhone ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<AppLanguage>(
    driver?.language ?? language,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [discardPromptOpen, setDiscardPromptOpen] = useState(false);
  const pendingBackActionRef = useRef<{
    type: string;
    payload?: object;
    source?: string;
    target?: string;
  } | null>(null);
  const allowLeaveRef = useRef(false);

  const [field, setField] = useState<'email' | 'mobile'>();
  const [target, setTarget] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState('');
  const [step, setStep] = useState<'start' | 'current' | 'new'>('start');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const baselineName = driver?.name ?? '';
  const baselineEmergency = driver?.emergencyContactPhone ?? '';
  const baselineLang = driver?.language ?? language;

  const isDirty =
    name !== baselineName ||
    emergencyContact !== baselineEmergency ||
    preferredLanguage !== baselineLang;

  const formErrors = useMemo(
    () => validateProfileForm({ name, email, emergencyContactPhone: emergencyContact }),
    [name, email, emergencyContact],
  );
  const hasValidationErrors = Object.keys(formErrors).length > 0;

  const eligibility = useMemo(
    () => checkPhoneChangeEligibility({ withdrawals, paymentOrders }),
    [withdrawals, paymentOrders],
  );

  const verifiedIdentityFields = useMemo(
    () =>
      getVerifiedIdentityFields({
        driver,
        kycDocuments,
        legalName: kycDrafts.aadhaarName ?? kycDrafts.panName ?? kycDrafts.dlName,
        dob: kycDrafts.dlDob ?? kycDrafts.panDob,
      }),
    [driver, kycDocuments, kycDrafts],
  );

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setTimeout(() => setCooldownSec((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!isDirty || allowLeaveRef.current) return;
      e.preventDefault();
      pendingBackActionRef.current = e.data.action;
      setDiscardPromptOpen(true);
    });
    return unsubscribe;
  }, [navigation, isDirty]);

  const handleSave = async () => {
    setSaveError(null);
    if (hasValidationErrors) {
      setSaveError(t('account.editProfile.fixErrorsPrompt'));
      return;
    }
    setSaving(true);
    try {
      await updateDriverProfile({
        name: name.trim(),
        emergencyContactPhone: emergencyContact.trim()
          ? normalizeIndianMobile(emergencyContact)
          : undefined,
        language: preferredLanguage,
      });
      allowLeaveRef.current = true;
      showToast(t('account.editProfile.savedToast'), 'success');
      safeGoBack(navigation, 'Account');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('system.genericErrorBody');
      setSaveError(msg);
      showToast(msg, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const openChange = (kind: 'email' | 'mobile') => {
    setField(kind);
    setTarget('');
    setStep('start');
    setPhoneError(null);
    setCode('');
    setCooldownSec(0);
  };
  const value = field === 'email' ? target.trim().toLowerCase() : normalizeIndianMobile(target);
  const destination = step === 'new' ? value : field === 'email' ? driver?.mobile : email;
  const advance = async (restart = false) => {
    if (!field || phoneLoading) return;
    setPhoneLoading(true);
    setPhoneError(null);
    try {
      const result = await changeContact(
        step === 'start' || restart
          ? { step: 'start', field, value }
          : { step, field, value, challengeId: challenge, otp: code },
      );
      setCode('');
      if ('challengeId' in result && result.challengeId) {
        setChallenge(result.challengeId);
        setStep(restart || step === 'start' ? 'current' : 'new');
        setCooldownSec(30);
      } else if ('verified' in result && result.verified && step === 'new' && !restart) {
        setField(undefined);
        showToast(field === 'email' ? 'Email updated' : 'Phone number updated', 'success');
      } else throw Error('Could not verify contact.');
    } catch (e) {
      setCode('');
      setPhoneError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setPhoneLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('account.editProfile.title')}
          onBack={() => safeGoBack(navigation, 'Account')}
        />
      }
      footer={
        <AppButton
          label={t('common.save')}
          variant="primary"
          loading={saving}
          disabled={!isDirty || saving || hasValidationErrors}
          onPress={() => void handleSave()}
        />
      }
    >
      {saveError ? (
        <Card
          style={{
            marginBottom: spacing.md,
            backgroundColor: colors.dangerSoft,
            borderColor: colors.danger,
          }}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.danger }]}
          >
            {saveError}
          </Text>
        </Card>
      ) : null}

      <FadeUp>
        <Card style={{ gap: spacing.sm, marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('account.photo.changeCta')}
              onPress={() => setPhotoModalOpen(true)}
              style={{ padding: 4 }}
            >
              <AvatarFrame tier={subEval.effectiveTier} size={64}>
                <Avatar
                  name={driver?.name ?? 'Driver'}
                  uri={resolveProfilePhotoUri(driver)}
                  size={64}
                />
              </AvatarFrame>
              <View
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: colors.primary,
                  borderWidth: 2,
                  borderColor: colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="Camera" size={16} color="#fff" />
              </View>
            </Pressable>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[typography.subtitle, { color: colors.textPrimary }]}>
                {driver?.name}
              </Text>
              {driver?.avatarStatus === 'PENDING_REVIEW' && (
                <StatusChip label={t('account.photo.pendingChip')} tone="warning" icon="Clock" />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  t('subscription.menuTitle') +
                  ', ' +
                  (activePlan ? t(activePlan.nameKey) : t('subscription.noPlanTitle'))
                }
                onPress={() => navigation.navigate('Subscription')}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
              >
                <Icon name="Crown" size={17} color={colors.primary} />
                <Text style={[typography.bodyStrong, { color: colors.primary, flexShrink: 1 }]}>
                  {activePlan ? t(activePlan.nameKey) : t('subscription.menuTitle')}
                </Text>
                <Icon name="ChevronRight" size={16} color={colors.primary} />
              </Pressable>
            </View>
          </View>
        </Card>
      </FadeUp>
      <FadeUp delay={90}>
        <Card style={{ gap: spacing.md, marginBottom: spacing.md }}>
          <TextField
            label={t('account.editProfile.displayName')}
            value={name}
            onChangeText={setName}
            error={formErrors.name}
            maxLength={60}
          />
          <TextField
            label={t('account.editProfile.email')}
            value={email}
            placeholder="No email added"
            editable={false}
            trailing={
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => openChange('email')}>
                <Text style={[typography.bodyStrong, { color: colors.primary }]}>
                  {email ? 'Change email' : 'Add email'}
                </Text>
              </Pressable>
            }
          />
          <TextField
            label={t('account.editProfile.emergencyContact')}
            value={emergencyContact}
            onChangeText={setEmergencyContact}
            keyboardType="phone-pad"
            error={formErrors.emergencyContactPhone}
            helperText={t('account.editProfile.phoneNormalizeHint')}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => setLanguageOpen(true)}
            style={[styles.rowBetween, { minHeight: 44, gap: 10 }]}
          >
            <Text style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}>
              {t('account.languageSetting')}
            </Text>
            <Text style={[typography.body, { color: colors.primary }]}>
              {LANGUAGES.find((item) => item.code === preferredLanguage)?.label}
            </Text>
            <Icon name="ChevronRight" size={17} color={colors.primary} />
          </Pressable>
          <BottomSheet visible={languageOpen} onClose={() => setLanguageOpen(false)}>
            <Text
              style={[typography.subtitle, { color: colors.textPrimary, marginBottom: spacing.sm }]}
            >
              {t('account.languageSetting')}
            </Text>
            <View style={[styles.chipRow, { gap: spacing.xs }]}>
              {LANGUAGES.map((item) => {
                const selected = preferredLanguage === item.code;
                return (
                  <Pressable
                    key={item.code}
                    accessibilityRole="radio"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setPreferredLanguage(item.code);
                      setLanguageOpen(false);
                    }}
                    style={[
                      styles.chip,
                      {
                        minHeight: layout.hitTargetMin,
                        borderRadius: radii.md,
                        backgroundColor: selected ? colors.primary : colors.surfaceTinted,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[
                        typography.caption,
                        {
                          color: selected ? colors.onPrimary : colors.textPrimary,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </BottomSheet>
        </Card>
      </FadeUp>

      <SectionHeader title={t('account.editProfile.phoneSection')} />
      <FadeUp delay={180}>
        <Card style={{ gap: spacing.sm, marginBottom: spacing.md }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textPrimary, opacity: 0.8 }]}
              >
                {t('account.editProfile.currentPhone')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.subtitle, { color: colors.textPrimary }]}
              >
                +91 {driver?.mobile ?? '—'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={!eligibility.allowed}
              onPress={() => openChange('mobile')}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text
                style={[
                  typography.bodyStrong,
                  { color: eligibility.allowed ? colors.primary : colors.textMuted },
                ]}
              >
                {t('account.editProfile.changePhoneCta')}
              </Text>
            </Pressable>
          </View>
          {!eligibility.allowed && eligibility.reason ? (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: colors.warningSoft,
                  borderColor: colors.warning,
                  borderRadius: radii.md,
                },
              ]}
            >
              <Icon name="AlertTriangle" size={16} color={colors.warning} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}
              >
                {eligibility.reason}
              </Text>
            </View>
          ) : null}
        </Card>
      </FadeUp>

      <SectionHeader title={t('account.editProfile.verifiedIdentitySection')} />
      <FadeUp delay={270}>
        <Card style={{ gap: spacing.sm, marginBottom: spacing.md }}>
          {driver?.kycStatus === 'APPROVED' ? (
            <View style={styles.lockNotice}>
              <StatusChip label={t('account.editProfile.lockedBadge')} tone="info" icon="Lock" />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textPrimary, opacity: 0.8, flex: 1 }]}
              >
                {t('account.editProfile.lockedReason')}
              </Text>
            </View>
          ) : null}

          {verifiedIdentityFields.map((field) => (
            <TextField
              key={field.key}
              label={t(`account.editProfile.fields.${field.key}`)}
              value={field.value}
              editable={!field.locked}
              style={{ opacity: field.locked ? 0.9 : 1 }}
              helperText={field.locked ? t('account.editProfile.lockedReason') : undefined}
            />
          ))}
        </Card>
      </FadeUp>

      <BottomSheet
        visible={!!field}
        onClose={() => {
          if (!phoneLoading) setField(undefined);
        }}
      >
        <View style={{ gap: spacing.md }}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>
            {field === 'email' ? 'Update email' : 'Change phone number'}
          </Text>
          {!destination ? (
            <Text style={{ color: colors.textPrimary }}>
              Add and verify your email before changing your phone number.
            </Text>
          ) : (
            <>
              <Text style={{ color: colors.textPrimary }}>
                {step === 'start'
                  ? 'First verify your current ' +
                    (field === 'email' ? 'phone number' : 'email') +
                    ' (' +
                    destination +
                    '). Then verify your new contact.'
                  : 'Enter the code sent to ' + destination}
              </Text>
              {step === 'start' ? (
                <TextField
                  label={field === 'email' ? 'New email' : 'New phone number'}
                  keyboardType={field === 'email' ? 'email-address' : 'phone-pad'}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={target}
                  editable={!phoneLoading}
                  onChangeText={setTarget}
                />
              ) : (
                <TextField
                  label="6-digit OTP"
                  value={code}
                  keyboardType="number-pad"
                  maxLength={6}
                  onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
                  helperText={isMockBackend() ? 'Demo OTP: 123456' : undefined}
                />
              )}
              {phoneError && <Text style={{ color: colors.danger }}>{phoneError}</Text>}
              <AppButton
                label={
                  step === 'start'
                    ? 'Send OTP'
                    : step === 'current'
                      ? 'Verify and send next OTP'
                      : 'Verify and save'
                }
                loading={phoneLoading}
                disabled={
                  step === 'start'
                    ? !value ||
                      (field === 'mobile' ? !isValidIndianMobile(value) : !isValidEmail(value))
                    : !isValidOtp(code)
                }
                onPress={() => void advance()}
              />
              {step !== 'start' && (
                <AppButton
                  variant="secondary"
                  label={
                    (step === 'current' ? 'Resend OTP' : 'Restart verification') +
                    (cooldownSec ? ' (' + cooldownSec + 's)' : '')
                  }
                  disabled={phoneLoading || cooldownSec > 0}
                  onPress={() => void advance(true)}
                />
              )}
            </>
          )}
        </View>
      </BottomSheet>

      <BottomSheet visible={discardPromptOpen} onClose={() => setDiscardPromptOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('account.editProfile.unsavedTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            {t('account.editProfile.unsavedBody')}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={t('account.editProfile.keepEditing')}
              variant="secondary"
              onPress={() => setDiscardPromptOpen(false)}
              style={{ flex: 1 }}
            />
            <AppButton
              label={t('account.editProfile.discardChanges')}
              variant="danger"
              onPress={() => {
                setDiscardPromptOpen(false);
                allowLeaveRef.current = true;
                const action = pendingBackActionRef.current;
                if (action) {
                  navigation.dispatch(action as never);
                } else {
                  safeGoBack(navigation, 'Account');
                }
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </BottomSheet>
      <LiveProfilePhotoModal visible={photoModalOpen} onClose={() => setPhotoModalOpen(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
  },
  lockNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
});
