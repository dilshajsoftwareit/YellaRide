import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  TextField,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList, RootStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'SafetyCentre'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const SAFETY_TIPS = [
  'Verify rider boarding PIN or QR before unlocking doors.',
  'Use the SOS button anytime you feel unsafe during a pickup or drop.',
  'Take a 15-minute rest break every 3 hours of continuous driving.',
];

export function SafetyCentreScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const coords = useAppStore((s) => s.coords);
  const showToast = useAppStore((s) => s.showToast);

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReport = async () => {
    if (!subject.trim() || !description.trim()) {
      showToast('Enter issue summary and details.', 'warning');
      return;
    }
    setLoading(true);
    try {
      await apiService.safety.reportSafetyIssue(subject.trim(), description.trim());
      setSubject('');
      setDescription('');
      showToast('Safety report submitted to 24/7 response team.', 'success');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('safety.title')} onBack={() => navigation.goBack()} />}
    >
      <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <ListRow
          title={t('safety.sosTitle')}
          subtitle="Hold-to-activate emergency alert"
          icon="ShieldAlert"
          iconTone="danger"
          onPress={() => navigation.navigate('SOS')}
        />
        <ListRow
          title={t('safety.contactsTitle')}
          subtitle="Manage trusted family contacts"
          icon="Users"
          iconTone="online"
          onPress={() => navigation.navigate('EmergencyContacts')}
        />
        <ListRow
          title={t('safety.shareLive')}
          subtitle="Send live coordinates via WhatsApp or SMS"
          icon="Share2"
          iconTone="primary"
          hideDivider
          onPress={() =>
            void Share.share({
              message: `My current YellaRide Driver location: https://maps.google.com/?q=${coords.latitude},${coords.longitude}`,
            })
          }
        />
      </Card>

      <SectionHeader title={t('safety.tipsTitle')} />
      <Card tinted style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        {SAFETY_TIPS.map((tip) => (
          <View key={tip} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Icon name="ShieldCheck" size={18} color={colors.primary} />
            <Text style={[typography.body, { color: colors.textPrimary, flex: 1 }]}>{tip}</Text>
          </View>
        ))}
      </Card>

      <SectionHeader title={t('safety.reportIssue')} />
      <Card>
        <TextField
          label="Issue summary"
          placeholder="e.g. Unsafe pickup zone"
          value={subject}
          onChangeText={setSubject}
        />
        <TextField
          label="Details"
          placeholder="Describe what happened..."
          value={description}
          onChangeText={setDescription}
          multiline
        />
        <AppButton
          label={t('common.submit')}
          variant="primary"
          icon="Send"
          loading={loading}
          onPress={() => void handleReport()}
        />
      </Card>
    </ScreenContainer>
  );
}
