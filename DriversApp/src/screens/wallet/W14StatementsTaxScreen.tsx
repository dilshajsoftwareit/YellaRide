import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  ListRow,
  ScreenContainer,
  StatusChip,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import {
  useFirstOpenSkeleton,
  WalletSkeletonList,
} from '../../components/wallet/WalletLoadingAndError';
import { useTheme } from '../../hooks/useTheme';
import { TaxDocument, WalletStatement } from '../../mock/wallet/types';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';
import {
  buildStatementCsv,
  buildStatementPdfDocument,
  buildTaxDocPdfDocument,
  exportOrShareContent,
  filterLedgerByPeriod,
  StatementPeriodChoice,
} from '../../utils/statementExporter';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletStatements'>;

export function W14StatementsTaxScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const { loading } = useFirstOpenSkeleton(380);
  const showToast = useAppStore((s) => s.showToast);

  const driver = useWalletPrototypeStore((s) => s.driver);
  const statements = useWalletPrototypeStore((s) => s.statements);
  const ledger = useWalletPrototypeStore((s) => s.ledger);
  const taxDocs = useWalletPrototypeStore((s) => s.taxDocs);

  const [periodChoice, setPeriodChoice] = useState<StatementPeriodChoice>('THIS_MONTH');
  const [customStart, setCustomStart] = useState(statements[0]?.startDate ?? '');
  const [customEnd, setCustomEnd] = useState(statements[0]?.endDate ?? '');
  const [previewDoc, setPreviewDoc] = useState<TaxDocument | null>(null);
  const [csvPreview, setCsvPreview] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const periodEntries = useMemo(
    () => filterLedgerByPeriod(ledger, periodChoice, customStart, customEnd),
    [customEnd, customStart, ledger, periodChoice],
  );

  const activeStatement: WalletStatement = useMemo(() => {
    const filtered = periodEntries;
    const opening =
      filtered.length > 0
        ? filtered[0].overallBalanceAfterPaise - filtered[0].overallDeltaPaise
        : 0;
    const credits = filtered.reduce(
      (s, e) => s + (e.overallDeltaPaise > 0 ? e.overallDeltaPaise : 0),
      0,
    );
    const debits = filtered.reduce(
      (s, e) => s + (e.overallDeltaPaise < 0 ? -e.overallDeltaPaise : 0),
      0,
    );
    const closing =
      filtered.length > 0 ? filtered[filtered.length - 1].overallBalanceAfterPaise : opening;
    const totalGstPaise = filtered
      .filter((e) => e.type === 'GST')
      .reduce((s, e) => s + Math.abs(e.overallDeltaPaise), 0);
    const totalTdsPaise = filtered
      .filter((e) => e.type === 'TDS')
      .reduce((s, e) => s + Math.abs(e.overallDeltaPaise), 0);

    const periodLabel =
      periodChoice === 'THIS_MONTH'
        ? t('wallet.statements.thisMonth')
        : periodChoice === 'LAST_MONTH'
          ? t('wallet.statements.lastMonth')
          : periodChoice === 'FY'
            ? t('wallet.statements.fullFy')
            : t('wallet.statements.custom');

    return {
      id: `stm_${periodChoice.toLowerCase()}`,
      periodKey: periodChoice,
      label: periodLabel,
      startDate:
        customStart || (filtered[0] ? getIndiaDayKey(filtered[0].createdAt) : getIndiaDayKey()),
      endDate:
        customEnd ||
        (filtered.length > 0
          ? getIndiaDayKey(filtered[filtered.length - 1].createdAt)
          : getIndiaDayKey()),
      openingBalancePaise: opening,
      totalCreditsPaise: credits,
      totalDebitsPaise: debits,
      closingBalancePaise: closing,
      reconciled: opening + credits - debits === closing,
      totalGstPaise,
      totalTdsPaise,
      rideCount: filtered.filter((e) => e.type === 'FARE' || e.type === 'CASH_DEDUCTION').length,
    };
  }, [customEnd, customStart, periodChoice, periodEntries, t]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const pdfBytes = buildStatementPdfDocument({
        statement: activeStatement,
        entries: periodEntries,
        driverName: driver.name,
      });
      const res = await exportOrShareContent({
        filename: `Statement_${activeStatement.periodKey}.pdf`,
        content: pdfBytes,
        title: `${activeStatement.label} (PDF)`,
      });
      if (res.ok) {
        showToast(t('wallet.statements.exportedOk', { label: 'PDF' }), 'success');
      } else if (res.cancelled) {
        showToast(t('wallet.statements.exportCancelled'), 'info');
      } else {
        showToast(res.error ?? t('wallet.statements.exportFailed'), 'danger');
      }
    } catch {
      showToast(t('wallet.statements.exportFailed'), 'danger');
    } finally {
      setExporting(false);
    }
  };

  const handleGenerateCsv = async () => {
    const csv = buildStatementCsv({
      statement: activeStatement,
      entries: periodEntries,
      driverName: driver.name,
    });
    setCsvPreview(csv);
  };

  const handleShareCsv = async () => {
    if (!csvPreview) return;
    setExporting(true);
    try {
      const res = await exportOrShareContent({
        filename: `Statement_${activeStatement.periodKey}.csv`,
        content: csvPreview,
        title: `${activeStatement.label} (CSV)`,
      });
      if (res.ok) {
        showToast(t('wallet.statements.exportedOk', { label: 'CSV' }), 'success');
        setCsvPreview(null);
      } else if (res.cancelled) {
        showToast(t('wallet.statements.exportCancelled'), 'info');
      } else {
        showToast(res.error ?? t('wallet.statements.exportFailed'), 'danger');
      }
    } catch {
      showToast(t('wallet.statements.exportFailed'), 'danger');
    } finally {
      setExporting(false);
    }
  };

  const handleShareTaxDoc = async (doc: TaxDocument) => {
    setExporting(true);
    try {
      const pdf = buildTaxDocPdfDocument(doc, driver.name);
      const res = await exportOrShareContent({
        filename: `${doc.documentRef}.pdf`,
        content: pdf,
        title: doc.title,
      });
      if (res.ok) {
        showToast(t('wallet.statements.exportedOk', { label: doc.documentRef }), 'success');
        setPreviewDoc(null);
      } else if (res.cancelled) {
        showToast(t('wallet.statements.exportCancelled'), 'info');
      } else {
        showToast(res.error ?? t('wallet.statements.exportFailed'), 'danger');
      }
    } catch {
      showToast(t('wallet.statements.exportFailed'), 'danger');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.statements.title')}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
    >
      {loading ? (
        <WalletSkeletonList rows={4} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <Card style={{ gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
            >
              {t('wallet.statements.selectPeriod')}
            </Text>
            <View style={styles.chipRow}>
              {[
                { key: 'THIS_MONTH' as const, label: t('wallet.statements.thisMonth') },
                { key: 'LAST_MONTH' as const, label: t('wallet.statements.lastMonth') },
                { key: 'FY' as const, label: t('wallet.statements.fullFy') },
                { key: 'CUSTOM' as const, label: t('wallet.statements.custom') },
              ].map((p) => {
                const active = periodChoice === p.key;
                return (
                  <Pressable
                    key={p.key}
                    accessibilityRole="radio"
                    accessibilityLabel={p.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => setPeriodChoice(p.key)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radii.pill,
                        borderColor: active ? colors.primary : colors.glassBorder,
                        backgroundColor: active ? colors.primarySoft : colors.glassTile,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? colors.primary : colors.textPrimary,
                        fontWeight: '700',
                        fontSize: 12,
                      }}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {periodChoice === 'CUSTOM' ? (
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
                <View style={{ flex: 1 }}>
                  <TextField
                    label={t('wallet.statements.fromDate')}
                    value={customStart}
                    onChangeText={setCustomStart}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    label={t('wallet.statements.toDate')}
                    value={customEnd}
                    onChangeText={setCustomEnd}
                  />
                </View>
              </View>
            ) : null}
          </Card>

          <Card hero style={{ gap: spacing.xs }}>
            <View style={styles.rowBetween}>
              <Text style={[typography.subtitle, { color: colors.textPrimary }]}>
                {activeStatement.label}
              </Text>
              <StatusChip
                label={
                  activeStatement.reconciled
                    ? t('wallet.statements.reconciled')
                    : t('wallet.statements.mismatch')
                }
                tone={activeStatement.reconciled ? 'online' : 'danger'}
              />
            </View>
            <ListRow
              title={t('wallet.statements.openingBalance')}
              right={
                <Text style={typography.bodyStrong}>
                  {formatPaise(activeStatement.openingBalancePaise)}
                </Text>
              }
            />
            <ListRow
              title={t('wallet.statements.totalCredits')}
              right={
                <Text style={[typography.bodyStrong, { color: colors.online }]}>
                  +{formatPaise(activeStatement.totalCreditsPaise)}
                </Text>
              }
            />
            <ListRow
              title={t('wallet.statements.totalDebits')}
              right={
                <Text style={[typography.bodyStrong, { color: colors.danger }]}>
                  -{formatPaise(activeStatement.totalDebitsPaise)}
                </Text>
              }
            />
            <ListRow
              title={t('wallet.statements.closingBalance')}
              right={
                <Text style={[typography.title, { color: colors.primary }]}>
                  {formatPaise(activeStatement.closingBalancePaise)}
                </Text>
              }
            />
            <ListRow
              title={t('wallet.statements.totalGst')}
              right={
                <Text style={typography.bodyStrong}>
                  {formatPaise(activeStatement.totalGstPaise)}
                </Text>
              }
            />
            <ListRow
              title={t('wallet.statements.totalTds')}
              hideDivider
              right={
                <Text style={typography.bodyStrong}>
                  {formatPaise(activeStatement.totalTdsPaise)}
                </Text>
              }
            />

            <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
              <AppButton
                label={t('wallet.statements.downloadPdf')}
                variant="primary"
                icon="FileText"
                loading={exporting}
                style={{ flex: 1 }}
                onPress={() => void handleExportPdf()}
              />
              <AppButton
                label={t('wallet.statements.downloadCsv')}
                variant="secondary"
                icon="Upload"
                disabled={exporting}
                style={{ flex: 1 }}
                onPress={() => void handleGenerateCsv()}
              />
            </View>
          </Card>

          <Card style={{ gap: spacing.xs }}>
            <Text style={[typography.subtitle, { color: colors.textPrimary }]}>
              {t('wallet.statements.taxDocsTitle')}
            </Text>
            {taxDocs.map((doc, idx) => (
              <ListRow
                key={doc.id}
                title={doc.title}
                subtitle={`${doc.documentRef} • ${formatPaise(doc.amountPaise)}`}
                icon="FileCheck"
                iconTone="primary"
                hideDivider={idx === taxDocs.length - 1}
                onPress={() => setPreviewDoc(doc)}
              />
            ))}
          </Card>
        </View>
      )}

      <BottomSheet visible={previewDoc !== null} onClose={() => setPreviewDoc(null)}>
        {previewDoc ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={[typography.title, { color: colors.textPrimary }]}>
              {previewDoc.title}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {previewDoc.documentRef}
            </Text>
            <Card tinted style={{ gap: 6 }}>
              {previewDoc.summaryLines.map((line) => (
                <Text
                  key={line}
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.body, { color: colors.textPrimary }]}
                >
                  • {line}
                </Text>
              ))}
            </Card>
            <AppButton
              label={t('wallet.statements.shareTaxPdf')}
              variant="primary"
              loading={exporting}
              onPress={() => void handleShareTaxDoc(previewDoc)}
            />
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={csvPreview !== null} onClose={() => setCsvPreview(null)}>
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>
            {t('wallet.statements.csvPreviewTitle')}
          </Text>
          <Card tinted>
            <Text style={[typography.caption, { color: colors.textPrimary }]}>{csvPreview}</Text>
          </Card>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <AppButton
              label={t('wallet.statements.shareCsvSheet')}
              variant="primary"
              icon="Share2"
              loading={exporting}
              style={{ flex: 1 }}
              onPress={() => void handleShareCsv()}
            />
            <AppButton
              label={t('common.close')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setCsvPreview(null)}
            />
          </View>
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
