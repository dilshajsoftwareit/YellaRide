export function nationalPhone(value?: string | null): string {
  const match = /^(?:\+?91)?([6-9]\d{9})$/.exec(value?.replace(/[\s()-]/g, '') ?? '');
  return match?.[1] ?? '';
}

export function verifiedPhone(value?: string | null): string {
  const local = nationalPhone(value);
  return local ? '+91' + local : '';
}
