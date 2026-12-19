import { exportTablePdf } from '../utils/exportPdf';

export const money = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export function initialsOf(name = '') {
  return (
    String(name)
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  );
}

export function exportCsvFile(filename, headers, rows) {
  const baseName = String(filename || 'YellaRide_Support_Report').replace(/\.(csv|json|pdf)$/i, '');
  const title = baseName
    .replace(/^yellaride[-_]?/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
  exportTablePdf({
    filename: `${baseName}.pdf`,
    title: `Support - ${title || 'Report'}`,
    subtitle: 'YellaRide Customer Support Workspace Export',
    headers,
    rows,
    landscape: headers.length >= 6
  });
}
