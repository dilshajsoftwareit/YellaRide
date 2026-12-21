import { useUiText } from '../../i18n/useUiText';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, BottomSheet, Card, ListRow, Toggle } from '../index';
import { GlassPressable as Pressable } from '../glass/GlassPressable';
import { useTheme } from '../../hooks/useTheme';
import { WalletStateMode } from '../../mock/wallet/types';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';

interface DemoControlsSheetProps {
  visible: boolean;
  onClose: () => void;
}

const WALLET_MODES: { key: WalletStateMode | null; label: string }[] = [
  { key: null, label: 'Auto' },
  { key: 'NORMAL', label: 'Normal' },
  { key: 'WARNING', label: 'Warning' },
  { key: 'CASH_DISABLED', label: 'Cash Disabled' },
  { key: 'OFFLINE_BLOCKED', label: 'Offline Blocked' },
];

const WD_RESULTS: ('SUCCESS' | 'FAILED' | 'REVERSED' | 'TIMEOUT')[] = [
  'SUCCESS',
  'FAILED',
  'REVERSED',
  'TIMEOUT',
];

export function DemoControlsSheet({ visible, onClose }: DemoControlsSheetProps) {
  const ui = useUiText();
  const { colors, radii, spacing, typography } = useTheme();
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const setDemoControls = useWalletPrototypeStore((s) => s.setDemoControls);
  const resetDemoData = useWalletPrototypeStore((s) => s.resetDemoData);
  const simulateRide = useWalletPrototypeStore((s) => s.simulateRide);
  const showToast = useAppStore((s) => s.showToast);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: spacing.sm }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary }]}
        >{ui("Wallet Demo Controls")}</Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary }]}
        >{ui("Static prototype controls — all states update locally with zero network calls.")}</Text>

        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
        >{ui("WALLET STATE OVERRIDE")}</Text>
        <View style={styles.chipRow}>
          {WALLET_MODES.map((m) => {
            const active = demoControls.walletStateOverride === m.key;
            return (
              <Pressable
                key={m.label}
                accessibilityRole="radio"
                accessibilityLabel={m.label}
                accessibilityState={{ selected: active }}
                onPress={() => setDemoControls({ walletStateOverride: m.key })}
                style={[
                  styles.chip,
                  {
                    borderRadius: radii.pill,
                    borderColor: active ? colors.primary : colors.glassBorder,
                    backgroundColor: active ? colors.primarySoft : colors.glassTile,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    { color: active ? colors.primary : colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
        >{ui("FORCE NEXT WITHDRAWAL RESULT")}</Text>
        <View style={styles.chipRow}>
          {WD_RESULTS.map((r) => {
            const active = demoControls.forceWithdrawalResult === r;
            return (
              <Pressable
                key={r}
                accessibilityRole="radio"
                accessibilityLabel={r}
                accessibilityState={{ selected: active }}
                onPress={() => setDemoControls({ forceWithdrawalResult: r })}
                style={[
                  styles.chip,
                  {
                    borderRadius: radii.pill,
                    borderColor: active ? colors.accent : colors.glassBorder,
                    backgroundColor: active ? colors.accentSoft : colors.glassTile,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    { color: active ? colors.accentText : colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {r}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Card>
          <ListRow
            title={ui("KYC Approved")}
            subtitle={ui("Unlocks Withdraw & Add Payout Method")}
            icon="ShieldCheck"
            right={
              <Toggle
                value={demoControls.kycApproved}
                onValueChange={(v) => setDemoControls({ kycApproved: v })}
                accessibilityLabel={ui("Toggle KYC approved")}
              />
            }
          />
          <ListRow
            title={ui("PAN Present")}
            subtitle={ui("Off applies higher 5% no-PAN TDS rate")}
            icon="CreditCard"
            right={
              <Toggle
                value={demoControls.panPresent}
                onValueChange={(v) => setDemoControls({ panPresent: v })}
                accessibilityLabel={ui("Toggle PAN present")}
              />
            }
          />
          <ListRow
            title={ui("Wallet Frozen")}
            subtitle={ui("Simulates finance admin freeze")}
            icon="Lock"
            right={
              <Toggle
                value={demoControls.walletFrozen}
                onValueChange={(v) => setDemoControls({ walletFrozen: v })}
                accessibilityLabel={ui("Toggle wallet frozen")}
              />
            }
          />
          <ListRow
            title={ui("Empty State Preview")}
            subtitle={ui("Shows empty states across lists")}
            icon="Info"
            hideDivider
            right={
              <Toggle
                value={demoControls.emptyState}
                onValueChange={(v) => setDemoControls({ emptyState: v })}
                accessibilityLabel={ui("Toggle empty state")}
              />
            }
          />
        </Card>

        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <AppButton
            label={ui("Sim Online Ride (₹450)")}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              simulateRide('ONLINE', 45000);
              showToast('Simulated ₹450.00 online ride', 'success');
              onClose();
            }}
          />
          <AppButton
            label={ui("Sim Cash Ride (₹800)")}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              simulateRide('CASH', 80000);
              showToast('Simulated ₹800.00 cash ride', 'warning');
              onClose();
            }}
          />
        </View>

        <AppButton
          label={ui("Reset Demo Data")}
          variant="danger"
          icon="RefreshCw"
          onPress={() => {
            resetDemoData();
            showToast('Wallet demo data reset to initial state', 'info');
            onClose();
          }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
