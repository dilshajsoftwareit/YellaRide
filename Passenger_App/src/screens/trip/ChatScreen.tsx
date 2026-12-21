import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState, type ElementRef } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  getMessages, addMessage, getDriverReply, QUICK_REPLIES, type ChatMessage,
} from '../../services/chat';
import { formatTime } from '../../services/scheduled';
import { callDriver } from '../../utils/callDriver';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

export default function ChatScreen({ navigation, route }: Props) {
  useAppTheme();
  const { rideId, driver } = route.params;
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ElementRef<typeof ScrollView>>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(0); // replies still on the way

  useEffect(() => {
    getMessages(rideId).then(setMessages);
  }, [rideId]);

  const send = async (value: string) => {
    const message = value.trim();
    if (!message) return;
    setText('');
    try {
      setMessages(await addMessage(rideId, 'me', message));
      setWaiting((n) => n + 1);
      try {
        setMessages(await getDriverReply(rideId, message));
      } finally {
        setWaiting((n) => n - 1);
      }
    } catch (e) {
      localizedAlert('Message not sent', 'Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView style={styles().container} behavior="padding">
      <View style={[styles().header, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles().iconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <View style={styles().headerText}>
          <Text style={styles().name} numberOfLines={1} translate={false}>{driver.name}</Text>
          <Text style={styles().muted} translate={false}>{driver.vehicleModel} {'\u00B7'} {driver.plate}</Text>
        </View>
        <Pressable
          style={[styles().iconBtn, styles().callBtn]}
          onPress={() => callDriver(driver)}
          accessibilityLabel="Call driver"
        >
          <Ionicons name="call-outline" size={22} color={colors.power} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles().list}
        contentContainerStyle={styles().listContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        <Text style={styles().note}>Demo chat. Replies are samples and your driver does not receive these messages.</Text>
        {messages.map((m) => {
          const mine = m.from === 'me';
          return (
            <View key={m.id} style={[styles().bubble, mine ? styles().mine : styles().theirs]}>
              <Text style={[styles().message, mine && styles().mineText]}>{m.text}</Text>
              <Text style={[styles().time, mine && styles().mineText]}>{formatTime(m.at)}</Text>
            </View>
          );
        })}
        {waiting > 0 && <Text style={styles().typing} translate={false}>{driver.name.split(' ')[0]} is typing...</Text>}
      </ScrollView>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles().quickRow}
        >
          {QUICK_REPLIES.map((q) => (
            <Pressable key={q} style={styles().chip} onPress={() => send(q)}>
              <Text style={styles().chipText}>{q}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={[styles().inputRow, { paddingBottom: insets.bottom + 10 }]}>
          <TextInput keyboardAppearance={colors.scheme}
            style={styles().input}
            value={text}
            onChangeText={setText}
            placeholder="Type a message"
            placeholderTextColor={colors.muted}
            maxLength={300}
            multiline
          />
          <Pressable
            style={[styles().send, !text.trim() && styles().sendOff]}
            onPress={() => send(text)}
            disabled={!text.trim()}
            accessibilityLabel="Send message"
          >
            <Ionicons name="send" size={20} color={colors.white} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingBottom: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  callBtn: { backgroundColor: colors.powerLight },
  headerText: { flex: 1, marginHorizontal: spacing.sm },
  name: { fontSize: 17, fontWeight: '800', color: colors.ink },
  muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
  list: { flex: 1 },
  listContent: { padding: spacing.md },
  note: { fontSize: 12, color: colors.muted, textAlign: 'center', marginBottom: spacing.md },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, marginBottom: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.power, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.powerLight, borderBottomLeftRadius: 4 },
  message: { fontSize: 15, color: colors.ink },
  time: { fontSize: 10, color: colors.muted, marginTop: 4, alignSelf: 'flex-end' },
  mineText: { color: colors.white },
  typing: { fontSize: 13, color: colors.muted, fontStyle: 'italic' },
  quickRow: { paddingHorizontal: spacing.md, paddingVertical: 8 },
  chip: {
    minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, marginRight: 8,
    borderRadius: 19, borderWidth: 1.5, borderColor: colors.border,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.md },
  input: {
    flex: 1, minHeight: 48, maxHeight: 110, paddingHorizontal: spacing.md, paddingVertical: 12,
    borderRadius: radius.card, backgroundColor: colors.powerLight, fontSize: 15, color: colors.ink,
  },
  send: {
    width: 48, height: 48, borderRadius: 24, marginLeft: spacing.sm, backgroundColor: colors.power,
    alignItems: 'center', justifyContent: 'center',
  },
  sendOff: { backgroundColor: colors.disabledSurface },
}));