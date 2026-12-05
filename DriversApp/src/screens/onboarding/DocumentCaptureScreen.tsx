import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ScreenContainer } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'DocumentCapture'>;

/**
 * Legacy DocumentCapture deep-link adapter forwarding into the unified Stage A/B KYC screens.
 */
export function DocumentCaptureScreen({ navigation, route }: Props) {
  const { docType, isReupload } = route.params;
  const { colors } = useTheme();

  useEffect(() => {
    if (docType === 'rc') {
      navigation.replace('RcUpload', { isReupload });
    } else {
      navigation.replace('IdentityVerification', { isReupload });
    }
  }, [docType, isReupload, navigation]);

  return (
    <ScreenContainer>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    </ScreenContainer>
  );
}
