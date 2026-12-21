import { pushScreen } from '../../navigation/safeGoBack';
import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Share, Text, View } from 'react-native';
import { AppButton, Card, Icon, IconName, ScreenContainer, SectionHeader, TextField } from '../../components';
import { UrbanSectionHeader } from '../../components/UrbanSectionHeader';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList, RootStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'SafetyCentre'>,
  NativeStackNavigationProp<RootStackParamList>
>;
export function SafetyCentreScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const coords = useAppStore((s) => s.coords);
  const contacts = useAppStore((s) => s.emergencyContacts);
  const loadContacts = useAppStore((s) => s.loadEmergencyContacts);
  const showToast = useAppStore((s) => s.showToast);
  const [contactsLoaded, setContactsLoaded] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    void loadContacts().then(() => { if (active) setContactsLoaded(true); }).catch(() => { if (active) setContactsLoaded(false); });
    return () => { active = false; };
  }, [loadContacts]));

  const handleReport = async () => {
    if (!subject.trim() || !description.trim()) {
      showToast(ui("Enter issue summary and details."), 'warning');
      return;
    }
    setLoading(true);
    try {
      await apiService.safety.reportSafetyIssue(subject.trim(), description.trim());
      setSubject('');
      setDescription('');
      setReportVisible(false);
      showToast(ui("Safety report submitted."), 'success');
    } catch {
      showToast(ui("Report could not be sent. Please try again."), 'warning');
    } finally {
      setLoading(false);
    }
  };
  const shareLocation = async () => {
    try {
      await Share.share({ message: `My YellaRide Driver location: https://maps.google.com/?q=${coords.latitude},${coords.longitude}` });
    } catch {
      showToast(ui("Could not open location sharing."), 'warning');
    }
  };
  const actions: { title: string; subtitle: string; icon: IconName; action: () => void }[] = [
    { title: 'Driver support', subtitle: 'Contact the support team', icon: 'HelpCircle', action: () => navigation.getState().routeNames.some(name => String(name) === 'Support') ? pushScreen(navigation, 'Support') : navigation.navigate('Main', { screen: 'AccountTab', params: { screen: 'Support', initial: false } }) },
    { title: contactsLoaded ? `${ui("Trusted contacts")} (${contacts.length})` : ui("Trusted contacts"), subtitle: 'Manage emergency contacts', icon: 'Users', action: () => navigation.navigate('EmergencyContacts') },
    { title: 'Location sharing', subtitle: 'Share current location', icon: 'MapPin', action: () => void shareLocation() },
    { title: 'Report an issue', subtitle: 'Submit a safety concern', icon: 'FileText', action: () => setReportVisible(v => !v) },
  ];
  return (
    <ScreenContainer header={<UrbanSectionHeader title={ui("Safety Centre")} onBack={() => navigation.goBack()} />}>
      <Card style={{ backgroundColor: '#A7152D', borderColor: '#A7152D', gap: 14, marginBottom: spacing.lg }} padding={18}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <Icon name="ShieldAlert" size={38} color="#FFFFFF" />
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 21 }}>{ui("Emergency assistance")}</Text>
            <Text style={{ color: '#FFFFFF', lineHeight: 21 }}>{ui("Get help in case of danger or a safety threat.")}</Text>
          </View>
        </View>
        <AppButton label={ui("Open SOS")} icon="Phone" variant="secondary" onPress={() => navigation.navigate('SOS')} />
        <Text style={{ color: '#FFFFFF', fontSize: 12 }}>{ui("Hold the SOS control on the next screen for 2 seconds to send an alert.")}</Text>
      </Card>
      <SectionHeader title={ui("Safety services")} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg }}>
        {actions.map(item => <Card key={item.title} onPress={item.action} style={{ width: '48%', flexGrow: 1, minHeight: 120, gap: 8 }} padding={13}>
          <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={item.icon} size={23} color={colors.primary} /></View>
          <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{ui(item.title)}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui(item.subtitle)}</Text>
        </Card>)}
      </View>
      {reportVisible ? <Card style={{ gap: 10, marginBottom: spacing.lg }}>
        <SectionHeader title={ui("Report an issue")} />
        <TextField label={ui("Issue summary")} placeholder={ui("e.g. Unsafe pickup zone")} value={subject} onChangeText={setSubject} />
        <TextField label={ui("Details")} placeholder={ui("Describe what happened…")} value={description} onChangeText={setDescription} multiline />
        <AppButton label={ui("Submit report")} icon="Send" loading={loading} onPress={() => void handleReport()} />
        <AppButton label={ui("Cancel")} variant="secondary" onPress={() => setReportVisible(false)} />
      </Card> : null}
    </ScreenContainer>
  );
}
