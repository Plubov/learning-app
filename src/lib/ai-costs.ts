/**
 * The cost overview (Settings → AI costs): what the learner's AI calls cost
 * and how often they failed, per model and per kind of work. Pure functions
 * on the rows of ai_usage_summary, plus the loader. Model names come from
 * the data; the app itself names none.
 */
import type { TextKey } from '@/lib/i18n/en';
import { supabase } from '@/lib/supabase';

/** Days the overview can look back. */
export const COST_PERIODS = [7, 30, 90] as const;
export type CostPeriod = (typeof COST_PERIODS)[number];

/** One row of ai_usage_summary: the calls of one model for one task. */
export type UsageRow = {
  model: string;
  task: string;
  calls: number;
  failed: number;
  /** US dollars, of the calls whose price is known. */
  cost: number;
  /** Calls without a known price. */
  unpriced: number;
  lastError: string | null;
  lastErrorAt: string | null;
};

/** The server's tasks, gathered into kinds of work a learner recognises. */
const KIND_OF_TASK: Record<string, CostKind> = {
  plan_course: 'plan',
  prepare_lesson: 'lessons',
  preload_lesson: 'lessons',
  regenerate_lesson: 'lessons',
  select_material: 'lessons',
  generate_practice: 'practice',
  prepare_conversation: 'practice',
  chat: 'chat',
  gloss_sentences: 'translations',
  check_answer: 'answers',
  check_homework: 'homework',
  read_material: 'material',
  suggest_roadmap: 'suggestions',
  suggest_activities: 'suggestions',
  suggest_skills: 'suggestions',
  sort_skills: 'suggestions',
};

export type CostKind =
  | 'plan'
  | 'lessons'
  | 'practice'
  | 'chat'
  | 'translations'
  | 'answers'
  | 'homework'
  | 'material'
  | 'suggestions'
  | 'other';

export function kindOfTask(task: string): CostKind {
  return KIND_OF_TASK[task] ?? 'other';
}

export const KIND_LABELS: Record<CostKind, TextKey> = {
  plan: 'costs.kind.plan',
  lessons: 'costs.kind.lessons',
  practice: 'costs.kind.practice',
  chat: 'costs.kind.chat',
  translations: 'costs.kind.translations',
  answers: 'costs.kind.answers',
  homework: 'costs.kind.homework',
  material: 'costs.kind.material',
  suggestions: 'costs.kind.suggestions',
  other: 'costs.kind.other',
};

/** Calls added up for one model or one kind of work. */
export type CostGroup<K extends string = string> = {
  key: K;
  calls: number;
  failed: number;
  cost: number;
  unpriced: number;
  /** Average cost of a call with a known price; null when none has one. */
  avgCost: number | null;
  /** Share of all costs, 0..1. */
  share: number;
  /** Why the latest failed call failed; null without failures. */
  lastError: string | null;
};

/** Rows added up by `keyOf`, the most expensive group first, then the most used. */
export function groupCosts<K extends string>(
  rows: readonly UsageRow[],
  keyOf: (row: UsageRow) => K,
): CostGroup<K>[] {
  const total = rows.reduce((sum, row) => sum + row.cost, 0);
  const byKey = new Map<K, UsageRow[]>();
  for (const row of rows) byKey.set(keyOf(row), [...(byKey.get(keyOf(row)) ?? []), row]);
  return [...byKey]
    .map(([key, own]) => {
      const add = (value: (row: UsageRow) => number) => own.reduce((sum, row) => sum + value(row), 0);
      const calls = add((row) => row.calls);
      const unpriced = add((row) => row.unpriced);
      const cost = add((row) => row.cost);
      const latest = own
        .filter((row) => row.lastErrorAt !== null)
        .sort((a, b) => Date.parse(b.lastErrorAt ?? '') - Date.parse(a.lastErrorAt ?? ''))[0];
      return {
        key,
        calls,
        failed: add((row) => row.failed),
        cost,
        unpriced,
        avgCost: calls > unpriced ? cost / (calls - unpriced) : null,
        share: total > 0 ? cost / total : 0,
        lastError: latest?.lastError ?? null,
      };
    })
    .sort((a, b) => b.cost - a.cost || b.calls - a.calls);
}

/** Share of calls that failed, in whole percent; a few failures never read as 0 %. */
export function failedPercent(group: { calls: number; failed: number }): number {
  if (group.calls === 0 || group.failed === 0) return 0;
  return Math.max(1, Math.round((group.failed / group.calls) * 100));
}

/** An amount in US money, readable at every size: "$2.87", "4.2 ¢", "0.16 ¢". */
export function money(usd: number): string {
  if (usd >= 1) return `$${usd.toFixed(2)}`;
  const value = usd * 100;
  if (value === 0) return '0 ¢';
  if (value < 0.01) return '< 0.01 ¢';
  return `${value < 1 ? value.toFixed(2) : value.toFixed(1)} ¢`;
}

export async function loadUsage(days: CostPeriod): Promise<UsageRow[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase.rpc('ai_usage_summary', { p_since: since });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    model: row.model,
    task: row.task,
    calls: Number(row.calls),
    failed: Number(row.failed),
    cost: Number(row.cost),
    unpriced: Number(row.unpriced),
    // The generated types do not know that these two can be null.
    lastError: (row.last_error as string | null) ?? null,
    lastErrorAt: (row.last_error_at as string | null) ?? null,
  }));
}
