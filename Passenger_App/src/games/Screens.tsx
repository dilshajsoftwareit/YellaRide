import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, s } from './ui';
export function gameSize(width: number, height: number) {
  return Math.floor(Math.min(360, width - 48, Math.max(240, height - 270)));
}

export function GameLayout({
  backLabel,
  onBack,
  scroll,
  children,
}: {
  backLabel: string;
  onBack: () => void;
  scroll: boolean;
  children: React.ReactNode;
}) {
  return (
    <LinearGradient colors={['#DCEAFF', '#EEF4FF', '#FFFFFF']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ alignSelf: 'flex-start', margin: 12 }}>
          <Button label={backLabel} press={onBack} />
        </View>
        <ScrollView
          scrollEnabled={scroll}
          contentContainerStyle={[s.center, { paddingHorizontal: 16, paddingBottom: 24 }]}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
