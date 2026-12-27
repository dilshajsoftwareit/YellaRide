import { InputAccessoryView, Keyboard, Platform, Pressable } from 'react-native';
import { LocalizedText } from '../i18n/Localized';
import { colors } from '../theme/colors';

// The iOS number pad has no return key.
export default function NumberPadDone({ id }: { id: string }) {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={id} backgroundColor={colors.surface}>
      <Pressable accessibilityRole="button" onPress={Keyboard.dismiss}
        style={{ alignSelf: 'flex-end', paddingVertical: 12, paddingHorizontal: 20 }}>
        <LocalizedText style={{ color: colors.power, fontSize: 16, fontWeight: '600' }}>Done</LocalizedText>
      </Pressable>
    </InputAccessoryView>
  );
}
