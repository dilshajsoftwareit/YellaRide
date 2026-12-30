// Proposed multipart contract: metadata JSON plus file parts keyed by their metadata path.
// Enable only after the backend team confirms this exact contract.
export function manualUploadBody(payload: unknown, enabled = process.env.EXPO_PUBLIC_KYC_MULTIPART === 'true'): unknown {
  const files: { key: string; uri: string }[] = [];
  function walk(value: unknown, path: string): unknown {
    if (typeof value === 'string' && /^(file|content):\/\//i.test(value)) {
      files.push({ key: path, uri: value });
      return 'multipart:' + path;
    }
    if (Array.isArray(value)) return value.map((v, i) => walk(v, path + '.' + i));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, walk(v, path ? path + '.' + k : k)]));
    return value;
  }
  const metadata = walk(payload, '');
  if (!files.length) return payload;
  if (!enabled) throw new Error('KYC_FILE_UPLOAD_NOT_CONFIGURED');
  const form = new FormData();
  form.append('metadata', JSON.stringify(metadata));
  for (const {key, uri} of files) {
    const ext = /\.(pdf|png|jpe?g)(?:$|\?)/i.exec(uri)?.[1]?.toLowerCase() ?? 'jpg';
    form.append(key, {uri, name: key + '.' + ext, type: ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : 'image/jpeg'} as unknown as Blob);
  }
  return form;
}

export async function checkedManualUploadBody(payload: unknown): Promise<unknown> {
  const body = manualUploadBody(payload);
  if (body instanceof FormData) {
    const fs = await import('expo-file-system/legacy');
    async function check(value: unknown): Promise<void> {
      if (typeof value === 'string' && /^(file|content):\/\//i.test(value)) {
        const info = await fs.getInfoAsync(value);
        if (!info.exists || info.isDirectory || info.size <= 0 || info.size > 10 * 1024 * 1024) throw new Error('A document is missing or unreadable. Attach it again.');
      } else if (value && typeof value === 'object') await Promise.all(Object.values(value).map(check));
    }
    await check(payload);
  }
  return body;
}
