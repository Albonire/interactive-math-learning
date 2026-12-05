/**
 * Study rhythm: daily streak + spaced retrieval of mastered modules.
 *
 * Hardened persistence:
 *  - Strict calendar date validation (rejects invalid or far-future dates like "9999-99-99").
 *  - Cross-tab `storage` synchronization.
 *  - Midnight rollover timer in `useStudyRhythm` so open tabs refresh streaks & due reviews.
 *  - Safe `dueReviews` filtering against undefined entries.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { StudyModuleId } from '../core/studyPlanTypes';

export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;
export const STUDY_RHYTHM_SCHEMA_VERSION = 2;
const STORAGE_KEY = 'bibifold_study_rhythm_v1';
const MAX_DAYS_KEPT = 365;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ReviewEntry {
  /** Index into REVIEW_INTERVALS_DAYS of the interval that is currently running. */
  stage: number;
  /** Day (YYYY-MM-DD) on which the module is due again. */
  due: string;
}

export interface StudyRhythmState {
  schemaVersion?: number;
  /** Distinct days (YYYY-MM-DD, ascending) with at least one real study action. */
  activeDays: string[];
  reviews: Partial<Record<StudyModuleId, ReviewEntry>>;
}

export const EMPTY_RHYTHM: StudyRhythmState = {
  schemaVersion: STUDY_RHYTHM_SCHEMA_VERSION,
  activeDays: [],
  reviews: {},
};

/** Validates that a YYYY-MM-DD string is a real calendar date within a sane year range. */
export function isValidStudyDay(day: string): boolean {
  if (!DAY_RE.test(day)) return false;
  const [y, m, d] = day.split('-').map(Number);
  if (y < 2020 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** Local calendar day as YYYY-MM-DD (not UTC: a streak follows the learner's own midnight). */
export function localDay(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return localDay(dt);
}

export function recordActivity(state: StudyRhythmState, today: string): StudyRhythmState {
  if (!isValidStudyDay(today) || state.activeDays.includes(today)) return state;
  const activeDays = [...state.activeDays, today].sort().slice(-MAX_DAYS_KEPT);
  return { ...state, schemaVersion: STUDY_RHYTHM_SCHEMA_VERSION, activeDays };
}

/**
 * Consecutive active days ending today, or ending yesterday if today has no activity yet
 * (the streak is still alive until the day is over).
 */
export function currentStreak(state: StudyRhythmState, today: string): number {
  const set = new Set(state.activeDays);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (set.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** A module was just sealed: first re-check tomorrow. */
export function scheduleFirstReview(state: StudyRhythmState, id: StudyModuleId, today: string): StudyRhythmState {
  return { ...state, reviews: { ...state.reviews, [id]: { stage: 0, due: addDays(today, REVIEW_INTERVALS_DAYS[0]) } } };
}

/** Result of a due review. Correct at first try → next, longer interval. Miss → back to 1 day. */
export function applyReviewResult(
  state: StudyRhythmState,
  id: StudyModuleId,
  today: string,
  correctFirstTry: boolean
): StudyRhythmState {
  const prev = state.reviews[id];
  const stage = correctFirstTry
    ? Math.min(REVIEW_INTERVALS_DAYS.length - 1, (prev?.stage ?? -1) + 1)
    : 0;
  return { ...state, reviews: { ...state.reviews, [id]: { stage, due: addDays(today, REVIEW_INTERVALS_DAYS[stage]) } } };
}

/** Sealed modules without a schedule (e.g. sealed before this feature existed) get one. */
export function ensureScheduled(
  state: StudyRhythmState,
  sealed: Iterable<StudyModuleId>,
  today: string
): StudyRhythmState {
  let next = state;
  for (const id of sealed) {
    if (!next.reviews[id]) next = scheduleFirstReview(next, id, today);
  }
  return next;
}

export function isDue(state: StudyRhythmState, id: StudyModuleId, today: string): boolean {
  const r = state.reviews[id];
  return Boolean(r && r.due <= today);
}

/** Due modules, most overdue first. */
export function dueReviews(state: StudyRhythmState, today: string): StudyModuleId[] {
  return (Object.entries(state.reviews) as Array<[StudyModuleId, ReviewEntry | undefined]>)
    .filter((entry): entry is [StudyModuleId, ReviewEntry] => Boolean(entry[1] && entry[1].due <= today))
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : 0))
    .map(([id]) => id);
}

/** Validates untrusted data (localStorage or an imported backup) into a clean state. */
export function sanitizeStudyRhythm(raw: unknown): StudyRhythmState {
  if (!raw || typeof raw !== 'object') {
    return { schemaVersion: STUDY_RHYTHM_SCHEMA_VERSION, activeDays: [], reviews: {} };
  }
  const parsed = raw as Partial<StudyRhythmState>;
  // Reject future dates beyond tomorrow (guards against "9999-99-99" evicting valid history).
  const maxActiveDay = addDays(localDay(), 1);
  const activeDays = Array.isArray(parsed.activeDays)
    ? Array.from(
        new Set(
          parsed.activeDays.filter(
            (d): d is string => typeof d === 'string' && isValidStudyDay(d) && d <= maxActiveDay
          )
        )
      )
        .sort()
        .slice(-MAX_DAYS_KEPT)
    : [];
  const reviews: StudyRhythmState['reviews'] = {};
  if (parsed.reviews && typeof parsed.reviews === 'object') {
    for (const [k, v] of Object.entries(parsed.reviews)) {
      const e = v as Partial<ReviewEntry>;
      if (
        /^M([1-9]|[12]\d|3[0-2])$/.test(k) &&
        typeof e?.stage === 'number' &&
        Number.isInteger(e.stage) &&
        e.stage >= 0 &&
        e.stage < REVIEW_INTERVALS_DAYS.length &&
        typeof e.due === 'string' &&
        isValidStudyDay(e.due)
      ) {
        reviews[k as StudyModuleId] = { stage: e.stage, due: e.due };
      }
    }
  }
  return { schemaVersion: STUDY_RHYTHM_SCHEMA_VERSION, activeDays, reviews };
}

export function loadStudyRhythm(): StudyRhythmState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw
      ? sanitizeStudyRhythm(JSON.parse(raw))
      : { schemaVersion: STUDY_RHYTHM_SCHEMA_VERSION, activeDays: [], reviews: {} };
  } catch {
    return { schemaVersion: STUDY_RHYTHM_SCHEMA_VERSION, activeDays: [], reviews: {} };
  }
}

function save(state: StudyRhythmState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or quota: the rhythm simply is not remembered.
  }
}

// ── Shared store: every component sees the same rhythm (import/reset update all at once) ──
let current: StudyRhythmState | null = null;
const listeners = new Set<() => void>();
let storageListenerBound = false;

function bindStorageSync(): void {
  if (storageListenerBound || typeof window === 'undefined') return;
  storageListenerBound = true;
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    current = loadStudyRhythm();
    listeners.forEach((l) => l());
  });
}

function getRhythm(): StudyRhythmState {
  bindStorageSync();
  if (current === null) current = typeof window === 'undefined' ? EMPTY_RHYTHM : loadStudyRhythm();
  return current;
}

function setRhythm(update: (s: StudyRhythmState) => StudyRhythmState, forcePersist = false): void {
  const prev = getRhythm();
  const next = update(prev);
  if (!forcePersist && next === prev) return;
  current = next;
  save(next);
  listeners.forEach((l) => l());
}

/** Replaces the whole rhythm (used by Importar JSON and Reiniciar progreso). */
export function replaceStudyRhythm(next: StudyRhythmState): void {
  setRhythm(() => sanitizeStudyRhythm(next), true);
}

/** Current rhythm snapshot, for exporting a backup. */
export function getStudyRhythmSnapshot(): StudyRhythmState {
  return getRhythm();
}

export function subscribeStudyRhythm(listener: () => void): () => void {
  bindStorageSync();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React binding. Automatically refreshes at local midnight so open tabs stay accurate. */
export function useStudyRhythm(sealed: ReadonlySet<StudyModuleId>) {
  const state = useSyncExternalStore(subscribeStudyRhythm, getRhythm, () => EMPTY_RHYTHM);
  const [today, setToday] = useState(() => localDay());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const ms = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const id = window.setTimeout(() => setToday(localDay()), ms);
    return () => window.clearTimeout(id);
  }, [today]);

  useEffect(() => {
    setRhythm((s) => ensureScheduled(s, sealed, localDay()));
  }, [sealed]);

  const markActive = useCallback(() => setRhythm((s) => recordActivity(s, localDay())), []);
  const onSealed = useCallback(
    (id: StudyModuleId) => setRhythm((s) => scheduleFirstReview(recordActivity(s, localDay()), id, localDay())),
    []
  );
  const onReviewed = useCallback(
    (id: StudyModuleId, correctFirstTry: boolean) =>
      setRhythm((s) => applyReviewResult(recordActivity(s, localDay()), id, localDay(), correctFirstTry)),
    []
  );

  return {
    streak: currentStreak(state, today),
    activeToday: state.activeDays.includes(today),
    due: dueReviews(state, today),
    isDue: (id: StudyModuleId) => isDue(state, id, today),
    stageOf: (id: StudyModuleId) => state.reviews[id]?.stage ?? null,
    markActive,
    onSealed,
    onReviewed,
  };
}
