import { VehiclePhotoGallery } from '../../components/VehiclePhotoGallery';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card, ScreenContainer, ScreenHeader } from '../../components';
import { VehicleIllustration, vehiclePaint } from '../../components/VehicleIllustration';
import { useTheme } from '../../hooks/useTheme';
import { useUiText } from '../../i18n/useUiText';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';

type Props = NativeStackScreenProps<AccountStackParamList, 'ChangeVehicle'>;

export function ChangeVehicleScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const ui = useUiText();
  useHardwareBackFallback(navigation, 'Account');

  const vehicleDocument = useAppStore(
    (s) => s.kycDocuments.find((d) => d.type === 'VEHICLE')?.type ?? 'PHOTOS',
  );
  const saved = useAppStore((s) => s.kycVehicle);
  const profile = useAppStore((s) => s.driver?.vehicle);
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const pending = useAppStore(
    (s) =>
      s.kycDocuments.find(
        (doc) => (doc.type === 'PHOTOS' || doc.type === 'VEHICLE') && doc.status === 'RE_SUBMITTED',
      )?.extracted_data,
  );
  // Select one record so a replacement never inherits details from another vehicle.
  const vehicle = pending?.reg_no
    ? pending
    : (saved ??
      (draft?.submittedAt
        ? {
            type: draft.vehicleCategory,
            reg_no: draft.registrationNumber,
            make: draft.vehicleBrand,
            model: draft.vehicleModel,
            colour: draft.vehicleColor,
          }
        : profile && {
            type: profile.type,
            reg_no: profile.registrationNumber,
            make: undefined,
            model: profile.model,
            colour: profile.color,
          }));
  const type = vehicle?.type;
  const colour = typeof vehicle?.colour === 'string' ? vehicle.colour : '';
  const paint = vehiclePaint(colour);
  const kind =
    type === 'cab' || type === 'car'
      ? ui('Car')
      : type === 'bike'
        ? ui('Bike')
        : type === 'auto'
          ? ui('Auto')
          : '';
  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={ui('Vehicle Information')}
          onBack={() => safeGoBack(navigation, 'Account')}
        />
      }
    >
      {vehicle ? (
        <Card style={{ alignItems: 'center', gap: spacing.md }}>
          {vehicleDocument && (
            <Text
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('VehicleInformation', {
                  isReupload: true,
                  vehicleDocument: vehicleDocument === 'VEHICLE' ? 'VEHICLE' : 'PHOTOS',
                })
              }
              style={[typography.body, { color: colors.primary, padding: 10 }]}
            >
              {ui('Update vehicle information')}
            </Text>
          )}
          <VehiclePhotoGallery
            fallback={
              <View style={{ width: '100%', borderRadius: 16, backgroundColor: '#EAF3FF' }}>
                {typeof type === 'string' && <VehicleIllustration kind={type} colour={colour} />}
              </View>
            }
          />
          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <Text style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}>
              {[vehicle.make, vehicle.model]
                .filter((value) => typeof value === 'string')
                .join(' ') || ui('Vehicle')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {!!kind && (
                <Text style={[typography.body, { color: colors.textSecondary }]}>{kind}</Text>
              )}
              {!!kind && !!colour && (
                <View style={{ height: 14, width: 1, backgroundColor: colors.border }} />
              )}
              {paint && (
                <View
                  style={{
                    width: 15,
                    height: 15,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: paint,
                  }}
                />
              )}
              {!!colour && (
                <Text style={[typography.body, { color: colors.textSecondary }]}>{colour}</Text>
              )}
            </View>
          </View>
          {'year' in vehicle && typeof vehicle.year === 'number' && (
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              {ui('Year of manufacture')} ? {vehicle.year}
            </Text>
          )}
          {typeof vehicle.reg_no === 'string' && !!vehicle.reg_no && (
            <View
              accessible
              accessibilityLabel={ui('Vehicle number') + ' ' + vehicle.reg_no}
              style={{
                flexDirection: 'row',
                alignItems: 'stretch',
                borderWidth: 2,
                borderColor: '#112C4B',
                borderRadius: 8,
                overflow: 'hidden',
                backgroundColor: '#FFDA66',
                maxWidth: '100%',
              }}
            >
              <View
                style={{
                  backgroundColor: '#113B77',
                  justifyContent: 'center',
                  paddingHorizontal: 7,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: 'white' }}>IND</Text>
              </View>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{
                  color: '#11243F',
                  fontSize: 21,
                  letterSpacing: 1.3,
                  fontWeight: '800',
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  flexShrink: 1,
                }}
              >
                {vehicle.reg_no}
              </Text>
            </View>
          )}
          {pending?.reg_no ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {ui('Under review')}
            </Text>
          ) : null}
        </Card>
      ) : (
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          {t('account.changeVehicle.noVehicleAssigned')}
        </Text>
      )}
    </ScreenContainer>
  );
}
