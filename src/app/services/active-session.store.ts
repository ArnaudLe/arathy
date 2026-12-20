import { Injectable, InjectionToken, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map } from 'rxjs';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  TIMER_EXTRA_SECONDS,
  addTimerSeconds,
  advance,
  buildWorkoutSession,
  createActiveSession,
  currentItem,
  finishEarly,
  goToPrevious,
  markSaved,
  needsWrite,
  parseActiveSession,
  pauseTimer,
  pendingPerformance,
  resumeTimer,
  setCurrentRest,
  setDraft,
  startTimer,
  stepRest,
  stopTimer,
  unsavedItems
} from '../domain/session-logic';
import { ExerciseFormModel, FormIssue } from '../domain/sport-logic';
import { ActiveSession, TimerState } from '../models/session.models';
import { Exercise, ExercisePerformance } from '../models/sport.models';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { SportService } from './sport.service';

/** Stockage de la séance en cours (`localStorage` ; remplaçable dans les tests). */
export const ACTIVE_SESSION_STORAGE = new InjectionToken<Storage | null>('ACTIVE_SESSION_STORAGE', {
  providedIn: 'root',
  factory: () => {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }
});

const REST_WRITE_DEBOUNCE_MS = 1000;

/**
 * Séance en cours (spec 002, plan D1) : état local persistant, une seule séance à la fois.
 * Les écritures Firestore sont lancées sans être attendues (plan D4) et rejouées tant qu'elles
 * ne sont pas confirmées.
 */
@Injectable({
  providedIn: 'root'
})
export class ActiveSessionStore {
  private readonly storage = inject(ACTIVE_SESSION_STORAGE);
  private readonly authService = inject(AuthService);
  private readonly sportService = inject(SportService);
  private readonly sessionService = inject(SessionService);

  private readonly _session = signal<ActiveSession | null>(null);
  readonly session = this._session.asReadonly();
  readonly current = computed(() => {
    const session = this._session();
    return session ? currentItem(session) : undefined;
  });

  /** Exercices de l'utilisateur, en temps réel (performance et historique actuels). */
  readonly exercises = toSignal(this.sportService.exercises$, { initialValue: [] as Exercise[] });

  private readonly _writeError = signal<string | null>(null);
  /** Dernière écriture refusée ou en échec (ex. règles non publiées). */
  readonly writeError = this._writeError.asReadonly();

  private uid: string | null = null;
  private readonly inFlight = new Set<string>();
  private readonly restTimers = new Map<string, { handle: ReturnType<typeof setTimeout>; seconds: number }>();

  constructor() {
    this.authService.user$
      .pipe(
        map(user => user?.uid ?? null),
        distinctUntilChanged(),
        takeUntilDestroyed()
      )
      .subscribe(uid => this.onUserChange(uid));

    // Rejoue les écritures non confirmées dès que les exercices sont disponibles (reprise, plan D4).
    effect(() => {
      const session = this._session();
      const exercises = this.exercises();
      untracked(() => this.replay(session, exercises));
    });
  }

  // -------------------------------------------------------------------------
  // Cycle de vie
  // -------------------------------------------------------------------------

  start(exercises: readonly Exercise[]): void {
    if (!this.uid || exercises.length === 0) {
      return;
    }
    this._writeError.set(null);
    this.commit(createActiveSession(this.uid, exercises, this.nowIso()));
  }

  /** Abandon (R4) ou « Ne pas enregistrer » (R20) : les performances déjà enregistrées sont conservées. */
  discard(): void {
    this.flushRestWrites();
    this.clear();
  }

  /** R20 : enregistre la séance dans le journal ; la séance locale est effacée à la confirmation. */
  save(): void {
    const session = this._session();
    if (!session || session.phase !== 'recap') {
      return;
    }
    this.flushRestWrites();
    const savingId = session.savingId ?? this.sessionService.newSessionId();
    this.commit({ ...session, savingId });
  }

  /**
   * Séance en cours du compte `uid`, chargée au besoin depuis l'appareil. Utilisé par les guards,
   * qui peuvent s'exécuter avant que le store ait reçu l'utilisateur connecté.
   */
  sessionFor(uid: string): ActiveSession | null {
    if (this.uid !== uid) {
      this.onUserChange(uid);
    }
    return this._session();
  }

  dismissError(): void {
    this._writeError.set(null);
  }

  /** Relance les écritures en attente (après une erreur, ex. règles publiées entre-temps). */
  retry(): void {
    this._writeError.set(null);
    this.replay(this._session(), this.exercises());
  }

  // -------------------------------------------------------------------------
  // Déroulé
  // -------------------------------------------------------------------------

  updateDraft(draft: ExerciseFormModel): void {
    this.mutate(session => setDraft(session, session.currentIndex, draft));
  }

  /** « Exercice suivant » / « Terminer » : erreurs de saisie, ou `null` si la séance a avancé. */
  next(): FormIssue[] | null {
    const session = this._session();
    const item = session ? currentItem(session) : undefined;
    if (!session || !item) {
      return null;
    }
    const live = this.exerciseById(item.exerciseId);
    if (!live) {
      // Exercice supprimé entre-temps : il ne peut qu'être passé.
      this.commit(advance(session, 'skipped', null, this.nowIso()));
      return null;
    }
    const pending = pendingPerformance(item);
    if (!pending.ok) {
      return pending.issues;
    }
    const changed = needsWrite(pending.performance, live.performance);
    this.commit(advance(session, 'done', changed ? pending.performance : null, this.nowIso()));
    if (changed) {
      this.writePerformance(live, pending.performance);
    }
    return null;
  }

  skip(): void {
    this.mutate(session => advance(session, 'skipped', null, this.nowIso()));
  }

  previous(): void {
    this.mutate(goToPrevious);
  }

  finishEarly(): void {
    this.mutate(session => finishEarly(session, this.nowIso()));
  }

  setNote(note: string): void {
    this.mutate(session => ({ ...session, note }));
  }

  // -------------------------------------------------------------------------
  // Chronomètre et temps de récupération
  // -------------------------------------------------------------------------

  startTimer(): void {
    this.updateTimer(startTimer);
  }

  pauseTimer(): void {
    this.updateTimer(pauseTimer);
  }

  resumeTimer(): void {
    this.updateTimer(resumeTimer);
  }

  addTimerSeconds(): void {
    this.updateTimer((timer, now) => addTimerSeconds(timer, TIMER_EXTRA_SECONDS, now));
  }

  stopTimer(): void {
    this.updateTimer(timer => stopTimer(timer));
  }

  /** R15 : − / + 15 s, mémorisé sur l'exercice après 1 s sans nouvel appui. */
  changeRest(direction: -1 | 1): void {
    const session = this._session();
    const item = session ? currentItem(session) : undefined;
    if (!session || !item) {
      return;
    }
    const seconds = stepRest(item.snapshot.restSeconds, direction);
    this.commit(setCurrentRest(session, seconds));
    this.scheduleRestWrite(item.exerciseId, seconds);
  }

  // -------------------------------------------------------------------------
  // Interne
  // -------------------------------------------------------------------------

  private onUserChange(uid: string | null): void {
    if (uid !== null && uid === this.uid) {
      return; // Déjà chargée (par exemple par un guard via `sessionFor`).
    }
    const previous = this.uid;
    this.uid = uid;
    if (uid) {
      this._session.set(parseActiveSession(this.read(), uid));
    } else {
      this._session.set(null);
      if (previous) {
        // Déconnexion : la séance du compte précédent ne doit pas rester sur l'appareil.
        this.remove();
      }
    }
  }

  private exerciseById(id: string): Exercise | undefined {
    return this.exercises().find(exercise => exercise.id === id);
  }

  private mutate(change: (session: ActiveSession) => ActiveSession): void {
    const session = this._session();
    if (session) {
      this.commit(change(session));
    }
  }

  private updateTimer(change: (timer: TimerState, now: number) => TimerState): void {
    this.mutate(session => ({ ...session, timer: change(session.timer, Date.now()) }));
  }

  private commit(session: ActiveSession): void {
    this._session.set(session);
    try {
      this.storage?.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Stockage plein ou indisponible : la séance reste en mémoire.
    }
  }

  private clear(): void {
    this._session.set(null);
    this.remove();
  }

  private read(): string | null {
    try {
      return this.storage?.getItem(ACTIVE_SESSION_STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  private remove(): void {
    try {
      this.storage?.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } catch {
      // Rien à faire.
    }
  }

  private replay(session: ActiveSession | null, exercises: readonly Exercise[]): void {
    if (!session || session.uid !== this.uid) {
      return;
    }
    if (exercises.length > 0) {
      for (const item of unsavedItems(session)) {
        const live = exercises.find(exercise => exercise.id === item.exerciseId);
        if (live && item.savedPerformance) {
          this.writePerformance(live, item.savedPerformance);
        }
      }
    }
    if (session.phase === 'recap' && session.savingId) {
      this.writeSession(session, session.savingId);
    }
  }

  private writePerformance(live: Exercise, performance: ExercisePerformance): void {
    const key = `perf:${live.id}`;
    if (this.inFlight.has(key)) {
      return;
    }
    this.inFlight.add(key);
    this.sportService
      .updatePerformance(live, performance)
      .then(() => {
        const session = this._session();
        if (session && live.id) {
          this.commit(markSaved(session, live.id, performance));
        }
      })
      .catch((err: unknown) => this.reportError(err))
      .finally(() => this.inFlight.delete(key));
  }

  private writeSession(session: ActiveSession, savingId: string): void {
    const key = `session:${savingId}`;
    if (this.inFlight.has(key)) {
      return;
    }
    this.inFlight.add(key);
    this.sessionService
      .saveSession(savingId, buildWorkoutSession(session, this.nowIso()))
      .then(() => {
        if (this._session()?.savingId === savingId) {
          this.clear();
        }
      })
      .catch((err: unknown) => this.reportError(err))
      .finally(() => this.inFlight.delete(key));
  }

  private scheduleRestWrite(exerciseId: string, seconds: number): void {
    const pending = this.restTimers.get(exerciseId);
    if (pending) {
      clearTimeout(pending.handle);
    }
    const handle = setTimeout(() => {
      this.restTimers.delete(exerciseId);
      this.writeRest(exerciseId, seconds);
    }, REST_WRITE_DEBOUNCE_MS);
    this.restTimers.set(exerciseId, { handle, seconds });
  }

  private flushRestWrites(): void {
    for (const [exerciseId, pending] of this.restTimers) {
      clearTimeout(pending.handle);
      this.writeRest(exerciseId, pending.seconds);
    }
    this.restTimers.clear();
  }

  private writeRest(exerciseId: string, seconds: number): void {
    if (!this.exerciseById(exerciseId)) {
      return;
    }
    this.sportService.updateRestSeconds(exerciseId, seconds).catch((err: unknown) => this.reportError(err));
  }

  private reportError(err: unknown): void {
    this._writeError.set(err instanceof Error ? err.message : 'Une erreur inattendue est survenue.');
  }

  private nowIso(): string {
    return new Date().toISOString();
  }
}
