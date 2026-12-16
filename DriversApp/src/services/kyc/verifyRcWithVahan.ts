import { secureStorage } from '../storage/secureStorage';
import { kycService, isMockKycProvider } from '.';
export type RcDetails = Record<string, string>;
export interface RcVerification {
  status: 'verified' | 'mismatch' | 'unavailable';
  source: 'demo' | 'government';
  rows: { key: string; entered: string; government: string; match: boolean }[];
  message?: string;
}
// This URL must point to our authenticated backend, never directly to a licensed provider.
// Provider credentials and government access agreements belong on the backend only.
export async function verifyRcWithVahan(details: RcDetails): Promise<RcVerification> {
  const endpoint = process.env.EXPO_PUBLIC_VAHAN_BACKEND_URL;
  const normalize = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  try {
    let record: RcDetails;
    let source: RcVerification['source'];
    if (endpoint) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const rawTokens = await secureStorage.getItem('yellaride_auth_tokens');
        const tokens = rawTokens ? (JSON.parse(rawTokens) as { accessToken?: string }) : null;
        if (!tokens?.accessToken)
          throw Error('Sign in again before verifying registration records.');
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokens.accessToken}`,
          },
          body: JSON.stringify(details),
          signal: controller.signal,
        });
        if (!response.ok) throw Error('Government verification is temporarily unavailable.');
        const json: unknown = await response.json();
        if (
          !json ||
          typeof json !== 'object' ||
          !('record' in json) ||
          !json.record ||
          typeof json.record !== 'object'
        )
          throw Error('Invalid response.');
        record = json.record as RcDetails;
        source = 'government';
      } finally {
        clearTimeout(timer);
      }
    } else if (isMockKycProvider() && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false') {
      const demo = await kycService.vahanLookup({ regNo: details.reg_no });
      record = {
        reg_no: demo.reg_no,
        variant: 'Tour S',
        colour: 'White',
        registration_date: '2022-01-15',
        rc_status: demo.rc_status,
        make: demo.make,
        model: demo.model,
        fuel: demo.fuel,
        year: String(demo.year),
        owner_name: demo.owner_name ?? '',
        chassis_partial: demo.chassis_partial,
        engine_partial: demo.engine_partial,
        fitness_exp: demo.fitness_exp,
        insurance_exp: demo.insurance_exp,
      };
      source = 'demo';
    } else throw Error('Verification is not configured. Retry later or submit for manual review.');
    const keys = [
      'reg_no',
      'owner_name',
      'make',
      'model',
      'variant',
      'colour',
      'registration_date',
      'year',
      'fuel',
      'chassis_partial',
      'engine_partial',
    ];
    if (keys.some((k) => typeof record[k] !== 'string' || !record[k]))
      throw Error('The record is incomplete. Submit for manual review.');
    for (const key of ['chassis_partial', 'engine_partial'])
      record[key] = normalize(record[key]).slice(-5);
    const rows = keys.map((key) => ({
      key,
      entered: details[key] ?? '',
      government: record[key],
      match: normalize(details[key] ?? '') === normalize(record[key]),
    }));
    if (record.rc_status !== 'ACTIVE')
      rows.push({
        key: 'Registration status',
        entered: 'ACTIVE',
        government: record.rc_status ?? 'UNKNOWN',
        match: false,
      });
    return { status: rows.every((r) => r.match) ? 'verified' : 'mismatch', source, rows };
  } catch (e) {
    return {
      status: 'unavailable',
      source: endpoint ? 'government' : 'demo',
      rows: [],
      message: e instanceof Error ? e.message : 'Service unavailable. Please retry.',
    };
  }
}
