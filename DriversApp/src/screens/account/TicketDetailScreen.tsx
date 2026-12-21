import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { IconButton, ScreenContainer, ScreenHeader, StatusChip } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { Ticket } from '../../types';
import { formatTimeOnly } from '../../utils/format';

type Props = NativeStackScreenProps<AccountStackParamList, 'TicketDetail'>;

export function TicketDetailScreen({ navigation, route }: Props) {
  const ui = useUiText();
  useHardwareBackFallback(navigation, 'Support');
  const { ticketId } = route.params;
  const { colors, layout, radii, spacing, typography } = useTheme();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [reply, setReply] = useState('');

  useEffect(() => {
    void apiService.support.getTickets().then((all) => {
      setTicket(all.find((t) => t.id === ticketId) ?? null);
    });
  }, [ticketId]);

  const handleSend = async () => {
    const clean = reply.trim();
    if (!clean || !ticket) return;
    setReply('');
    const updated = await apiService.support.replyTicket(ticket.id, clean);
    setTicket(updated);
  };

  return (
    <ScreenContainer
      scroll={false}
      header={
        <ScreenHeader
          title={ticket?.subject ?? 'Ticket'}
          onBack={() => safeGoBack(navigation, 'Support')}
          right={
            ticket ? <StatusChip label={ticket.status.toUpperCase()} tone="warning" /> : undefined
          }
        />
      }
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: spacing.xs, paddingBottom: spacing.md }}
      >
        {ticket?.messages.map((msg) => {
          const isDriver = msg.sender === 'driver';
          return (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                {
                  alignSelf: isDriver ? 'flex-end' : 'flex-start',
                  backgroundColor: isDriver ? colors.primary : colors.glassTile,
                  borderColor: isDriver ? colors.primary : colors.glassBorder,
                  borderRadius: radii.lg,
                  padding: spacing.sm,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[
                  typography.body,
                  { color: isDriver ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {msg.text}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[
                  typography.caption,
                  {
                    color: isDriver ? colors.onPrimary : colors.textMuted,
                    opacity: isDriver ? 0.8 : 1,
                    marginTop: 4,
                  },
                ]}
              >
                {formatTimeOnly(msg.createdAt)}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.composer, { gap: spacing.xs }]}>
        <TextInput
          accessibilityLabel={ui("Ticket reply input")}
          placeholder={ui("Reply to support...")}
          placeholderTextColor={colors.textMuted}
          value={reply}
          onChangeText={setReply}
          style={[
            styles.input,
            typography.body,
            {
              minHeight: layout.hitTargetMin,
              backgroundColor: colors.glassTile,
              borderColor: colors.glassBorder,
              borderRadius: radii.lg,
              color: colors.textPrimary,
              paddingHorizontal: spacing.sm,
            },
          ]}
        />
        <IconButton
          icon="Send"
          variant="tinted"
          accessibilityLabel={ui("Send reply")}
          onPress={() => void handleSend()}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '82%',
    borderWidth: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
  },
});
