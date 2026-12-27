import { cards } from '../../theme/cards';
import { usePageStyle } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getHistoryItem, formatWhen, type HistoryItem } from '../../services/history';
import { getScheduledRide, formatPickup, type ScheduledRide } from '../../services/scheduled';
import { formatParcelPickup } from '../../services/parcels';
import { normalizeMethod } from '../../services/paymentPrefs';
import { useLanguage } from '../../i18n/LanguageProvider';
import ReceiptSheet from '../../components/ReceiptSheet';
import HomeButton from '../../components/HomeButton';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'RideDetails'>;
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

function SumRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles().sumRow}>
      <Text style={[styles().sumLabel, bold && styles().sumBold]}>{label}</Text>
      <Text style={[styles().sumValue, bold && styles().sumBold]}>{value}</Text>
    </View>
  );
}

export default function RideDetailsScreen({ navigation, route }: Props) {
  const pageStyle = usePageStyle();
  const { language } = useLanguage();
  const { id } = route.params;
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<HistoryItem | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledRide | null>(null);
  const [addrOpen, setAddrOpen] = useState(true);
  const [fareOpen, setFareOpen] = useState(true);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    Promise.all([getHistoryItem(id), getScheduledRide(id)]).then(([i, s]) => {
      setItem(i);
      setScheduled(s?.status === 'scheduled' ? s : null);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [id]);

  const Header = (
    <View style={styles().header}>
      <Pressable style={styles().back} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={24} color={colors.ink} />
      </Pressable>
      <Text style={styles().headerTitle}>Details</Text>
      <HomeButton />
    </View>
  );

  if (loading) {
    return (
      <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
        {Header}
        <View style={styles().center}>
          <ActivityIndicator color={colors.power} size="large" />
        </View>
      </View>
    );
  }

  if (!item) {
    if (scheduled) {
      return (
        <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
          {Header}
          <ScrollView contentContainerStyle={styles().content}>
            <View style={styles().card}>
              <Text style={styles().title}>Scheduled {scheduled.vehicleName}</Text>
              <Text style={styles().sub}>{formatPickup(scheduled.at)}</Text>
              <Text style={styles().rideId}>Booking reference: #{scheduled.id}</Text>
              <View style={styles().addr}>
                <Text style={styles().stopName}>Pickup</Text>
                <Text style={styles().stopAddr}>{scheduled.pickupName}{scheduled.pickupAddress && scheduled.pickupAddress !== scheduled.pickupName ? ` · ${scheduled.pickupAddress}` : ''}</Text>
                <Text style={[styles().stopName, { marginTop: spacing.md }]}>Destination</Text>
                <Text style={styles().stopAddr}>{scheduled.destination.name} · {scheduled.destination.address}</Text>
              </View>
              <Text style={styles().est}>₹{scheduled.fare} <Text style={styles().estTag}>(estimated)</Text></Text>
              <Text style={styles().sub}>Status: Scheduled</Text>
            </View>
          </ScrollView>
        </View>
      );
    }
    return (
      <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
        {Header}
        <View style={styles().center}>
          <Ionicons name="alert-circle-outline" size={52} color={colors.muted} />
          <Text style={styles().missing}>This ride could not be found.</Text>
        </View>
      </View>
    );
  }

  const done = item.status === 'completed' || item.status === 'delivered';
  const cancelled = item.status === 'cancelled';
  const parcelStatus = item.status === 'scheduled' ? 'Scheduled' : item.status === 'finding' ? 'Finding a rider' : item.status === 'picked-up' ? 'Picked up' : item.status === 'in-transit' ? 'On the way' : item.status === 'delivered' ? 'Delivered' : item.status === 'completed' ? 'Completed' : 'Cancelled';
  const statusColor = done ? colors.success : cancelled ? colors.danger : colors.power;
  const rideId = (item.kind === 'parcel' ? '#PC' : '#RD') + item.id;
  const chargeLabel = done ? 'Total Fare' : cancelled ? 'Cancellation fee' : 'Estimated fare';
  const displayDate = item.scheduledPickup
    ? formatParcelPickup(item.scheduledPickup, language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US')
    : formatWhen(item.date);

  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      {Header}

      <ScrollView contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        <View style={styles().card}>
          <View style={styles().topRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles().title}>{item.title}</Text>
              <Text style={styles().sub}>{displayDate}</Text>
              <Text style={styles().est}>
                {'\u20B9'}{item.estFare} <Text style={styles().estTag}>(est)</Text>
              </Text>
            </View>
            <View style={styles().vehicle}>
              <MaterialCommunityIcons name={item.icon as Icon} size={44} color={colors.ink} />
            </View>
          </View>

          <View style={[styles().pill, done ? styles().pillDone : cancelled ? styles().pillCancel : styles().pillScheduled]}>
            <Ionicons
              name={done ? 'checkmark' : cancelled ? 'close' : 'time-outline'}
              size={20}
              color={statusColor}
            />
            <Text style={[styles().pillText, { color: statusColor }]}>
              {parcelStatus}
            </Text>
          </View>

          <Pressable style={styles().sectionHead} onPress={() => setAddrOpen(!addrOpen)}>
            <Text style={styles().sectionTitle}>Address details</Text>
            <Ionicons name={addrOpen ? 'chevron-up' : 'chevron-down'} size={22} color={colors.ink} />
          </Pressable>

          {addrOpen && (
            <View style={styles().addr}>
              <Text style={styles().rideId}>Ride ID {rideId}</Text>

              <View style={styles().stop}>
                <View style={styles().dots}>
                  <View style={styles().dotGreen} />
                  <View style={styles().dotLine} />
                  <View style={styles().dotRed} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles().stopName} translate={false}>{item.pickupName}</Text>
                  {!!item.pickupAddress && <Text style={styles().stopAddr}>{item.pickupAddress}</Text>}
                  <View style={{ height: spacing.md }} />
                  <Text style={styles().stopName}>{item.dropName}</Text>
                  {!!item.dropAddress && <Text style={styles().stopAddr}>{item.dropAddress}</Text>}
                </View>
              </View>

              <Text style={styles().trip}>
                {item.mins} mins {'\u2022'} {item.km} kms <Text style={styles().estTag}>(est)</Text>
              </Text>
            </View>
          )}

          <Pressable style={styles().help} onPress={() => navigation.navigate('Help')}>
            <View style={styles().helpIcon}>
              <Ionicons name="headset" size={28} color={colors.white} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles().helpTitle}>Need help?</Text>
              <Text style={styles().helpSub}>We&apos;re a tap away</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.power} />
          </Pressable>
        </View>

        <View style={styles().summaryHead}>
          <Ionicons name="receipt-outline" size={24} color={colors.ink} />
          <Text style={styles().summaryTitle}>Ride Summary</Text>
        </View>

        <View style={styles().card}>
          <Pressable style={styles().fareHead} onPress={() => setFareOpen(!fareOpen)}>
            <Text style={styles().fareTitle}>{done ? 'Suggested Fare' : 'Quoted Fare'}</Text>
            <Text style={styles().fareTitle}>{'\u20B9'}{item.estFare} </Text>
            <Ionicons name={fareOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.ink} />
          </Pressable>

          {fareOpen && (
            <View style={styles().fareBody}>
              {done && item.kind === 'ride' && (
                <>
                  <SumRow label="Base fare" value={'\u20B9' + item.base} />
                  <SumRow label={'Distance (' + item.km + ' km)'} value={'\u20B9' + (item.estFare - item.base)} />
                  {!!item.waitingCharge && <SumRow label="Pickup waiting" value={'\u20B9' + item.waitingCharge} />}
                  {item.stopCharges?.map((charge, i) => (
                    <SumRow key={i} label={'Stop ' + (i + 1) + ' waiting'} value={'\u20B9' + charge} />
                  ))}
                  {!!item.tip && <SumRow label="Tip" value={'\u20B9' + item.tip} />}
                </>
              )}
              {item.kind === 'parcel' && item.parcel && (
                <>
                  <SumRow label="Parcel" value={item.parcel.type + ' \u2022 ' + item.parcel.weight} />
                  <SumRow label="Receiver" value={item.parcel.receiver} />
                  {!!item.waitingCharge && <SumRow label="Waiting charge" value={'\u20B9' + item.waitingCharge} />}
                </>
              )}
              {item.kind === 'ride' && item.driver && (
                <SumRow label="Driver" value={item.driver.name + ' \u2022 ' + item.driver.plate} />
              )}
              {/* Rides paid with a removed method (Google Pay, PhonePe and so on) show as UPI. */}
              {!!item.paymentMethod && <SumRow label="Payment method" value={normalizeMethod(item.paymentMethod)} />}
              <SumRow label={chargeLabel} value={'\u20B9' + item.fare} bold />
            </View>
          )}

          <Pressable style={styles().receipt} onPress={() => setReceiptOpen(true)}>
            <Ionicons name="mail-outline" size={26} color={colors.power} />
            <Text style={styles().receiptText}>Send receipt via Email</Text>
          </Pressable>
        </View>

        <View style={styles().note}>
          <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
          <Text style={styles().noteText}>
            YellaRide connects you with independent drivers. The fare shown is an estimate, and the final
            fare may differ. Please refer to the Terms for details.
          </Text>
        </View>
      </ScrollView>

      <ReceiptSheet
        visible={receiptOpen}
        rideId={item.id}
        label={rideId}
        parcelMethod={item.kind === 'parcel' ? item.paymentMethod : undefined}
        onClose={() => setReceiptOpen(false)}
      />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  missing: { marginTop: spacing.sm, fontSize: 15, color: colors.muted },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 26, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  content: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  card: { ...cards.surface, padding: spacing.md, overflow: 'hidden' },
  topRow: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 16, color: colors.muted, marginTop: 4 },
  est: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.sm },
  estTag: { fontSize: 13, fontWeight: '500', color: colors.muted },
  vehicle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.powerLight, alignItems: 'center', justifyContent: 'center' },
  pill: {
    alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', minHeight: 44,
    paddingHorizontal: spacing.md, borderRadius: 22, marginTop: spacing.sm,
  },
  pillDone: { backgroundColor: colors.successSurface },
  pillCancel: { backgroundColor: colors.dangerSurface },
  pillScheduled: { backgroundColor: colors.powerLight },
  pillText: { marginLeft: 6, fontSize: 17, fontWeight: '700' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  sectionTitle: { fontSize: 19, color: colors.muted },
  addr: { marginTop: spacing.md },
  rideId: { fontSize: 17, color: colors.muted },
  stop: { flexDirection: 'row', marginTop: spacing.md },
  dots: { width: 36, alignItems: 'center', paddingTop: 6 },
  dotGreen: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.success, borderWidth: 4, borderColor: colors.border },
  dotLine: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4 },
  dotRed: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.danger, borderWidth: 4, borderColor: colors.border },
  stopName: { fontSize: 18, fontWeight: '800', color: colors.ink },
  stopAddr: { fontSize: 15, color: colors.muted, marginTop: 2 },
  trip: { marginTop: spacing.md, marginLeft: 36, fontSize: 16, fontWeight: '700', color: colors.ink },
  help: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, marginHorizontal: -spacing.md,
    marginBottom: -spacing.md, padding: spacing.md, backgroundColor: colors.powerLight,
  },
  helpIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  helpTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  helpSub: { fontSize: 17, color: colors.muted, marginTop: 2 },
  summaryHead: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.sm },
  summaryTitle: { marginLeft: spacing.sm, fontSize: 20, fontWeight: '800', color: colors.ink },
  fareHead: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  fareTitle: { flex: 1, fontSize: 21, fontWeight: '800', color: colors.ink },
  fareBody: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, borderStyle: 'dashed' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  sumLabel: { flex: 1, fontSize: 16, color: colors.muted },
  sumValue: { fontSize: 16, color: colors.muted, marginLeft: spacing.sm },
  sumBold: { fontSize: 18, fontWeight: '800', color: colors.ink },
  receipt: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, marginHorizontal: -spacing.md,
    marginBottom: -spacing.md, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border,
  },
  receiptText: { marginLeft: spacing.sm, fontSize: 19, fontWeight: '700', color: colors.power },
  note: { flexDirection: 'row', marginTop: spacing.md, paddingHorizontal: 4 },
  noteText: { flex: 1, marginLeft: 8, fontSize: 13, color: colors.muted, lineHeight: 19 },
}));
