// Shared state for reading plans: the person's own plans (STU-091), their progress and schedule per plan
// (UserPlan), and their reading speed (STU-092). All local-first; backed up only with the sync consent.
import { useCallback } from 'react';
import { usePersist } from '../store';
import { CHALLENGES, DEFAULT_WPM, STANDARD, migrateOld, started, toDay, type PlanDef, type UserPlan } from './plans';

let firstRun: Record<string, UserPlan> | null = null;
const initial = () => {
  if (firstRun) return firstRun;
  try { firstRun = migrateOld(JSON.parse(localStorage.getItem('verse:plans') ?? 'null') ?? undefined, toDay(new Date())); }
  catch { firstRun = {}; }
  return firstRun;
};

export function usePlans() {
  const [custom, setCustom] = usePersist<PlanDef[]>('custom-plans', []);
  const [mine, setMine] = usePersist<Record<string, UserPlan>>('plan-progress', initial());
  const [wpm, setWpm] = usePersist<number>('reading-pace', DEFAULT_WPM);
  const byId = useCallback((id: string | null) => [...STANDARD, ...CHALLENGES, ...custom].find((p) => p.id === id), [custom]);
  const save = (id: string, up: UserPlan | null) => setMine((m) => { const n = { ...m }; if (up) n[id] = up; else delete n[id]; return n; });
  const addCustom = (p: PlanDef) => setCustom((c) => [...c, p]);
  /** Add a made plan and start it. If it's already there, keep the copy and the progress. */
  const begin = (p: PlanDef) => { setCustom((c) => (c.some((x) => x.id === p.id) ? c : [...c, p])); setMine((m) => started(m, p.id, toDay(new Date()))); };
  const removeCustom = (id: string) => { setCustom((c) => c.filter((p) => p.id !== id)); save(id, null); };
  return { custom, mine, wpm, setWpm, byId, save, addCustom, begin, removeCustom };
}
