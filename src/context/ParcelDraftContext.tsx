import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { emptyParcelDraft, type ParcelDraft } from '../types/parcelDraft';

type ParcelDraftContextValue = { draft: ParcelDraft; setDraft: Dispatch<SetStateAction<ParcelDraft>> };
const ParcelDraftContext = createContext<ParcelDraftContextValue | null>(null);

export function ParcelDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ParcelDraft>(emptyParcelDraft);
  return <ParcelDraftContext.Provider value={{ draft, setDraft }}>{children}</ParcelDraftContext.Provider>;
}

export function useParcelDraft() {
  const value = useContext(ParcelDraftContext);
  if (!value) throw new Error('useParcelDraft must be used inside ParcelDraftProvider');
  return value;
}
