import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icon';
import {
  KycReferenceInput,
  KycReferencePanel,
  KycReferencePhotoTile,
  KycReferenceScreen,
} from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { KYC_FUEL_TYPES, KycFuelType, isKycFuelType } from '../../types/kyc';
import { useAppStore } from '../../store/useAppStore';
import { isValidVehicleReg, normalizeVehicleReg } from '../../utils/validators';
import { useKycDocumentForm } from './useKycDocumentForm';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'VehicleInformation'>;
export function VehicleInformationScreen() {
  const nav = useNavigation<Nav>();
  const { draft, save, standalone, vehicleDocument, photosOnly, upload, busy } =
    useKycDocumentForm();
  const vehicle = useAppStore((s) => s.kycVehicle);
  const pending = useAppStore(
    (s) =>
      s.kycDocuments.find((doc) => doc.type === vehicleDocument && doc.status === 'RE_SUBMITTED')
        ?.extracted_data,
  );
  const initial = standalone ? { ...vehicle, ...pending } : undefined;
  const [year, setYear] = useState(initial?.year ? String(initial.year) : '');
  const validYear =
    /^\d{4}$/.test(year) && Number(year) >= 1886 && Number(year) <= new Date().getFullYear();
  const rc = (
    <KycReferencePanel title="Registration certificate (RC)">
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <KycReferencePhotoTile
          label="RC front"
          uri={draft?.rcFrontUri}
          onChange={(uri) => save({ rcFrontUri: uri })}
        />
        <KycReferencePhotoTile
          label="RC back"
          uri={draft?.rcBackUri}
          onChange={(uri) => save({ rcBackUri: uri })}
        />
      </View>
    </KycReferencePanel>
  );

  const type = initial?.type;
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const [category, setCategory] = useState<'' | 'auto' | 'bike' | 'car'>(
    draft?.vehicleCategory ??
      (type === 'cab' ? 'car' : type === 'auto' || type === 'bike' ? type : ''),
  );
  const [brand, setBrand] = useState(draft?.vehicleBrand ?? text(initial?.make));
  const [model, setModel] = useState(draft?.vehicleModel ?? text(initial?.model));
  const [color, setColor] = useState(draft?.vehicleColor ?? text(initial?.colour));
  const [fuel, setFuel] = useState<KycFuelType | ''>(
    standalone ? (isKycFuelType(initial?.fuel) ? initial.fuel : '') : (draft?.vehicleFuel ?? ''),
  );
  const [registration, setRegistration] = useState(
    draft?.registrationNumber ?? text(initial?.reg_no),
  );
  const [attempted, setAttempted] = useState(false);
  const photosReady = Boolean(draft?.frontViewUri && draft?.rearViewUri && draft?.sideViewUri);
  const photos = (
    <KycReferencePanel title="Vehicle photos">
      <Text style={{ color: '#5F6873' }}>
        Show the whole vehicle and keep the number plate readable.
      </Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <KycReferencePhotoTile
          label="Front view" imageOnly
          uri={draft?.frontViewUri}
          onChange={(uri) => save({ frontViewUri: uri })}
        />
        <KycReferencePhotoTile
          label="Back view" imageOnly
          uri={draft?.rearViewUri}
          onChange={(uri) => save({ rearViewUri: uri })}
        />
      </View>
      <KycReferencePhotoTile label="Side view" imageOnly uri={draft?.sideViewUri} onChange={(uri) => save({ sideViewUri: uri })} />
    </KycReferencePanel>
  );
  const optional = ([['FITNESS', 'Fitness Certificate', 'fitnessUri'], ['INSURANCE', 'Insurance Certificate', 'insuranceUri'], ['PUC', 'PUC Certificate', 'pucUri'], ['PERMIT', 'Vehicle Permit', 'permitUri']] as const).find(([type]) => type === vehicleDocument);
  if (standalone && optional) {
    const [type, label, key] = optional;
    return <KycReferenceScreen title={label} standalone disabled={busy || !draft?.[key]} continueLabel="Submit document" onContinue={() => void upload(type, { front_uri: draft?.[key] })}>
      <KycReferencePhotoTile label={label} uri={draft?.[key]} onChange={(uri) => save({ [key]: uri })} />
    </KycReferenceScreen>;
  }
  if (photosOnly)
    return (
      <KycReferenceScreen
        title="Vehicle photos"
        standalone
        disabled={busy || !photosReady}
        continueLabel={busy ? 'Uploading...' : 'Submit vehicle photos'}
        onContinue={() =>
          void upload('PHOTOS', { front_uri: draft?.frontViewUri, back_uri: draft?.rearViewUri, extra_uri: draft?.sideViewUri })
        }
      >
        {photos}
      </KycReferenceScreen>
    );
  if (standalone && !vehicleDocument)
    return (
      <KycReferenceScreen
        title="RC Verification"
        standalone
        disabled={busy || !draft?.rcFrontUri || !draft.rcBackUri}
        continueLabel={busy ? 'Uploading...' : 'Submit RC'}
        onContinue={() =>
          void upload('RC', { front_uri: draft?.rcFrontUri, back_uri: draft?.rcBackUri })
        }
      >
        {rc}
      </KycReferenceScreen>
    );
  const valid = Boolean(
    category &&
    brand.trim() &&
    model.trim() &&
    color.trim() &&
    isKycFuelType(fuel) &&
    photosReady &&
    (standalone
      ? validYear
      : isValidVehicleReg(registration) && draft?.rcBackUri && draft.rcFrontUri),
  );
  const next = () => {
    setAttempted(true);
    if (!valid) return;
    if (standalone && vehicleDocument) {
      return upload(
        vehicleDocument,
        { front_uri: draft?.frontViewUri, back_uri: draft?.rearViewUri, extra_uri: draft?.sideViewUri },
        {
          masked_number: registration,
          extracted_data: {
            type: category === 'car' ? 'cab' : category,
            reg_no: registration,
            make: brand.trim(),
            model: model.trim(),
            colour: color.trim(),
            fuel,
            year: Number(year),
          },
        },
      );
    }
    save({
      vehicleCategory: category,
      vehicleBrand: brand,
      vehicleModel: model.trim(),
      vehicleColor: color,
      vehicleFuel: fuel,
      registrationNumber: normalizeVehicleReg(registration),
    });
    nav.navigate('OptionalVehicleDocuments');
  };
  return (
    <KycReferenceScreen
      title={standalone ? 'Vehicle information' : 'Vehicle Verification'}
      onContinue={next}
      standalone={standalone}
      continueLabel={
        standalone ? (busy ? 'Uploading...' : 'Submit vehicle information') : undefined
      }
      disabled={busy || (attempted && !valid)}
    >
      <View style={{ gap: 18 }}>
        <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23 }}>
          {standalone
            ? 'Confirm the details of your vehicle and add three current photos.'
            : 'Enter the vehicle details from your registration certificate (RC).'}
        </Text>
        <View style={{ gap: 10 }}>
          <Text style={{ color: '#111827', fontSize: 19, fontWeight: '800' }}>Vehicle type</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {(['bike', 'auto', 'car'] as const).map((option) => {
              const selected = category === option;
              const label = option[0].toUpperCase() + option.slice(1);
              return (
                <Pressable
                  key={option}
                  accessibilityLabel={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (selected) return;
                    setCategory(option);
                    setBrand('');
                    setModel('');
                    setFuel('');
                  }}
                  style={{
                    flex: 1,
                    minHeight: 76,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: selected ? '#083D91' : '#D8DEE5',
                    backgroundColor: selected ? '#E8F0FD' : '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                  }}
                >
                  <Icon
                    name={option === 'bike' ? 'Bike' : option === 'auto' ? 'CarFront' : 'Car'}
                    size={24}
                    color={selected ? '#083D91' : '#4B5563'}
                  />
                  <Text
                    style={{
                      color: selected ? '#083D91' : '#374151',
                      fontSize: 15,
                      fontWeight: '800',
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <KycReferencePanel title="Vehicle Details">
          {!standalone && (
            <KycReferenceInput
              label="Vehicle number"
              value={registration}
              placeholder="AP 00 AB 0000"
              autoCapitalize="characters"
              onChangeText={setRegistration}
              error={
                attempted && !isValidVehicleReg(registration)
                  ? 'Enter a valid registration number'
                  : undefined
              }
            />
          )}
          <KycReferenceInput
            label="Brand"
            value={brand}
            placeholder={
              category === 'bike'
                ? 'e.g. Hero, Honda'
                : category === 'auto'
                  ? 'e.g. Bajaj, TVS'
                  : 'e.g. Maruti, Hyundai'
            }
            onChangeText={setBrand}
          />
          <KycReferenceInput
            label="Model"
            value={model}
            placeholder={
              category === 'bike'
                ? 'e.g. Splendor Plus'
                : category === 'auto'
                  ? 'e.g. RE Auto'
                  : 'e.g. Swift'
            }
            onChangeText={setModel}
          />
          <KycReferenceInput
            label="Colour"
            value={color}
            placeholder="e.g. Black"
            onChangeText={setColor}
          />
          <View style={{ gap: 8 }}>
            <Text style={{ color: '#111827', fontWeight: '700' }}>Fuel type *</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {KYC_FUEL_TYPES.map((option) => (
                <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option}
                  accessibilityState={{ checked: fuel === option }}
                  onPress={() => { setFuel(option); if (!standalone) save({ vehicleFuel: option }); }}
                  style={{ paddingHorizontal: 16, minHeight: 48, justifyContent: 'center', borderRadius: 10,
                    borderWidth: 2, borderColor: fuel === option ? '#083D91' : '#D8DEE5',
                    backgroundColor: fuel === option ? '#E8F0FD' : '#FFFFFF' }}>
                  <Text style={{ color: fuel === option ? '#083D91' : '#374151', fontWeight: '700' }}>{option}</Text>
                </Pressable>
              ))}
            </View>
            {attempted && !isKycFuelType(fuel) && <Text style={{ color: '#D63445' }}>Select a fuel type.</Text>}
          </View>
          {standalone && (
            <KycReferenceInput
              label="Year of manufacture"
              placeholder="YYYY"
              value={year}
              keyboardType="number-pad"
              maxLength={4}
              onChangeText={(value) => setYear(value.replace(/\D/g, ''))}
              error={attempted && !validYear ? 'Enter a valid year of manufacture' : undefined}
            />
          )}
        </KycReferencePanel>
        {photos}
        {!standalone && rc}
        {attempted && !valid ? (
          <Text style={{ color: '#D63445', fontSize: 14 }}>
            {!photosReady
              ? 'Add front, back and side vehicle photos.'
              : standalone
                ? 'Complete all vehicle details.'
                : 'Complete the vehicle details and add both RC photos.'}
          </Text>
        ) : null}
      </View>
    </KycReferenceScreen>
  );
}
