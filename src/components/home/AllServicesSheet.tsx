import { useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from '../../i18n/Localized';
import { services, type Service } from '../../data/services';
import { useAppTheme } from '../../theme/ThemeProvider';
import ServiceTile from '../ServiceTile';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = {
  onClose: () => void;
  onSelect: (service: Service) => void;
};

export default function AllServicesSheet({ onClose, onSelect }: Props) {
  useAppTheme();
  const { height } = useWindowDimensions();
  const snapPoints = ['68%'];
  const renderBackdrop = useCallback((props: BottomSheetBackdropProps) => (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
      opacity={0.66}
    />
  ), []);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <BottomSheet
        index={0}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        onClose={onClose}
        backdropComponent={renderBackdrop}
        backgroundStyle={styles().sheetBackground}
        handleIndicatorStyle={styles().handle}
        handleStyle={styles().handleContainer}
        containerStyle={styles().sheetContainer}
      >
        <View style={styles().content}>
          <Text style={styles().title}>All services</Text>
          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles().grid}
          >
            {services.map((service) => (
              <ServiceTile
                key={service.id}
                service={service}
                width="25%"
                onPress={() => onSelect(service)}
              />
            ))}
          </BottomSheetScrollView>
        </View>
      </BottomSheet>
      <Pressable
        style={[styles().closeButton, { top: Math.max(12, height * 0.32 - 42) }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close all services"
      >
        <Ionicons name="close" size={24} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  sheetContainer: { zIndex: 30, elevation: 30 },
  sheetBackground: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  handleContainer: { paddingTop: spacing.sm, paddingBottom: spacing.sm },
  handle: { width: 42, height: 5, borderRadius: 3, backgroundColor: colors.border },
  content: { flex: 1, paddingHorizontal: spacing.sm },
  title: {
    marginHorizontal: spacing.sm,
    marginBottom: spacing.md,
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: spacing.lg,
  },
  closeButton: {
    position: 'absolute',
    right: spacing.md,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    elevation: 5,
    zIndex: 40,
  },
}));
