import { Share } from 'react-native';

import { LedgerEntry, TaxDocument, WalletStatement } from '../mock/wallet/types';
import { DriverExpense } from '../types';
import { formatPaise } from './format';
import { formatIstDateTime, getIndiaDateParts, getIndiaDayKey } from './istDate';

export type StatementPeriodChoice = 'THIS_MONTH' | 'LAST_MONTH' | 'FY' | 'CUSTOM';

export interface ExportArtifactResult {
  ok: boolean;
  cancelled?: boolean;
  filename: string;
  byteLength: number;
  method: 'FILE' | 'SHARE_SHEET' | 'UNAVAILABLE';
  filePath?: string;
  error?: string;
}

function escapeCsvCell(value: string): string {
  const needsQuotes = /[",\r\n]/.test(value);
  const safe = value.replace(/"/g, '""');
  return needsQuotes ? `"${safe}"` : safe;
}

function escapePdfText(value: string): string {
  // Helvetica Type1 is WinAnsi/ASCII-safe: replace rupee glyph with 'Rs.' for clean rendering in any PDF reader
  return value
    .replace(/₹/g, 'Rs.')
    .replace(/–/g, '-')
    .replace(/—/g, '-')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

export function filterLedgerByPeriod(
  ledgerNewestFirst: LedgerEntry[],
  periodChoice: StatementPeriodChoice,
  customStart?: string,
  customEnd?: string,
  now = new Date(),
): LedgerEntry[] {
  const chrono = [...ledgerNewestFirst].reverse();
  const { year, month } = getIndiaDateParts(now);

  if (periodChoice === 'THIS_MONTH') {
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    return chrono.filter((e) => getIndiaDayKey(e.createdAt).startsWith(prefix));
  }

  if (periodChoice === 'LAST_MONTH') {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prefix = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    return chrono.filter((e) => getIndiaDayKey(e.createdAt).startsWith(prefix));
  }

  if (periodChoice === 'CUSTOM') {
    return chrono.filter((e) => {
      const dayKey = getIndiaDayKey(e.createdAt);
      if (customStart && dayKey < customStart) return false;
      if (customEnd && dayKey > customEnd) return false;
      return true;
    });
  }

  // Indian Financial Year: April 1 to March 31
  const fyStartYear = month >= 4 ? year : year - 1;
  const fyStartKey = `${fyStartYear}-04-01`;
  const fyEndKey = `${fyStartYear + 1}-03-31`;
  return chrono.filter((e) => {
    const dayKey = getIndiaDayKey(e.createdAt);
    return dayKey >= fyStartKey && dayKey <= fyEndKey;
  });
}

export function buildStatementCsv(input: {
  statement: WalletStatement;
  entries: LedgerEntry[];
  driverName: string;
}): string {
  const header = 'IST Date,Title,Category,Amount (INR),Balance After (INR),Reference';
  const rows = input.entries.map((entry) =>
    [
      getIndiaDayKey(entry.createdAt),
      entry.title,
      entry.bucket,
      (entry.overallDeltaPaise / 100).toFixed(2),
      (entry.overallBalanceAfterPaise / 100).toFixed(2),
      entry.referenceId,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  const summary = [
    `Statement,${escapeCsvCell(input.statement.label)}`,
    `Driver,${escapeCsvCell(input.driverName || 'Partner')}`,
    `Period,${escapeCsvCell(`${input.statement.startDate} to ${input.statement.endDate}`)}`,
    `Opening Balance,${(input.statement.openingBalancePaise / 100).toFixed(2)}`,
    `Total Credits,${(input.statement.totalCreditsPaise / 100).toFixed(2)}`,
    `Total Debits,${(input.statement.totalDebitsPaise / 100).toFixed(2)}`,
    `Closing Balance,${(input.statement.closingBalancePaise / 100).toFixed(2)}`,
    `Reconciled,${input.statement.reconciled ? 'YES' : 'NO'}`,
    '',
  ];

  return [...summary, header, ...rows].join('\n');
}

export function buildExpensesCsv(input: {
  expenses: DriverExpense[];
  periodLabel: string;
  driverName: string;
}): string {
  const totalPaise = input.expenses.reduce((s, e) => s + e.amountPaise, 0);
  const summary = [
    `Expense Report,${escapeCsvCell(input.periodLabel)}`,
    `Driver,${escapeCsvCell(input.driverName || 'Partner')}`,
    `Total Entries,${input.expenses.length}`,
    `Total Spent (INR),${(totalPaise / 100).toFixed(2)}`,
    '',
  ];
  const header = 'IST Date,Category,Payment Mode,Amount (INR),Recurring,Note';
  const rows = input.expenses.map((exp) =>
    [
      exp.dateKey,
      exp.category,
      exp.paymentMode.toUpperCase(),
      (exp.amountPaise / 100).toFixed(2),
      exp.recurring,
      exp.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [...summary, header, ...rows].join('\n');
}

export function buildExpensesSummaryText(input: {
  expenses: DriverExpense[];
  periodLabel: string;
  driverName: string;
}): string {
  const totalPaise = input.expenses.reduce((s, e) => s + e.amountPaise, 0);
  const lines = [
    `YellaRide Driver Expense Summary (${input.periodLabel})`,
    `Partner: ${input.driverName || 'Partner'}`,
    `Entries: ${input.expenses.length} | Total Spent: ${formatPaise(totalPaise)}`,
    '----------------------------------------',
    ...input.expenses.slice(0, 25).map(
      (exp) =>
        `${exp.dateKey} | ${exp.category} | ${formatPaise(exp.amountPaise)} | ${exp.paymentMode.toUpperCase()}${exp.note ? ` (${exp.note})` : ''}`,
    ),
  ];
  if (input.expenses.length > 25) {
    lines.push(`...and ${input.expenses.length - 25} more entries.`);
  }
  return lines.join('\n');
}

function renderLinesAsPdf14(lines: string[]): string {
  const safeLines = lines.slice(0, 42);
  const ops: string[] = ['BT', '/F1 11 Tf', '48 790 Td', '16 TL'];
  safeLines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      ops.push('/F1 14 Tf');
      ops.push(`(${escaped}) Tj`);
      ops.push('/F1 10 Tf');
      ops.push('T*');
    } else {
      ops.push(`(${escaped}) Tj T*`);
    }
  });
  ops.push('ET');
  const streamContent = `${ops.join('\n')}\n`;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefOffset = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return body + xref + trailer;
}

export function buildStatementPdfDocument(input: {
  statement: WalletStatement;
  entries: LedgerEntry[];
  driverName: string;
}): string {
  const lines: string[] = [
    `YellaRide Driver Statement - ${input.statement.label}`,
    `Partner: ${input.driverName || 'Partner'} | Period: ${input.statement.startDate} to ${input.statement.endDate}`,
    `Opening: ${formatPaise(input.statement.openingBalancePaise)} | Closing: ${formatPaise(input.statement.closingBalancePaise)}`,
    `Credits: +${formatPaise(input.statement.totalCreditsPaise)} | Debits: -${formatPaise(input.statement.totalDebitsPaise)}`,
    `GST on Commission: ${formatPaise(input.statement.totalGstPaise)} | TDS Deducted: ${formatPaise(input.statement.totalTdsPaise)} | Reconciled: ${input.statement.reconciled ? 'Yes' : 'No'}`,
    '------------------------------------------------------------------------',
    'Date (IST)   | Title                     | Amount         | Ref',
  ];

  input.entries.slice(0, 30).forEach((entry) => {
    const day = getIndiaDayKey(entry.createdAt);
    const title = entry.title.slice(0, 24).padEnd(24, ' ');
    const amt = formatPaise(entry.overallDeltaPaise, { signed: true }).padStart(13, ' ');
    lines.push(`${day} | ${title} | ${amt} | ${entry.referenceId}`);
  });

  if (input.entries.length === 0) {
    lines.push('No ledger entries recorded in this period.');
  }

  return renderLinesAsPdf14(lines);
}

export function buildTaxDocPdfDocument(doc: TaxDocument, driverName: string): string {
  const lines = [
    doc.title,
    `Reference: ${doc.documentRef} | Period: ${doc.periodLabel}`,
    `Partner: ${driverName || 'Partner'} | Amount: ${formatPaise(doc.amountPaise)}`,
    `Issued: ${formatIstDateTime(doc.issuedAt)}`,
    '------------------------------------------------------------------------',
    ...doc.summaryLines,
  ];
  return renderLinesAsPdf14(lines);
}

export function buildReceiptShareText(entry: LedgerEntry): string {
  const lines = [
    `YellaRide Wallet Receipt`,
    `${entry.title}`,
    `Amount: ${formatPaise(entry.overallDeltaPaise, { signed: true })}`,
    `Status: ${entry.status}`,
    `Reference: ${entry.referenceId}`,
    `Date (IST): ${formatIstDateTime(entry.createdAt)}`,
  ];
  if (entry.breakdown) {
    lines.push(
      `Gross Fare: ${formatPaise(entry.breakdown.farePaise)}`,
      `Commission (${entry.breakdown.commissionPct}%): -${formatPaise(entry.breakdown.commissionPaise)}`,
      `GST (${entry.breakdown.gstPct}%): -${formatPaise(entry.breakdown.gstPaise)}`,
      `TDS (${entry.breakdown.tdsPct}%): -${formatPaise(entry.breakdown.tdsPaise)}`,
      `Net: ${formatPaise(entry.breakdown.netPaise)}`,
    );
  }
  return lines.join('\n');
}

export interface FileWriterAdapter {
  writeAndVerifyFile: (filename: string, content: string) => Promise<string | null>;
}

/**
 * Exports or shares a generated artifact.
 * Reports `ok: true` ONLY after verifying the written file exists or Share.share completed (`sharedAction`).
 */
export async function exportOrShareContent(input: {
  filename: string;
  content: string;
  title: string;
  fileWriter?: FileWriterAdapter;
}): Promise<ExportArtifactResult> {
  if (!input.content || input.content.trim().length === 0) {
    return {
      ok: false,
      filename: input.filename,
      byteLength: 0,
      method: 'UNAVAILABLE',
      error: 'Generated document is empty.',
    };
  }

  if (input.fileWriter) {
    try {
      const writtenPath = await input.fileWriter.writeAndVerifyFile(input.filename, input.content);
      if (writtenPath) {
        return {
          ok: true,
          filename: input.filename,
          byteLength: input.content.length,
          method: 'FILE',
          filePath: writtenPath,
        };
      }
    } catch {
      // Fall through to Share sheet attempt
    }
  }

  try {
    const res = await Share.share({
      title: input.title,
      message: input.content,
    });
    if (res.action === Share.sharedAction) {
      return {
        ok: true,
        filename: input.filename,
        byteLength: input.content.length,
        method: 'SHARE_SHEET',
      };
    }
    return {
      ok: false,
      cancelled: true,
      filename: input.filename,
      byteLength: input.content.length,
      method: 'SHARE_SHEET',
    };
  } catch (err) {
    return {
      ok: false,
      filename: input.filename,
      byteLength: input.content.length,
      method: 'UNAVAILABLE',
      error: err instanceof Error ? err.message : 'Unable to share or save document.',
    };
  }
}
