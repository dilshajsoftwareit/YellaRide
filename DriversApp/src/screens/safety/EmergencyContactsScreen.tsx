import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  IconButton,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  TextField,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { EmergencyContact } from '../../types';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

type Props = NativeStackScreenProps<HomeStackParamList, 'EmergencyContacts'>;

export function EmergencyContactsScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const contacts = useAppStore((s) => s.emergencyContacts);
  const loadContacts = useAppStore((s) => s.loadEmergencyContacts);
  const saveContact = useAppStore((s) => s.saveEmergencyContact);
  const deleteContact = useAppStore((s) => s.deleteEmergencyContact);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('Family');
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  const openEditor = (contact?: EmergencyContact) => {
    setEditingId(contact?.id ?? null);
    setName(contact?.name ?? '');
    setPhone(contact?.phone ?? '');
    setRelation(contact?.relation ?? 'Family');
    setError(undefined);
    setSheetOpen(true);
  };

  const handleSave = async () => {
    const cleanPhone = sanitizeMobile(phone);
    if (!name.trim() || !isValidIndianMobile(cleanPhone)) {
      setError(t('auth.invalidMobile'));
      return;
    }
    await saveContact({
      id: editingId ?? `ec_${Date.now()}`,
      name: name.trim(),
      phone: cleanPhone,
      relation: relation.trim() || 'Family',
    });
    setSheetOpen(false);
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title={`Trusted contacts (${contacts.length})`} onBack={() => navigation.goBack()} />}
      footer={
        <AppButton
          label={t('safety.addContact')}
          variant="primary"
          icon="Plus"
          onPress={() => openEditor()}
        />
      }
    >
      {contacts.length === 0 ? (
        <EmptyState
          icon="Users"
          title={ui("No emergency contacts")}
          body={ui("Add trusted contacts who receive your live trip link during SOS.")}
        />
      ) : (
        <Card style={{ gap: spacing.xs }}>
          {contacts.map((contact, idx) => (
            <ListRow
              key={contact.id}
              title={contact.name}
              subtitle={`+91 ${contact.phone} • ${contact.relation}`}
              icon="UserCheck"
              iconTone="online"
              hideDivider={idx === contacts.length - 1}
              onPress={() => openEditor(contact)}
              right={
                <IconButton
                  icon="Trash2"
                  variant="danger"
                  accessibilityLabel={`Delete ${contact.name}`}
                  onPress={() => void deleteContact(contact.id)}
                />
              }
            />
          ))}
        </Card>
      )}

      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        footer={
          <AppButton label={t('common.save')} variant="primary" onPress={() => void handleSave()} />
        }
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.title,
            { color: colors.textPrimary, marginBottom: spacing.sm, textAlign: 'center' },
          ]}
        >
          {editingId ? t('common.edit') : t('safety.addContact')}
        </Text>
        <TextField label={t('auth.fullName')} value={name} onChangeText={setName} />
        <TextField
          label={t('auth.mobileLabel')}
          prefixText="+91"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={(txt) => setPhone(sanitizeMobile(txt))}
          error={error}
        />
        <TextField label={ui("Relation")} value={relation} onChangeText={setRelation} />
      </BottomSheet>
    </ScreenContainer>
  );
}
