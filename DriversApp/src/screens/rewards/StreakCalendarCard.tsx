import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card, SectionHeader } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { StreakDayRecord } from '../../types';

interface StreakCalendarCardProps {
  todayIst: string;
  history: StreakDayRecord[];
  yearMonth?: string;
  monthTitle?: string;
}

export function StreakCalendarCard({
  todayIst,
  history,
  yearMonth,
  monthTitle,
}: StreakCalendarCardProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const resolvedYm = yearMonth ?? todayIst.slice(0, 7);
  const [yearStr, monthStr] = resolvedYm.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const historyMap = new Map(history.map((h) => [h.date, h]));

  return (
    <Card style={{ gap: spacing.sm }}>
      <SectionHeader title={monthTitle ? `${t('streaks.calendarTitle')} • ${monthTitle}` : t('streaks.calendarTitle')} />
      <View style={styles.calGrid}>
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const dayNum = idx + 1;
          const iso = `${yearStr}-${monthStr}-${String(dayNum).padStart(2, '0')}`;
          const rec = historyMap.get(iso);
          const isToday = iso === todayIst;
          const isFuture = iso > todayIst;

          let bg = colors.surfaceTinted;
          let fg = colors.textSecondary;
          let borderCol = colors.border;

          if (rec?.qualified) {
            bg = colors.primarySoft;
            fg = colors.primary;
            borderCol = colors.primary;
          } else if (rec?.protectedDay) {
            bg = colors.infoSoft;
            fg = colors.info;
            borderCol = colors.info;
          } else if (rec && !rec.qualified && !isFuture) {
            bg = colors.dangerSoft;
            fg = colors.danger;
            borderCol = colors.danger;
          } else if (isFuture) {
            bg = colors.glassTile;
            fg = colors.textMuted;
            borderCol = colors.glassBorder;
          }

          if (isToday) {
            borderCol = colors.primaryDark;
          }

          return (
            <View key={iso} style={styles.calSlot}>
              <View
                accessible
                accessibilityLabel={`Day ${dayNum}`}
                style={[
                  styles.calCell,
                  {
                    backgroundColor: bg,
                    borderColor: borderCol,
                    borderWidth: isToday ? 2 : 1,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    { color: fg, fontWeight: '700', textAlign: 'center' },
                  ]}
                >
                  {dayNum}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.legendRow}>
        {[
          { label: t('streaks.legendQualified'), color: colors.primary },
          { label: t('streaks.legendProtected'), color: colors.info },
          { label: t('streaks.legendMissed'), color: colors.danger },
          { label: t('streaks.legendToday'), color: colors.primaryDark },
          { label: t('streaks.legendUpcoming'), color: colors.borderStrong },
        ].map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.color }]} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calSlot: {
    width: '14.28%',
    padding: 2.5,
  },
  calCell: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
