import React, { useEffect } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { OnboardingStackParamList } from '../../navigation/types';

function Redirect({ kind }: { kind: 'rc' | 'photos' | 'vehicle' }) {
  const nav = useNavigation<NativeStackNavigationProp<OnboardingStackParamList>>();
  const route = useRoute();
  const params = route.params as { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
  const standalone = Boolean(params?.isReupload || params?.inAccountFlow || kind === 'vehicle');
  useEffect(() => {
    nav.replace('VehicleInformation', standalone ? { isReupload: true, photosOnly: kind === 'photos', vehicleDocument: kind === 'vehicle' ? 'VEHICLE' : undefined } : undefined);
  }, [nav, standalone, kind]);
  return null;
}
export function ManualRcUploadRoute() { return <Redirect kind="rc" />; }
export function ManualRcTallyRoute() { return <Redirect kind="rc" />; }
export function ManualVehiclePhotosRoute() { return <Redirect kind="photos" />; }
export function ManualVehicleDetailsRoute() { return <Redirect kind="vehicle" />; }
