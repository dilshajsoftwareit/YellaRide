import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon, Toggle } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { sharedEligible } from '../../store/rideVehicle';
import { useAppStore } from '../../store/useAppStore';

export function SharedRideControl({ onOpen }: { onOpen?: () => void }) {
  const { t } = useTranslation();
  const { colors, typography, spacing, radii } = useTheme();
  const eligible = useAppStore(sharedEligible);
  const enabled = useAppStore((s) => s.acceptSharedRides) && eligible;
  const setEnabled = useAppStore((s) => s.setAcceptSharedRides);
  const label = t('shared.acceptToggleTitle');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.sm,
        borderRadius: radii.md,
        backgroundColor: enabled ? colors.sharedSoft : colors.surfaceTinted,
      }}
    >
      <Pressable
        disabled={!eligible || !onOpen}
        accessibilityRole={eligible && onOpen ? 'button' : undefined}
        onPress={onOpen}
        style={{
          flex: 1,
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        <Icon name="Users" size={21} color={enabled ? colors.sharedAccent : colors.textSecondary} />
        <Text style={[typography.bodyStrong, { flex: 1, color: colors.textPrimary }]}>
          {eligible ? label : t('shared.vehicleRequired')}
        </Text>
        {eligible && onOpen && <Icon name="ChevronRight" size={16} color={colors.textSecondary} />}
      </Pressable>
      {eligible && <Toggle value={enabled} accessibilityLabel={label} onValueChange={setEnabled} />}
    </View>
  );
}
