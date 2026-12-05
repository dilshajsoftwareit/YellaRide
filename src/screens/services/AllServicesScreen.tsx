import {
  LocalizedText as Text
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import ServiceTile from '../../components/ServiceTile';
import { services } from '../../data/services';
import { openService } from '../../utils/openService';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

export default function AllServicesScreen() {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  return (
    <View style={[styles().container, { paddingTop: insets.top + 8 }]}>
      <Text style={styles().title}>All Services</Text>
      <ScrollView contentContainerStyle={styles().grid} showsVerticalScrollIndicator={false}>
        {services.map((s) => (
          <ServiceTile key={s.id} service={s} onPress={() => openService(navigation, s)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, paddingHorizontal: spacing.md, marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.sm, paddingBottom: spacing.xl },
}));