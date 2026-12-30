import { LivePhotoPreview } from '../../components/kyc/LivePhotoPreview';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { GENDER_OPTIONS, GENDER_LABEL_KEYS, isDriverGender, normalizeKycGender } from '../../types/kyc';
import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DateInput } from '../../components/guided/DateInput';
import {
  KycReferenceInput,
  KycReferencePanel,
  KycReferenceScreen,
} from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { isValidDob, isValidEmail, isValidIndianMobile } from '../../utils/validators';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'PersonalInformation'>;
export function PersonalInformationScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  const route = useRoute<RouteProp<OnboardingStackParamList, 'Selfie'>>();
  const driver = useAppStore((s) => s.driver);
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const save = useAppStore((s) => s.saveManualKycDraft);
  const [name, setName] = useState(draft?.fullName ?? driver?.name ?? '');
  const [dob, setDob] = useState(draft?.dateOfBirth ?? '');
  const [gender, setGender] = useState(normalizeKycGender(draft?.gender));
  const [email, setEmail] = useState(draft?.email ?? driver?.email ?? '');
  const [mobile, setMobile] = useState(draft?.mobileNumber ?? driver?.mobile ?? '');
  const [attempted, setAttempted] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [camera, setCamera] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const savedSelfie = useAppStore((s) => s.kycDrafts.manualSelfieUri);
  const saveSelfie = useAppStore((s) => s.captureManualSelfie);
  const capture = async (selfieUri: string) => {
    setPreview(selfieUri);
    setCamera(false);
    setChecking(true);
    setError('');
    try {
      setPreview(await saveSelfie(selfieUri));
    } catch {
      setError('Could not save your photo. Please retake it.');
    } finally {
      setChecking(false);
    }
  };
  const valid =
    savedSelfie &&
    !checking &&
    !error &&
    name.trim().length > 1 &&
    isValidDob(dob) &&
    isDriverGender(gender) &&
    isValidEmail(email) &&
    isValidIndianMobile(mobile);
  const next = () => {
    setAttempted(true);
    if (!valid) return;
    save({
      fullName: name.trim(),
      dateOfBirth: dob,
      gender,
      email: email.trim(),
      mobileNumber: mobile.replace(/\D/g, ''),
    });
    if (route.name === 'Selfie' && route.params?.afterCapture === 'KycReviewSubmit') {
      nav.navigate('KycReviewSubmit');
    } else {
      nav.navigate('AadhaarVerification');
    }
  };
  return (
    <KycReferenceScreen
      title="Personal Information"
      onContinue={next}
      disabled={checking || (attempted && !valid)}
    >
      <View style={{ gap: 18 }}>
        <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23 }}>
          Tell us a little about yourself to get started.
        </Text>
        <KycReferencePanel title="Live photo">
          <LivePhotoPreview
            uri={preview ?? savedSelfie}
            checking={checking}
            saved={!!savedSelfie}
            failed={!!error}
            onPress={() => setCamera(true)}
          />
          {error || (attempted && !checking && !savedSelfie) ? (
            <Text accessibilityRole="alert" style={{ color: '#B42318' }}>
              {error || 'Take a live photo to continue.'}
            </Text>
          ) : null}
          <InAppCameraModal
            visible={camera}
            title="Live photo"
            guideText="Centre your face inside the oval in good light, then take your photo."
            facing="front"
            onClose={() => setCamera(false)}
            onCaptured={(uri) => void capture(uri)}
          />
        </KycReferencePanel>
        <KycReferencePanel title="Your Details">
          <KycReferenceInput
            label="Full name"
            value={name}
            placeholder="Enter your full name"
            onChangeText={setName}
            error={attempted && name.trim().length < 2 ? 'Enter your full name' : undefined}
          />
          <DateInput
            label="Date of birth"
            value={dob}
            onChange={setDob}
            error={attempted && !isValidDob(dob) ? 'Enter a valid date of birth' : undefined}
          />
          <Text style={{ color: '#5F6873', fontSize: 17, fontWeight: '700' }}>{t('onboarding.gender')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {GENDER_OPTIONS.map((option) => {
              const selected = gender === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole={'button'}
                  accessibilityLabel={t(GENDER_LABEL_KEYS[option])}
                  accessibilityState={{ selected }}
                  onPress={() => setGender(option)}
                  style={{
                    paddingHorizontal: 14,
                    minHeight: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: selected ? '#083D91' : '#C9D8EA',
                    backgroundColor: selected ? '#E8F0FD' : '#FFFFFF',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: selected ? '#083D91' : '#374151', fontWeight: '700' }}>
                    {t(GENDER_LABEL_KEYS[option])}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {attempted && !isDriverGender(gender) && (
            <Text accessibilityRole="alert" style={{ color: '#B42318' }}>
              {t('onboarding.genderRequired')}
            </Text>
          )}
          <KycReferenceInput
            label="Email address"
            value={email}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={setEmail}
            error={attempted && !isValidEmail(email) ? 'Enter a valid email address' : undefined}
          />
          <KycReferenceInput
            label="Mobile number"
            value={mobile}
            placeholder="10-digit mobile number"
            keyboardType="number-pad"
            maxLength={10}
            onChangeText={(value) => setMobile(value.replace(/\D/g, '').slice(-10))}
            error={
              attempted && !isValidIndianMobile(mobile) ? 'Enter a valid mobile number' : undefined
            }
          />
        </KycReferencePanel>
      </View>
    </KycReferenceScreen>
  );
}
