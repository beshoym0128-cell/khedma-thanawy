import { createContext, useContext, useState, type ReactNode } from 'react';
import { todayISO } from './attendance';
import type { AttendanceKind } from './ministry';

type Selection = { date: string; kind: AttendanceKind; setDate: (date: string) => void; setKind: (kind: AttendanceKind) => void };
const SessionContext = createContext<Selection | null>(null);
export function SessionSelectionProvider({ children }: { children: ReactNode }) {
  const [date, setDate] = useState(todayISO());
  const [kind, setKind] = useState<AttendanceKind>('meeting');
  return <SessionContext.Provider value={{ date, kind, setDate, setKind }}>{children}</SessionContext.Provider>;
}
export function useSessionSelection() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('Session selection provider missing');
  return value;
}