import type { ExerciseFormModel } from '../domain/sport-logic';
import { ExercisePerformance, ExerciseType, MuscleZone } from './sport.models';

/** Statut d'un exercice dans une séance (spec 002, R9, R11). */
export type SessionItemStatus = 'pending' | 'done' | 'skipped';

/** Statut d'un exercice dans une séance enregistrée : les exercices non atteints sont « non faits ». */
export type WorkoutItemStatus = 'done' | 'skipped' | 'not-done';

/**
 * Chronomètre de récupération (plan D6), calculé à partir d'horodatages (ms epoch) :
 * - au repos : ni `endsAt` ni `pausedRemainingMs` ;
 * - en marche : `endsAt` ;
 * - en pause : `pausedRemainingMs`.
 */
export interface TimerState {
  durationSec: number;
  endsAt?: number;
  pausedRemainingMs?: number;
}

/** Instantané de l'exercice au lancement de la séance (R5, R22). */
export interface ExerciseSnapshot {
  name: string;
  type: ExerciseType;
  primaryZone?: MuscleZone;
  secondaryZones: MuscleZone[];
  /** Performance de référence (« la dernière fois »). */
  performance: ExercisePerformance;
  settings?: string;
  notes?: string;
  restSeconds: number;
}

export interface ActiveSessionItem {
  exerciseId: string;
  snapshot: ExerciseSnapshot;
  /** Saisie en cours (formulaire complet, cf. plan D9). */
  draft: ExerciseFormModel;
  status: SessionItemStatus;
  /** Performance enregistrée pendant la séance (si modifiée), pour le récapitulatif. */
  savedPerformance?: ExercisePerformance;
  /** Faux tant que l'écriture de `savedPerformance` n'est pas confirmée par Firestore (plan D4). */
  saved: boolean;
}

export type SessionPhase = 'running' | 'recap';

/** Séance en cours, conservée sur l'appareil (plan D1). */
export interface ActiveSession {
  version: 1;
  uid: string;
  /** ISO. */
  startedAt: string;
  /** ISO, renseigné au passage au récapitulatif. */
  endedAt?: string;
  phase: SessionPhase;
  currentIndex: number;
  items: ActiveSessionItem[];
  timer: TimerState;
  note: string;
  /** Id Firestore réservé lors de l'enregistrement (rejeu idempotent, plan D7). */
  savingId?: string;
}

export interface WorkoutSessionItem {
  exerciseId: string;
  name: string;
  type: ExerciseType;
  primaryZone?: MuscleZone;
  secondaryZones: MuscleZone[];
  status: WorkoutItemStatus;
  before: ExercisePerformance;
  /** Présente seulement si la performance a été modifiée pendant la séance. */
  after?: ExercisePerformance;
}

/** Séance enregistrée dans `users/{uid}/sessions` (plan D7). */
export interface WorkoutSession {
  id?: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  note?: string;
  items: WorkoutSessionItem[];
  createdAt: string;
}
