import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../index';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { RcTallyRow } from '../../types';

interface RcTallyTableProps {
  rows: RcTallyRow[];
}

export function RcTallyTable({ rows }: RcTallyTableProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View
        style={[
          styles.table,
          {
            borderColor: colors.glassBorder,
            borderRadius: radii.lg,
            backgroundColor: colors.glassFrosted,
          },
        ]}
      >
        <View
          style={[
            styles.row,
            styles.headerRow,
            {
              backgroundColor: colors.glassTile,
              borderBottomColor: colors.borderStrong,
              paddingVertical: spacing.xs,
              paddingHorizontal: spacing.sm,
            },
          ]}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, styles.colField, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('kyc.rc.tableField')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, styles.colVal, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('kyc.rc.tableEntered')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, styles.colVal, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('kyc.rc.tableRc')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, styles.colVal, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('kyc.rc.tableVahan')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, styles.colMatch, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('kyc.rc.tableCheck')}
          </Text>
        </View>

        {rows.map((row, idx) => {
          const iconName =
            row.status === 'MATCH'
              ? 'CheckCircle2'
              : row.status === 'MINOR_MISMATCH'
                ? 'AlertTriangle'
                : row.status === 'HARD_FAIL'
                  ? 'XCircle'
                  : 'Info';
          const iconColor =
            row.status === 'MATCH'
              ? colors.online
              : row.status === 'MINOR_MISMATCH'
                ? colors.warning
                : row.status === 'HARD_FAIL'
                  ? colors.danger
                  : colors.info;

          return (
            <View
              key={row.key}
              style={[
                styles.row,
                {
                  borderBottomColor: colors.border,
                  borderBottomWidth: idx === rows.length - 1 ? 0 : StyleSheet.hairlineWidth,
                  backgroundColor:
                    row.status === 'HARD_FAIL'
                      ? colors.dangerSoft
                      : row.status === 'MINOR_MISMATCH'
                        ? colors.warningSoft
                        : 'transparent',
                  paddingVertical: spacing.xs,
                  paddingHorizontal: spacing.sm,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, styles.colField, { color: colors.textPrimary, fontWeight: '600' }]}
              >
                {row.label}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, styles.colVal, { color: colors.textSecondary }]}
              >
                {row.entered}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, styles.colVal, { color: colors.textPrimary }]}
              >
                {row.rc}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, styles.colVal, { color: colors.textPrimary }]}
              >
                {row.vahan}
              </Text>
              <View style={styles.colMatch}>
                <Icon name={iconName} size={16} color={iconColor} />
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  table: {
    borderWidth: 1,
    overflow: 'hidden',
    minWidth: 460,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRow: {
    borderBottomWidth: 1,
  },
  colField: {
    width: 96,
  },
  colVal: {
    width: 102,
  },
  colMatch: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
