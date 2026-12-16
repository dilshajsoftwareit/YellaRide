import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  Icon,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  StatusChip,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { FAQ_CATEGORIES, FAQ_ITEMS, FaqCategoryId, filterFaqItems } from '../../data/faqs';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { Ticket } from '../../types';
import { formatShortDate } from '../../utils/format';

type Props = NativeStackScreenProps<AccountStackParamList, 'Support'>;

export function SupportScreen({ navigation }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();

  const showToast = useAppStore((s) => s.showToast);
  const faqFeedback = useAppStore((s) => s.faqFeedback);
  const setFaqFeedback = useAppStore((s) => s.setFaqFeedback);

  const [selectedCategory, setSelectedCategory] = useState<FaqCategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);
  const [showTicketSection, setShowTicketSection] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    void apiService.support
      .getTickets()
      .then((data) => {
        if (mountedRef.current) setTickets(data);
      })
      .catch((err) => {
        if (mountedRef.current) {
          setTicketsError(err instanceof Error ? err.message : t('system.genericErrorBody'));
        }
      });
    return () => {
      mountedRef.current = false;
    };
  }, [t]);

  const filteredFaqs = useMemo(
    () =>
      filterFaqItems({
        items: FAQ_ITEMS,
        category: selectedCategory,
        query: searchQuery,
        translate: (key, params) => (params ? t(key, params) : t(key)),
      }),
    [selectedCategory, searchQuery, t],
  );

  const handleCreateTicket = async () => {
    if (!subject.trim() || !message.trim()) {
      showToast(t('faqs.ticketValidationError'), 'warning');
      return;
    }
    setLoading(true);
    try {
      const created = await apiService.support.createTicket(
        subject.trim(),
        'General',
        message.trim(),
      );
      setTickets((prev) => [created, ...prev]);
      setSubject('');
      setMessage('');
      showToast(t('faqs.ticketCreatedToast'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('system.genericErrorBody'), 'danger');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('account.support')} onBack={() => safeGoBack(navigation, 'Account')} />}
    >
      <SectionHeader title={t('account.faqTitle')} />

      <TextField
        label={t('faqs.searchLabel')}
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={t('faqs.searchPlaceholder')}
        leftIcon="Search"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: spacing.sm }}
        contentContainerStyle={{ gap: spacing.xs, paddingRight: spacing.sm }}
      >
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={t('faqs.allCategories')}
          accessibilityState={{ selected: selectedCategory === 'all' }}
          onPress={() => setSelectedCategory('all')}
          style={[
            styles.categoryChip,
            {
              minHeight: layout.hitTargetMin,
              borderRadius: radii.md,
              backgroundColor: selectedCategory === 'all' ? colors.primary : colors.surfaceTinted,
              borderColor: selectedCategory === 'all' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.caption,
              { color: selectedCategory === 'all' ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
            ]}
          >
            {t('faqs.allCategories')}
          </Text>
        </Pressable>

        {FAQ_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          const label = t(cat.labelKey);
          return (
            <Pressable
              key={cat.id}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: active }}
              onPress={() => setSelectedCategory(cat.id)}
              style={[
                styles.categoryChip,
                {
                  minHeight: layout.hitTargetMin,
                  borderRadius: radii.md,
                  backgroundColor: active ? colors.primary : colors.surfaceTinted,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[
                  typography.caption,
                  { color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filteredFaqs.length === 0 ? (
        <EmptyState
          icon="Search"
          title={t('faqs.noMatchTitle')}
          body={t('faqs.noMatchBody')}
          actionLabel={t('faqs.clearSearch')}
          onAction={() => {
            setSearchQuery('');
            setSelectedCategory('all');
          }}
        />
      ) : (
        <Card style={{ marginBottom: spacing.md, paddingVertical: spacing.xs }}>
          {filteredFaqs.map((faq, idx) => {
            const expanded = openFaqId === faq.id;
            const isLast = idx === filteredFaqs.length - 1;
            const currentVote = faqFeedback[faq.id];
            return (
              <View
                key={faq.id}
                style={{
                  borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={faq.question}
                  accessibilityState={{ expanded }}
                  onPress={() => setOpenFaqId(expanded ? null : faq.id)}
                  style={[styles.faqTrigger, { minHeight: layout.hitTargetMin }]}
                >
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                  >
                    {faq.question}
                  </Text>
                  <Icon
                    name={expanded ? 'ChevronDown' : 'ChevronRight'}
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
                {expanded ? (
                  <FadeUp distance={8} style={{ paddingBottom: spacing.sm, gap: spacing.xs }}>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                      style={[typography.body, { color: colors.textSecondary }]}
                    >
                      {faq.answer}
                    </Text>

                    <View style={[styles.helpfulRow, { gap: spacing.xs }]}>
                      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
                        {t('faqs.helpfulPrompt')}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${faq.question} ${t('faqs.helpfulYes')}`}
                        accessibilityState={{ selected: currentVote === 'helpful' }}
                        onPress={() => {
                          void Haptics.selectionAsync().catch(() => undefined);
                          setFaqFeedback(faq.id, 'helpful');
                          showToast(t('faqs.feedbackSaved'), 'info');
                        }}
                        style={[
                          styles.voteBtn,
                          {
                            minHeight: layout.hitTargetMin,
                            borderRadius: radii.md,
                            backgroundColor: currentVote === 'helpful' ? colors.primarySoft : colors.glassTile,
                            borderColor: currentVote === 'helpful' ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                          style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}
                        >
                          {t('faqs.helpfulYes')}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${faq.question} ${t('faqs.helpfulNo')}`}
                        accessibilityState={{ selected: currentVote === 'not_helpful' }}
                        onPress={() => {
                          void Haptics.selectionAsync().catch(() => undefined);
                          setFaqFeedback(faq.id, 'not_helpful');
                          showToast(t('faqs.feedbackSaved'), 'info');
                        }}
                        style={[
                          styles.voteBtn,
                          {
                            minHeight: layout.hitTargetMin,
                            borderRadius: radii.md,
                            backgroundColor: currentVote === 'not_helpful' ? colors.warningSoft : colors.glassTile,
                            borderColor: currentVote === 'not_helpful' ? colors.warning : colors.border,
                          },
                        ]}
                      >
                        <Text
                          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                          style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}
                        >
                          {t('faqs.helpfulNo')}
                        </Text>
                      </Pressable>
                    </View>
                  </FadeUp>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}

      <AppButton
        label={t('faqs.contactSupportCta')}
        variant="secondary"
        icon="HelpCircle"
        onPress={() => setShowTicketSection((prev) => !prev)}
        style={{ marginBottom: spacing.md }}
      />

      {showTicketSection || tickets.length > 0 ? (
        <>
          <SectionHeader title={t('account.raiseTicket')} />
          <Card style={{ marginBottom: spacing.md }}>
            <TextField
              label={t('faqs.ticketSubjectLabel')}
              placeholder={t('faqs.ticketSubjectPlaceholder')}
              value={subject}
              onChangeText={setSubject}
            />
            <TextField
              label={t('faqs.ticketMessageLabel')}
              placeholder={t('faqs.ticketMessagePlaceholder')}
              value={message}
              onChangeText={setMessage}
              multiline
            />
            <AppButton
              label={t('common.submit')}
              variant="primary"
              icon="Send"
              loading={loading}
              onPress={() => void handleCreateTicket()}
            />
          </Card>
        </>
      ) : null}

      <SectionHeader title={t('account.yourTickets')} />
      {ticketsError ? (
        <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.danger }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.danger }]}>
            {ticketsError}
          </Text>
        </Card>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon="HelpCircle"
          title={t('faqs.noTicketsTitle')}
          body={t('faqs.noTicketsBody')}
        />
      ) : (
        <Card style={{ gap: spacing.xs }}>
          {tickets.map((tkt, idx) => (
            <ListRow
              key={tkt.id}
              title={tkt.subject}
              subtitle={`${tkt.category} • ${formatShortDate(tkt.updatedAt)}`}
              icon="MessageSquare"
              hideDivider={idx === tickets.length - 1}
              right={
                <StatusChip
                  label={tkt.status.replace('_', ' ').toUpperCase()}
                  tone={tkt.status === 'resolved' ? 'online' : 'warning'}
                />
              }
              onPress={() => navigation.navigate('TicketDetail', { ticketId: tkt.id })}
            />
          ))}
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  categoryChip: {
    paddingHorizontal: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  faqTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  helpfulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  voteBtn: {
    paddingHorizontal: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});