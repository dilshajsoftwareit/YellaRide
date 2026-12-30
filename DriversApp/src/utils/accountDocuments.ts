import { KycDocumentRecord, KycDocumentType } from '../types/kyc';
const sections: { title: string; types: KycDocumentType[]; hint: string }[] = [
  { title: 'Aadhaar or PAN', types: ['AADHAAR', 'PAN'], hint: 'Number and card photos' },
  { title: 'Driving licence', types: ['DL'], hint: 'Licence details and both sides' },
  { title: 'Registration certificate (RC)', types: ['RC'], hint: 'Front and back photos' },
  {
    title: 'Vehicle information',
    types: ['VEHICLE', 'PHOTOS'],
    hint: 'Vehicle details, year and photos',
  },
];
export function accountDocuments(documents: KycDocumentRecord[]) {
  const optional = ([['FITNESS', 'Fitness Certificate'], ['INSURANCE', 'Insurance Certificate'], ['PUC', 'PUC Certificate'], ['PERMIT', 'Vehicle Permit']] as const).filter(([type]) => documents.some(d => d.type === type)).map(([type, title]) => ({title, types: [type] as KycDocumentType[], hint: 'Optional vehicle document'}));
  return [...sections, ...optional].map(({ title, types, hint }) => {
    const matches = types.flatMap((type) => documents.filter((d) => d.type === type));
    const doc =
      matches.find((d) => d.status === 'FAILED' || d.status === 'EXPIRED') ??
      matches
        .filter((d) => d.status === 'RE_SUBMITTED')
        .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))[0] ??
      matches.find((d) => d.status === 'NEEDS_REVIEW') ??
      matches.sort((a, b) =>
        (b.uploaded_files?.uploaded_at ?? '').localeCompare(a.uploaded_files?.uploaded_at ?? ''),
      )[0];
    return { title, hint, type: doc?.type ?? types[0], doc };
  });
}
