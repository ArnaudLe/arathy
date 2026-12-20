/**
 * Logique métier de la séance du jour (spec 002) : fonctions pures, sans dépendance Angular ni Firebase.
 * L'heure courante est toujours passée en paramètre (`now` en ms epoch, ou `nowIso`).
 */
import {
  ActiveSession,
  ActiveSessionItem,
  ExerciseSnapshot,
  SessionItemStatus,
  TimerState,
  WorkoutSession,
  WorkoutSessionItem
} from '../models/session.models';
import {
  BODY_REGIONS,
  BodyRegion,
  Exercise,
  ExercisePerformance,
  ExerciseType,
  MUSCLE_ZONES,
  MuscleZone
} from '../models/sport.models';
import {
  FormIssue,
  cardioTotals,
  cleanPerformance,
  exerciseFromForm,
  formFromExercise,
  isSamePerformance,
  totalLoad,
  validateExercise,
  withoutUndefined
} from './sport-logic';

export const ACTIVE_SESSION_STORAGE_KEY = 'arathy.sport.activeSession';
export const DEFAULT_REST_SECONDS = 60;
export const REST_STEP_SECONDS = 15;
export const MIN_REST_SECONDS = 15;
export const MAX_REST_SECONDS = 600;
export const TIMER_EXTRA_SECONDS = 15;
export const SESSION_NOTE_MAX_LENGTH = 1000;
export const SESSION_MAX_ITEMS = 50;
export const SESSIONS_PAGE_SIZE = 20;

// ---------------------------------------------------------------------------
// Préparation (R1–R3)
// ---------------------------------------------------------------------------

/** R3 : cocher ajoute à la fin (ordre des coches), décocher retire et renumérote. */
export function toggleSelection(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id];
}

export interface RegionZones {
  region: BodyRegion;
  label: string;
  primary: MuscleZone[];
  secondary: MuscleZone[];
}

export interface ZonesWorked {
  primary: MuscleZone[];
  /** Zones secondaires qui ne sont la zone principale d'aucun exercice. */
  secondary: MuscleZone[];
  /** Par région (ordre de R2), régions vides exclues. */
  byRegion: RegionZones[];
}

/** R2 : zones principales et secondaires couvertes, dans l'ordre de la spec 001 (R2). */
export function zonesWorked(
  exercises: readonly Pick<Exercise, 'primaryZone' | 'secondaryZones'>[]
): ZonesWorked {
  const primarySet = new Set(exercises.flatMap(ex => (ex.primaryZone ? [ex.primaryZone] : [])));
  const secondarySet = new Set(exercises.flatMap(ex => ex.secondaryZones));
  const ordered = MUSCLE_ZONES.map(zone => zone.value);
  const primary = ordered.filter(zone => primarySet.has(zone));
  const secondary = ordered.filter(zone => secondarySet.has(zone) && !primarySet.has(zone));
  const byRegion = BODY_REGIONS.map(region => {
    const inRegion = (zone: MuscleZone): boolean =>
      MUSCLE_ZONES.find(z => z.value === zone)?.region === region.value;
    return {
      region: region.value,
      label: region.label,
      primary: primary.filter(inRegion),
      secondary: secondary.filter(inRegion)
    };
  }).filter(region => region.primary.length > 0 || region.secondary.length > 0);
  return { primary, secondary, byRegion };
}

// ---------------------------------------------------------------------------
// Temps de récupération (R14, R15)
// ---------------------------------------------------------------------------

export function restSecondsOf(exercise: Pick<Exercise, 'restSeconds'>): number {
  return exercise.restSeconds ?? DEFAULT_REST_SECONDS;
}

/** Arrondi au pas de 15 s, borné entre 15 s et 10 min. */
export function clampRest(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return DEFAULT_REST_SECONDS;
  }
  const rounded = Math.round(seconds / REST_STEP_SECONDS) * REST_STEP_SECONDS;
  return Math.min(MAX_REST_SECONDS, Math.max(MIN_REST_SECONDS, rounded));
}

export function stepRest(seconds: number, direction: -1 | 1): number {
  return clampRest(seconds + direction * REST_STEP_SECONDS);
}

// ---------------------------------------------------------------------------
// Chronomètre (R16, R17, plan D6)
// ---------------------------------------------------------------------------

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export function idleTimer(durationSec: number): TimerState {
  return { durationSec };
}

export function timerStatus(timer: TimerState, now: number): TimerStatus {
  if (timer.endsAt !== undefined) {
    return now >= timer.endsAt ? 'finished' : 'running';
  }
  return timer.pausedRemainingMs !== undefined ? 'paused' : 'idle';
}

export function remainingMs(timer: TimerState, now: number): number {
  if (timer.endsAt !== undefined) {
    return Math.max(0, timer.endsAt - now);
  }
  return timer.pausedRemainingMs ?? timer.durationSec * 1000;
}

/** Lance (ou relance depuis le début) le compte à rebours. */
export function startTimer(timer: TimerState, now: number): TimerState {
  return { durationSec: timer.durationSec, endsAt: now + timer.durationSec * 1000 };
}

export function pauseTimer(timer: TimerState, now: number): TimerState {
  return timerStatus(timer, now) === 'running'
    ? { durationSec: timer.durationSec, pausedRemainingMs: remainingMs(timer, now) }
    : timer;
}

export function resumeTimer(timer: TimerState, now: number): TimerState {
  return timer.pausedRemainingMs !== undefined
    ? { durationSec: timer.durationSec, endsAt: now + timer.pausedRemainingMs }
    : timer;
}

/** +15 s : prolonge un chronomètre en marche ou en pause ; relance un chronomètre terminé. */
export function addTimerSeconds(timer: TimerState, seconds: number, now: number): TimerState {
  switch (timerStatus(timer, now)) {
    case 'running':
      return { ...timer, endsAt: (timer.endsAt ?? now) + seconds * 1000 };
    case 'finished':
      return { durationSec: timer.durationSec, endsAt: now + seconds * 1000 };
    case 'paused':
      return { ...timer, pausedRemainingMs: (timer.pausedRemainingMs ?? 0) + seconds * 1000 };
    default:
      return timer;
  }
}

export function stopTimer(timer: TimerState): TimerState {
  return idleTimer(timer.durationSec);
}

/** Change la durée de référence sans toucher à un compte à rebours en cours. */
export function setTimerDuration(timer: TimerState, durationSec: number): TimerState {
  return { ...timer, durationSec };
}

/** 90 000 ms → « 1:30 » (secondes arrondies au supérieur : « 0:01 » jusqu'à la fin). */
export function formatTimer(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Démarrage et déroulé (R4–R11)
// ---------------------------------------------------------------------------

export function snapshotOf(exercise: Exercise): ExerciseSnapshot {
  return withoutUndefined<ExerciseSnapshot>({
    name: exercise.name,
    type: exercise.type,
    primaryZone: exercise.primaryZone,
    secondaryZones: [...exercise.secondaryZones],
    performance: { ...exercise.performance },
    settings: exercise.settings,
    notes: exercise.notes,
    restSeconds: restSecondsOf(exercise)
  });
}

/** Crée la séance à partir des exercices choisis, dans l'ordre de la séance. */
export function createActiveSession(uid: string, exercises: readonly Exercise[], nowIso: string): ActiveSession {
  const items: ActiveSessionItem[] = exercises
    .filter((ex): ex is Exercise & { id: string } => !!ex.id)
    .slice(0, SESSION_MAX_ITEMS)
    .map(ex => ({
      exerciseId: ex.id,
      snapshot: snapshotOf(ex),
      draft: formFromExercise(ex),
      status: 'pending',
      saved: true
    }));
  return {
    version: 1,
    uid,
    startedAt: nowIso,
    phase: 'running',
    currentIndex: 0,
    items,
    timer: idleTimer(items[0]?.snapshot.restSeconds ?? DEFAULT_REST_SECONDS),
    note: ''
  };
}

export function currentItem(session: ActiveSession): ActiveSessionItem | undefined {
  return session.items[session.currentIndex];
}

export type PendingPerformance =
  | { ok: true; performance: ExercisePerformance }
  | { ok: false; issues: FormIssue[] };

/** R7 : valide la saisie (mêmes règles que le formulaire d'exercice) et produit la performance. */
export function pendingPerformance(item: ActiveSessionItem): PendingPerformance {
  const issues = validateExercise(item.draft);
  return issues.length
    ? { ok: false, issues }
    : { ok: true, performance: exerciseFromForm(item.draft).performance };
}

/** R8 : une écriture n'est nécessaire que si la performance diffère de la performance actuelle. */
export function needsWrite(next: ExercisePerformance, current: ExercisePerformance): boolean {
  return !isSamePerformance(next, current);
}

function updateItem(
  session: ActiveSession,
  index: number,
  change: (item: ActiveSessionItem) => ActiveSessionItem
): ActiveSession {
  return { ...session, items: session.items.map((item, i) => (i === index ? change(item) : item)) };
}

/** Positionne la séance sur l'exercice `index` (chronomètre arrêté, à la durée de cet exercice). */
function goTo(session: ActiveSession, index: number): ActiveSession {
  const target = session.items[index];
  return {
    ...session,
    phase: 'running',
    endedAt: undefined,
    currentIndex: index,
    timer: idleTimer(target?.snapshot.restSeconds ?? session.timer.durationSec)
  };
}

function finish(session: ActiveSession, nowIso: string): ActiveSession {
  return { ...session, phase: 'recap', endedAt: nowIso, timer: stopTimer(session.timer) };
}

/**
 * « Exercice suivant » / « Terminer » / « Passer » : statut de l'exercice en cours, performance
 * enregistrée éventuelle (en attente de confirmation), puis exercice suivant ou récapitulatif.
 */
export function advance(
  session: ActiveSession,
  status: Exclude<SessionItemStatus, 'pending'>,
  savedPerformance: ExercisePerformance | null,
  nowIso: string
): ActiveSession {
  const index = session.currentIndex;
  const updated = updateItem(session, index, item => ({
    ...item,
    status,
    ...(savedPerformance ? { savedPerformance, saved: false } : {})
  }));
  return index + 1 < session.items.length ? goTo(updated, index + 1) : finish(updated, nowIso);
}

/** R10 : revient sur l'exercice précédent (ou, depuis le récapitulatif, sur le dernier). */
export function goToPrevious(session: ActiveSession): ActiveSession {
  if (session.phase === 'recap') {
    return goTo(session, session.items.length - 1);
  }
  return session.currentIndex > 0 ? goTo(session, session.currentIndex - 1) : session;
}

/** R11 : termine la séance plus tôt ; les exercices non atteints resteront « non faits ». */
export function finishEarly(session: ActiveSession, nowIso: string): ActiveSession {
  return finish(session, nowIso);
}

export function setDraft(session: ActiveSession, index: number, draft: ActiveSessionItem['draft']): ActiveSession {
  return updateItem(session, index, item => ({ ...item, draft }));
}

export function markSaved(session: ActiveSession, exerciseId: string, performance: ExercisePerformance): ActiveSession {
  return {
    ...session,
    items: session.items.map(item =>
      item.exerciseId === exerciseId && item.savedPerformance && isSamePerformance(item.savedPerformance, performance)
        ? { ...item, saved: true }
        : item
    )
  };
}

/** R15 : nouvelle durée de récupération de l'exercice en cours (le chronomètre suit s'il est au repos). */
export function setCurrentRest(session: ActiveSession, seconds: number): ActiveSession {
  const restSeconds = clampRest(seconds);
  const updated = updateItem(session, session.currentIndex, item => ({
    ...item,
    snapshot: { ...item.snapshot, restSeconds }
  }));
  return { ...updated, timer: setTimerDuration(updated.timer, restSeconds) };
}

/** Écritures de performance non confirmées, à rejouer (plan D4). */
export function unsavedItems(session: ActiveSession): ActiveSessionItem[] {
  return session.items.filter(item => !item.saved && item.savedPerformance !== undefined);
}

// ---------------------------------------------------------------------------
// Récapitulatif et journal (R19–R22)
// ---------------------------------------------------------------------------

export function buildWorkoutSession(session: ActiveSession, nowIso: string): WorkoutSession {
  const endedAt = session.endedAt ?? nowIso;
  const durationSec = Math.max(
    0,
    Math.round((new Date(endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000)
  );
  const note = session.note.trim().slice(0, SESSION_NOTE_MAX_LENGTH);
  return withoutUndefined<WorkoutSession>({
    startedAt: session.startedAt,
    endedAt,
    durationSec: Number.isFinite(durationSec) ? durationSec : 0,
    note: note || undefined,
    items: session.items.map(item => {
      const before = item.snapshot.performance;
      const after =
        item.savedPerformance && !isSamePerformance(item.savedPerformance, before) ? item.savedPerformance : undefined;
      return withoutUndefined<WorkoutSessionItem>({
        exerciseId: item.exerciseId,
        name: item.snapshot.name,
        type: item.snapshot.type,
        primaryZone: item.snapshot.primaryZone,
        secondaryZones: [...item.snapshot.secondaryZones],
        status: item.status === 'pending' ? 'not-done' : item.status,
        before,
        after
      });
    }),
    // Déterministe (= fin de séance) : un rejeu de l'enregistrement réécrit un document identique.
    createdAt: endedAt
  });
}

/** Document Firestore propre : sans `id`, sans `undefined`, performances nettoyées selon le type. */
export function toFirestoreSession(session: WorkoutSession): Omit<WorkoutSession, 'id'> {
  return withoutUndefined<Omit<WorkoutSession, 'id'>>({
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    durationSec: Math.round(session.durationSec),
    note: session.note?.trim() || undefined,
    items: session.items.map(item =>
      withoutUndefined<WorkoutSessionItem>({
        exerciseId: item.exerciseId,
        name: item.name,
        type: item.type,
        primaryZone: item.primaryZone,
        secondaryZones: [...item.secondaryZones],
        status: item.status,
        before: cleanPerformance(item.type, item.before),
        after: item.after ? cleanPerformance(item.type, item.after) : undefined
      })
    ),
    createdAt: session.createdAt
  });
}

/** Exercices faits (pour les zones travaillées du récapitulatif). */
export function doneItems(session: Pick<WorkoutSession, 'items'>): WorkoutSessionItem[] {
  return session.items.filter(item => item.status === 'done');
}

/** 3 120 s → « 52 min » ; 3 900 s → « 1 h 05 » ; moins d'une minute → « < 1 min ». */
export function formatDuration(seconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
  if (totalMinutes < 1) {
    return '< 1 min';
  }
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  return `${hours} h ${String(totalMinutes % 60).padStart(2, '0')}`;
}

export type Progression = 'up' | 'down' | 'same';

function compare(a: number, b: number): Progression {
  if (Math.abs(a - b) < 1e-9) return 'same';
  return b > a ? 'up' : 'down';
}

/** ▲ / ▼ : charge totale (max, sinon min), puis volume (séries × répétitions) ; distance puis durée en cardio. */
export function progression(type: ExerciseType, before: ExercisePerformance, after: ExercisePerformance): Progression {
  if (type === 'cardio') {
    const a = cardioTotals(before.cardioSteps ?? []);
    const b = cardioTotals(after.cardioSteps ?? []);
    const byDistance = compare(a.distanceKm, b.distanceKm);
    return byDistance !== 'same' ? byDistance : compare(a.durationMin, b.durationMin);
  }
  const loadOf = (perf: ExercisePerformance): number => {
    const total = totalLoad(perf);
    return total ? (total.max ?? total.min) : 0;
  };
  const byLoad = compare(loadOf(before), loadOf(after));
  if (byLoad !== 'same') {
    return byLoad;
  }
  const volume = (perf: ExercisePerformance): number => (perf.sets ?? 0) * (perf.reps ?? 0);
  return compare(volume(before), volume(after));
}

export function progressionSymbol(value: Progression): string {
  return value === 'up' ? '▲' : value === 'down' ? '▼' : '=';
}

// ---------------------------------------------------------------------------
// Persistance locale de la séance en cours (R12, plan D1)
// ---------------------------------------------------------------------------

const ITEM_STATUSES: readonly SessionItemStatus[] = ['pending', 'done', 'skipped'];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidItem(value: unknown): value is ActiveSessionItem {
  if (!isObject(value) || !isObject(value['snapshot']) || !isObject(value['draft'])) {
    return false;
  }
  const snapshot = value['snapshot'];
  const draft = value['draft'];
  return (
    typeof value['exerciseId'] === 'string' &&
    ITEM_STATUSES.includes(value['status'] as SessionItemStatus) &&
    typeof value['saved'] === 'boolean' &&
    typeof snapshot['name'] === 'string' &&
    typeof snapshot['type'] === 'string' &&
    Array.isArray(snapshot['secondaryZones']) &&
    isObject(snapshot['performance']) &&
    typeof snapshot['restSeconds'] === 'number' &&
    typeof draft['type'] === 'string' &&
    typeof draft['loadMin'] === 'string' &&
    Array.isArray(draft['cardioSteps']) &&
    Array.isArray(draft['secondaryZones'])
  );
}

/** Relecture tolérante : `null` si absente, illisible, d'une autre version ou d'un autre compte. */
export function parseActiveSession(raw: string | null, uid: string): ActiveSession | null {
  if (!raw) {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value) || value['version'] !== 1 || value['uid'] !== uid) {
    return null;
  }
  const items = value['items'];
  const timer = value['timer'];
  const index = value['currentIndex'];
  if (
    typeof value['startedAt'] !== 'string' ||
    (value['phase'] !== 'running' && value['phase'] !== 'recap') ||
    !Array.isArray(items) ||
    items.length === 0 ||
    !items.every(isValidItem) ||
    typeof index !== 'number' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= items.length ||
    !isObject(timer) ||
    typeof timer['durationSec'] !== 'number' ||
    typeof value['note'] !== 'string'
  ) {
    return null;
  }
  return value as unknown as ActiveSession;
}
