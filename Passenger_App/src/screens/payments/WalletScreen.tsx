import { usePageStyle } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useCallback, useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getBalance, topUp } from '../../services/wallet';
import HomeButton from '../../components/HomeButton';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const DARK_PAGE = '#0E121B';
const pageBg = () => (colors.scheme === 'dark' ? DARK_PAGE : colors.surface);

type Props = NativeStackScreenProps<RootStackParamList, 'Wallet'>;

export default function WalletScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const [balance, setBalance] = useState(0);

  useFocusEffect(
    useCallback(() => {
      getBalance().then(setBalance);
    }, [])
  );

  // TEMPORARY TEST: adds Rs 100 so the "Money added" notification can be checked.
  // Later: the Cashfree payment sheet and POST /wallet/topup.
  const onAddMoney = () => {
    void topUp(100)
      .then(() => getBalance().then(setBalance))
      .catch((e) => console.log('Top-up failed:', e));
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top, paddingBottom: insets.bottom }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Yella Wallet</Text>
        <HomeButton />
        <Pressable style={styles().helpBtn} onPress={() => navigation.navigate('Help')}>
          <Ionicons name="help-circle-outline" size={22} color={colors.ink} />
          <Text style={styles().helpText}>Help</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
        <View style={styles().row}>
          <Ionicons name="wallet-outline" size={32} color={colors.power} style={styles().icon} />
          <View>
            <Text style={styles().label}>Balance</Text>
            <Text style={styles().balance}>{'\u20B9'}{balance.toFixed(1)}</Text>
          </View>
        </View>

        <Pressable style={[styles().row, styles().rowBorder]} onPress={() => navigation.navigate('WalletTransactions')}>
          <Ionicons name="swap-vertical-outline" size={32} color={colors.power} style={styles().icon} />
          <Text style={[styles().label, { flex: 1 }]}>Wallet Transactions</Text>
          <Ionicons name="chevron-forward" size={22} color={colors.power} />
        </Pressable>

        <Pressable style={styles().addMoney} onPress={onAddMoney}>
          <Ionicons name="add" size={24} color={colors.ink} />
          <Text style={styles().addMoneyText}>Add Money</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: pageBg() },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  helpBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 88, marginHorizontal: spacing.md, paddingHorizontal: spacing.sm },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  icon: { width: 64 },
  label: { fontSize: 20, fontWeight: '700', color: colors.ink },
  balance: { fontSize: 18, color: colors.muted, marginTop: 4 },
  addMoney: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'center', minHeight: 56, marginTop: spacing.lg,
    paddingHorizontal: spacing.xl, borderRadius: 28, borderWidth: 1.5, borderColor: colors.border,
  },
  addMoneyText: { marginLeft: 10, fontSize: 18, fontWeight: '700', color: colors.ink },
}));