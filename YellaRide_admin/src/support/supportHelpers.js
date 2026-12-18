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
  const escapeCell = cell => `"${String(cell ?? '').replaceAll('"', '""')}"`;
  const csv = [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
