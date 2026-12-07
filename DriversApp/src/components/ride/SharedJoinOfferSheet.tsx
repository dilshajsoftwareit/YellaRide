import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { SharedJoinOffer } from '../../types';
import { formatDistance, formatMinutes, formatPaise } from '../../utils/format';
import { AppButton } from '../AppButton';
import { BottomSheet } from '../BottomSheet';
import { Icon } from '../Icon';
import { InnerTile } from '../InnerTile';
import { RouteTimeline } from '../RouteTimeline';
import { SharedRideChip } from './SharedRideBadge';

interface SharedJoinOfferSheetProps {
  offer: SharedJoinOffer | null | undefined;
  onAccept: () => void;
  onDecline: () => void;
}

export function SharedJoinOfferSheet({
  offer,
  onAccept,
  onDecline,
}: SharedJoinOfferSheetProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  if (!offer) return null;

  return (
    <BottomSheet visible={Boolean(offer)} onClose={onDecline} dismissible={false}>
      <View style={{ gap: spacing.sm }}>
        <View style={styles.headerRow}>
          <SharedRideChip label={t('shared.joinOfferChip')} />
          <View style={[styles.detourPill, { backgroundColor: colors.sharedSoft }]}>
            <Icon name="Route" size={14} color={colors.sharedAccent} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}
            >
              +{formatDistance(offer.detourKm)} • +{formatMinutes(offer.detourMinutes)}
            </Text>
          </View>
        </View>

        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary }]}
        >
          {t('shared.joinOfferTitle', { name: offer.passenger.name })}
        </Text>

        <InnerTile padding={12} style={styles.payoutTile}>
          <View style={{ flex: 1 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {t('shared.extraFareLabel')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.subtitle, { color: colors.textPrimary }]}
            >
              +{formatPaise(offer.extraFarePaise)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {t('shared.extraNetLabel')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.subtitle, { color: colors.online }]}
            >
              +{formatPaise(offer.extraDriverNetPaise)}
            </Text>
          </View>
        </InnerTile>

        <RouteTimeline
          pickupLabel={t('ride.pickup')}
          pickupAddress={offer.passenger.pickup.address}
          dropLabel={t('ride.drop')}
          dropAddress={offer.passenger.drop.address}
          singleLineAddresses
        />

        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.textSecondary }]}
        >
          {offer.passenger.rating.toFixed(2)} ★ • {offer.passenger.seats}{' '}
          {offer.passenger.seats === 1 ? 'seat' : 'seats'} • {offer.passenger.paymentMethod.toUpperCase()}
        </Text>

        <View style={[styles.btnRow, { gap: spacing.sm }]}>
          <AppButton
            label={t('ride.decline')}
            variant="danger"
            icon="X"
            onPress={onDecline}
            style={{ flex: 1 }}
          />
          <AppButton
            label={t('shared.acceptJoinCta')}
            variant="online"
            icon="UserPlus"
            onPress={onAccept}
            style={{ flex: 1.4 }}
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detourPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  payoutTile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
