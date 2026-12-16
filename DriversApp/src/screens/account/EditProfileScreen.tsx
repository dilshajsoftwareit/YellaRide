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
import { isDemoMode } from '../../config/policy';
import { SUBSCRIPTION_PLANS } from '../../config/subscriptionPlans';
import { resolveProfilePhotoUri } from '../../utils/profilePhoto';
import { evaluateSubscriptionStatus } from '../../utils/subscriptionHelpers';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { authorizationApi } from '../../services/wallet';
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
import { isValidIndianMobile, isValidOtp } from '../../utils/validators';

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
  const requestPhoneChange = useAppStore((s) => s.requestPhoneChange);
  const confirmPhoneChange = useAppStore((s) => s.confirmPhoneChange);
  const showToast = useAppStore((s) => s.showToast);

  const withdrawals = useWalletPrototypeStore((s) => s.withdrawals);
  const paymentOrders = useWalletPrototypeStore((s) => s.paymentOrders);

  const [name, setName] = useState(driver?.name ?? '');
  const [email, setEmail] = useState(driver?.email ?? '');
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

  // Phone number change flow
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [newMobileInput, setNewMobileInput] = useState('');
  const [hasPinConfigured, setHasPinConfigured] = useState(false);
  const [reauthMode, setReauthMode] = useState<'PIN' | 'OLD_OTP'>('OLD_OTP');
  const [walletPin, setWalletPin] = useState('');
  const [oldChallengeId, setOldChallengeId] = useState<string>();
  const [oldOtp, setOldOtp] = useState('');
  const [oldDevPreview, setOldDevPreview] = useState<string>();
  const [newChallengeId, setNewChallengeId] = useState<string>();
  const [newOtp, setNewOtp] = useState('');
  const [newDevPreview, setNewDevPreview] = useState<string>();
  const [cooldownSec, setCooldownSec] = useState(0);
  const [phoneStep, setPhoneStep] = useState<'ENTER' | 'VERIFY_NEW'>('ENTER');
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const baselineName = driver?.name ?? '';
  const baselineEmail = driver?.email ?? '';
  const baselineEmergency = driver?.emergencyContactPhone ?? '';
  const baselineLang = driver?.language ?? language;

  const isDirty =
    name !== baselineName ||
    email !== baselineEmail ||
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
    let active = true;
    if (!driver) return undefined;
    void authorizationApi
      .hasWalletPin(driver.id)
      .then((configured) => {
        if (!active) return;
        setHasPinConfigured(configured);
        setReauthMode(configured ? 'PIN' : 'OLD_OTP');
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [driver]);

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
        email: email.trim() || undefined,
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

  const openPhoneSheet = () => {
    setPhoneError(null);
    setNewMobileInput('');
    setWalletPin('');
    setOldOtp('');
    setNewOtp('');
    setOldChallengeId(undefined);
    setNewChallengeId(undefined);
    setOldDevPreview(undefined);
    setNewDevPreview(undefined);
    setPhoneStep('ENTER');
    setCooldownSec(0);
    setPhoneModalOpen(true);
  };

  const handleSendOldOtp = async () => {
    if (!driver || cooldownSec > 0) return;
    setPhoneError(null);
    setPhoneLoading(true);
    try {
      const challenge = await authorizationApi.requestOtp({
        driverId: driver.id,
        purpose: 'PHONE_CHANGE_OLD',
        destination: driver.mobile,
      });
      setOldChallengeId(challenge.challengeId);
      setOldDevPreview(
        process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
          ? challenge.devOtpPreview
          : undefined,
      );
      setCooldownSec(challenge.cooldownSeconds);
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : t('system.genericErrorBody'));
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleRequestNewPhoneOtp = async () => {
    setPhoneError(null);
    const normalized = normalizeIndianMobile(newMobileInput);
    if (!isValidIndianMobile(normalized)) {
      setPhoneError(t('account.editProfile.invalidNewPhone'));
      return;
    }
    if (reauthMode === 'PIN' && walletPin.trim().length !== 4) {
      setPhoneError(t('account.editProfile.enterPinError'));
      return;
    }
    if (reauthMode === 'OLD_OTP' && (!oldChallengeId || !isValidOtp(oldOtp, 6))) {
      setPhoneError(t('account.editProfile.enterOldOtpError'));
      return;
    }

    setPhoneLoading(true);
    try {
      const res = await requestPhoneChange({
        newMobile: normalized,
        reauthMode,
        pin: reauthMode === 'PIN' ? walletPin.trim() : undefined,
        oldChallengeId: reauthMode === 'OLD_OTP' ? oldChallengeId : undefined,
        oldOtp: reauthMode === 'OLD_OTP' ? oldOtp.trim() : undefined,
      });
      if (!res.ok || !res.challengeId) {
        setPhoneError(res.errorReason ?? t('system.genericErrorBody'));
        return;
      }
      setNewMobileInput(normalized);
      setNewChallengeId(res.challengeId);
      setNewDevPreview(
        process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
          ? res.devOtpPreview
          : undefined,
      );
      setCooldownSec(res.cooldownSeconds ?? 30);
      setPhoneStep('VERIFY_NEW');
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : t('system.genericErrorBody'));
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleVerifyNewPhone = async () => {
    if (!newChallengeId || !isValidOtp(newOtp, 6)) {
      setPhoneError(t('account.editProfile.enterNewOtpError'));
      return;
    }
    setPhoneError(null);
    setPhoneLoading(true);
    try {
      const res = await confirmPhoneChange({
        newMobile: newMobileInput,
        newChallengeId,
        newOtp: newOtp.trim(),
      });
      if (!res.ok) {
        setPhoneError(res.errorReason ?? t('system.genericErrorBody'));
        return;
      }
      setPhoneModalOpen(false);
      showToast(
        t('account.editProfile.phoneChangedToast', { mobile: res.updatedMobile }),
        'success',
      );
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : t('system.genericErrorBody'));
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

      <SectionHeader title={t('account.editProfile.basicDetailsSection')} />
      <FadeUp>
      <Card style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <AvatarFrame tier={subEval.effectiveTier} size={56}>
              <Avatar
                name={driver?.name ?? 'Driver'}
                uri={resolveProfilePhotoUri(driver)}
                size={56}
              />
            </AvatarFrame>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.subtitle, { color: colors.textPrimary }]}
              >
                {t('account.photo.cardTitle')}
              </Text>
              {driver?.avatarStatus === 'PENDING_REVIEW' ? (
                <StatusChip label={t('account.photo.pendingChip')} tone="warning" icon="Clock" />
              ) : (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textPrimary, opacity: 0.8 }]}
                >
                  {t('account.photo.digitalIdNote')}
                </Text>
              )}
            </View>
          </View>
          <AppButton
            label={t('account.photo.changeCta')}
            variant="secondary"
            icon="Camera"
            onPress={() => setPhotoModalOpen(true)}
            style={{ alignSelf: 'stretch' }}
          />
        </View>
        <View
          style={[
            styles.rowBetween,
            {
              paddingTop: spacing.xs,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: colors.border,
            },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {activePlan ? t(activePlan.nameKey) : t('subscription.noPlanTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textPrimary, opacity: 0.8 }]}
            >
              {t('subscription.menuTitle')}
            </Text>
          </View>
          <AppButton
            label={activePlan ? t('subscription.manageChip') : t('subscription.upgradeChip')}
            variant="secondary"
            icon="Crown"
            onPress={() => navigation.navigate('Subscription')}
            style={{ paddingHorizontal: 14 }}
          />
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
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          error={formErrors.email}
        />
        <TextField
          label={t('account.editProfile.emergencyContact')}
          value={emergencyContact}
          onChangeText={setEmergencyContact}
          keyboardType="phone-pad"
          error={formErrors.emergencyContactPhone}
          helperText={t('account.editProfile.phoneNormalizeHint')}
        />

        <View style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}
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
                  onPress={() => setPreferredLanguage(item.code)}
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
        </View>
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
          <AppButton
            label={t('account.editProfile.changePhoneCta')}
            variant="secondary"
            disabled={!eligibility.allowed}
            onPress={openPhoneSheet}
            style={{ paddingHorizontal: 14 }}
          />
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

      <BottomSheet visible={phoneModalOpen} onClose={() => setPhoneModalOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('account.editProfile.changePhoneTitle')}
          </Text>

          {phoneError ? (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                  borderRadius: radii.md,
                },
              ]}
            >
              <Icon name="AlertCircle" size={16} color={colors.danger} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.danger, flex: 1 }]}
              >
                {phoneError}
              </Text>
            </View>
          ) : null}

          {phoneStep === 'ENTER' ? (
            <>
              <TextField
                label={t('account.editProfile.newPhoneLabel')}
                value={newMobileInput}
                onChangeText={setNewMobileInput}
                keyboardType="phone-pad"
                placeholder="9876543210"
                helperText={t('account.editProfile.phoneNormalizeHint')}
              />

              <View style={{ gap: spacing.xs }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
                >
                  {t('account.editProfile.reauthHeader')}
                </Text>
                {hasPinConfigured ? (
                  <View style={[styles.chipRow, { gap: spacing.xs }]}>
                    {(['PIN', 'OLD_OTP'] as const).map((mode) => (
                      <Pressable
                        key={mode}
                        accessibilityRole="radio"
                        accessibilityLabel={
                          mode === 'PIN'
                            ? t('account.editProfile.usePin')
                            : t('account.editProfile.useOldOtp')
                        }
                        accessibilityState={{ selected: reauthMode === mode }}
                        onPress={() => setReauthMode(mode)}
                        style={[
                          styles.chip,
                          {
                            minHeight: layout.hitTargetMin,
                            borderRadius: radii.md,
                            backgroundColor:
                              reauthMode === mode ? colors.primary : colors.surfaceTinted,
                            borderColor: reauthMode === mode ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                          style={[
                            typography.caption,
                            {
                              color: reauthMode === mode ? colors.onPrimary : colors.textPrimary,
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {mode === 'PIN'
                            ? t('account.editProfile.usePin')
                            : t('account.editProfile.useOldOtp')}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {reauthMode === 'PIN' ? (
                  <TextField
                    label={t('account.editProfile.walletPinLabel')}
                    value={walletPin}
                    onChangeText={(v) => setWalletPin(v.replace(/\D/g, '').slice(0, 4))}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={4}
                  />
                ) : (
                  <View style={{ gap: spacing.xs }}>
                    <AppButton
                      label={
                        cooldownSec > 0
                          ? t('auth.resendIn', { count: cooldownSec })
                          : t('account.editProfile.sendOldOtp')
                      }
                      variant="secondary"
                      disabled={cooldownSec > 0 || phoneLoading}
                      onPress={() => void handleSendOldOtp()}
                    />
                    {oldDevPreview ? (
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[typography.caption, { color: colors.info }]}
                      >
                        OTP: {oldDevPreview}
                      </Text>
                    ) : null}
                    <TextField
                      label={t('account.editProfile.oldOtpLabel')}
                      value={oldOtp}
                      onChangeText={(v) => setOldOtp(v.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>
                )}
              </View>

              <AppButton
                label={t('account.editProfile.sendNewOtpCta')}
                variant="primary"
                loading={phoneLoading}
                onPress={() => void handleRequestNewPhoneOtp()}
              />
            </>
          ) : (
            <>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary }]}
              >
                {t('account.editProfile.verifyNewPrompt', { mobile: newMobileInput })}
              </Text>
              {newDevPreview ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.info }]}
                >
                  OTP: {newDevPreview}
                </Text>
              ) : null}
              <TextField
                label={t('account.editProfile.newOtpLabel')}
                value={newOtp}
                onChangeText={(v) => setNewOtp(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
              />
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <AppButton
                  label={
                    cooldownSec > 0
                      ? t('auth.resendIn', { count: cooldownSec })
                      : t('auth.resendOtp')
                  }
                  variant="secondary"
                  disabled={cooldownSec > 0 || phoneLoading}
                  onPress={() => void handleRequestNewPhoneOtp()}
                  style={{ flex: 1 }}
                />
                <AppButton
                  label={t('account.editProfile.confirmPhoneCta')}
                  variant="primary"
                  loading={phoneLoading}
                  onPress={() => void handleVerifyNewPhone()}
                  style={{ flex: 1 }}
                />
              </View>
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