import { useUiText } from '../../i18n/useUiText';
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, Pressable } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  Icon,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
  Skeleton,
} from '../../components';
import { DateInput, validDate } from '../../components/guided/DateInput';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { RidesStackParamList } from '../../navigation/types';
import { formatINR, formatShortDate, formatTimeOnly } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';
type Status = 'All' | 'Completed' | 'Cancelled';
type Period = 'All dates' | 'Today' | 'This week' | 'This month' | 'Custom';
export function RidesScreen({ navigation }: NativeStackScreenProps<RidesStackParamList, 'Rides'>) {
  const ui = useUiText();
  const { colors, radii, typography } = useTheme();
  const rides = useAppStore((s) => s.rideHistory);
  const load = useAppStore((s) => s.loadRideHistory);
  const [status, setStatus] = useState<Status>('All');
  const [period, setPeriod] = useState<Period>('All dates');
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [range, setRange] = useState({ from: '', to: '' });
  const [busy, setBusy] = useState(!rides.length);
  const [error, setError] = useState('');
  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      await load();
    } catch {
      setError("Could not load your rides. Pull down to retry.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    let active = true;
    load()
      .catch(() => {
        if (active) setError("Could not load rides. Please retry.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [load]);
  const today = getIndiaDayKey();
  const filtered = rides.filter((r) => {
    if (status !== 'All' && r.status !== (status === 'Completed' ? 'COMPLETED' : 'CANCELLED'))
      return false;
    const day = getIndiaDayKey(r.requestedAt);
    if (period === 'Today') return day === today;
    if (period === 'This month') return day.slice(0, 7) === today.slice(0, 7);
    if (period === 'This week') {
      const todayMs = Date.parse(today + 'T00:00:00+05:30');
      const weekday = new Date(today + 'T12:00:00Z').getUTCDay();
      const start = todayMs - ((weekday + 6) % 7) * 86400000;
      return Date.parse(r.requestedAt) >= start && day <= today;
    }
    if (period === 'Custom') return day >= range.from && day <= range.to;
    return true;
  });
  return (
    <ScreenContainer
      edges={['top']}
      header={<ScreenHeader title={ui("Ride history")} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />}
      onRefresh={() => void refresh()}
      refreshing={busy}
      contentStyle={{ paddingBottom: 32 }}
    >
      <AppButton label={ui("Upcoming / scheduled rides")} variant="secondary" onPress={() => navigation.getParent()?.navigate('ScheduledTab', { screen: 'ScheduledRides' })} />
      <View style={{ gap: 12, marginBottom: 16, marginTop: 12 }}> 
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {(['All', 'Completed', 'Cancelled'] as Status[]).map((label) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ selected: status === label }}
              onPress={() => setStatus(label)}
              style={{
                minHeight: 48,
                paddingHorizontal: 16,
                justifyContent: 'center',
                borderRadius: radii.sm,
                backgroundColor: status === label ? colors.primary : colors.inputFill,
                borderWidth: 1,
                borderColor: status === label ? colors.primary : colors.inputBorder,
              }}
            >
              <Text
                style={[
                  typography.bodyStrong,
                  { color: status === label ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {ui(label)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <AppButton
          label={`${ui("Date")} · ${ui(period)}`}
          variant="secondary"
          icon="Calendar"
          onPress={() => {
            setCustomOpen(period === 'Custom');
            setFrom(range.from);
            setTo(range.to);
            setOpen(true);
          }}
        />
      </View>
      {error ? (
        <Card>
          <Text style={{ color: colors.danger }}>{ui(error)}</Text>
          <AppButton label={ui("Retry")} onPress={() => void refresh()} />
        </Card>
      ) : busy && !rides.length ? (
        <Skeleton height={180} />
      ) : filtered.length === 0 ? (
        <EmptyState compact
          icon="Route"
          title={ui("Your next journey is ahead")}
          body={ui("No trips match these filters. Try another date or go online to find your next ride.")}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {filtered.map((r) => (
            <Card
              key={r.id}
              onPress={() => navigation.navigate('TripDetail', { rideId: r.id })}
              style={{ gap: 12 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <StatusChip
                  label={r.status === 'CANCELLED' ? ui("Cancelled") : ui("Completed")}
                  tone={r.status === 'CANCELLED' ? 'danger' : 'online'}
                />
                <Text
                  style={[
                    typography.mediumNumber,
                    { color: colors.textPrimary, flex: 1, textAlign: 'right' },
                  ]}
                >
                  {formatINR(r.status === 'CANCELLED' ? (r.cancellationFee ?? 0) : r.fare)}
                </Text>
              </View>
              {[r.pickup.address, r.drop.address].map((address, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Icon name="MapPin" size={16} color={i ? colors.danger : colors.online} />
                  <Text style={[typography.body, { color: colors.textPrimary, flex: 1 }]}>
                    {address}
                  </Text>
                </View>
              ))}
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {formatShortDate(r.requestedAt)} · {formatTimeOnly(r.requestedAt)} ·{' '}
                {r.distanceKm.toFixed(1)} km
              </Text>
            </Card>
          ))}
        </View>
      )}
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <View style={{ gap: 8 }}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>{ui("Date range")}</Text>
          {(['All dates', 'Today', 'This week', 'This month', 'Custom'] as Period[]).map((p) => (
            <AppButton
              key={p}
              label={ui(p)}
              variant={period === p ? 'primary' : 'ghost'}
              onPress={() => {
                if (p === 'Custom') {
                  setCustomOpen(true);
                  return;
                }
                setPeriod(p);
                setOpen(false);
              }}
            />
          ))}
          {customOpen ? (
            <>
              <DateInput label={ui("From date")} value={from} onChange={setFrom} />
              <DateInput label={ui("To date")} value={to} onChange={setTo} />
              <AppButton
                label={ui("Apply dates")}
                disabled={!validDate(from) || !validDate(to) || to < from}
                onPress={() => {
                  setRange({ from, to });
                  setPeriod('Custom');
                  setOpen(false);
                }}
              />
            </>
          ) : null}
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}
