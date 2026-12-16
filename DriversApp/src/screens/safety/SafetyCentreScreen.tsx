import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  IconBadge,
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
      <Text style={[typography.body, { color: colors.textPrimary, marginBottom: 16 }]}>
        Access quick support and safety features.
      </Text>
      <Card
        ink
        padding={18}
        style={{
          flexDirection: 'row',
          gap: 14,
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <IconBadge icon="ShieldCheck" tone="primary" size={50} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[typography.title, { color: colors.onInk }]}>
            Your safety is our priority.
          </Text>
          <Text style={[typography.caption, { color: colors.onInkMuted }]}>
            Use any option if you need help.
          </Text>
        </View>
      </Card>
      <SectionHeader title="Quick actions" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        {[
          {
            title: 'Emergency',
            subtitle: 'Access emergency help',
            icon: 'ShieldAlert' as const,
            bg: colors.dangerSoft,
            fg: colors.danger,
            action: () => navigation.navigate('SOS'),
          },
          {
            title: 'Driver support',
            subtitle: 'Get help from our support team',
            icon: 'HelpCircle' as const,
            bg: colors.primarySoft,
            fg: colors.textPrimary,
            action: () =>
              navigation.navigate('Main', { screen: 'AccountTab', params: { screen: 'Support' } }),
          },
          {
            title: 'Trusted contacts',
            subtitle: 'Keep your emergency contacts ready',
            icon: 'Users' as const,
            bg: colors.infoSoft,
            fg: colors.info,
            action: () => navigation.navigate('EmergencyContacts'),
          },
          {
            title: 'Share location',
            subtitle: 'Share your location with loved ones',
            icon: 'Share2' as const,
            bg: colors.onlineSoft,
            fg: colors.online,
            action: () =>
              void Share.share({
                message: `My YellaRide Driver location: https://maps.google.com/?q=${coords.latitude},${coords.longitude}`,
              }),
          },
        ].map((item) => (
          <Card
            key={item.title}
            onPress={item.action}
            style={{
              width: '48%',
              flexGrow: 1,
              minHeight: 150,
              backgroundColor: item.bg,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <Icon name={item.icon} color={item.fg} size={28} />
            <Text
              style={[
                typography.sectionTitle,
                { color: colors.textPrimary, textAlign: 'center', fontSize: 16 },
              ]}
            >
              {item.title}
            </Text>
            <Text style={[typography.caption, { color: colors.textPrimary, textAlign: 'center' }]}>
              {item.subtitle}
            </Text>
          </Card>
        ))}
      </View>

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
