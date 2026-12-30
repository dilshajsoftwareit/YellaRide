import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { KycReferencePanel, KycReferenceScreen } from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycApproved'>;
export function KycApprovedScreen() {
  const nav = useNavigation<Nav>(); const driver = useAppStore((s) => s.driver); const status = useAppStore((s) => s.kycProfile.overall_status); const activate = useAppStore((s) => s.activateApprovedDriver); const [loading, setLoading] = useState(false); const trainingDone = Boolean(driver?.trainingCompleted);
  const next = async () => { if (status !== 'APPROVED') { nav.navigate('KycStatus'); return; } setLoading(true); try { await activate(); if (!trainingDone) nav.navigate('Training'); } catch { nav.navigate('KycStatus'); } finally { setLoading(false); } };
  return <KycReferenceScreen title="KYC Approved" continueLabel={loading ? 'Loading...' : trainingDone ? 'Go to Dashboard' : 'Start Training'} onContinue={() => void next()} disabled={loading}><View style={{ gap: 18 }}><KycReferencePanel><View style={{ alignItems: 'center', gap: 12, paddingVertical: 16 }}><Text style={{ color: '#083D91', fontSize: 34, fontWeight: '900' }}>✓</Text><Text style={{ color: '#111827', fontSize: 25, fontWeight: '800', textAlign: 'center' }}>You’re ready to drive</Text><Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23, textAlign: 'center' }}>Your KYC verification has been completed successfully.</Text></View></KycReferencePanel><KycReferencePanel><Text style={{ color: '#111827', fontSize: 18, fontWeight: '800' }}>Next step</Text><Text style={{ color: '#5F6873', fontSize: 15, lineHeight: 22 }}>{trainingDone ? 'Your account is ready. Continue to the driver dashboard.' : 'Complete the required driver training before going online.'}</Text></KycReferencePanel></View></KycReferenceScreen>;
}
