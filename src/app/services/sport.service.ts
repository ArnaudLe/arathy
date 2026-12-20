import { Injectable, Injector, inject, runInInjectionContext, signal } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import {
  CollectionReference,
  DocumentReference,
  Firestore,
  addDoc,
  collection,
  collectionData,
  deleteDoc,
  doc,
  setDoc,
  updateDoc
} from '@angular/fire/firestore';
import { FirebaseError } from 'firebase/app';
import { Observable, catchError, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import {
  ExerciseData,
  applyPerformanceChange,
  cleanPerformance,
  isSamePerformance,
  removeHistoryEntry,
  toFirestoreExercise,
  withoutUndefined
} from '../domain/sport-logic';
import { clampRest } from '../domain/session-logic';
import { Exercise, ExercisePerformance } from '../models/sport.models';
import { AuthService } from './auth.service';
import { DateService } from './date.service';

/** Traduit une erreur Firestore en message français. */
export function sportErrorMessage(err: unknown): string {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case 'permission-denied':
        return "Accès refusé : les règles Firestore de l'onglet Sport ne sont pas encore publiées (voir firestore.rules), ou la saisie est invalide.";
      case 'unavailable':
        return 'Connexion à la base de données impossible. Vérifiez votre connexion internet.';
      case 'unauthenticated':
        return 'Votre session a expiré : reconnectez-vous.';
    }
  }
  return err instanceof Error && err.message ? err.message : 'Une erreur inattendue est survenue.';
}

/**
 * Exercices de l'onglet Sport, stockés sous le compte connecté : `users/{uid}/exercises` (plan D1, D9).
 */
@Injectable({
  providedIn: 'root'
})
export class SportService {
  private readonly firestore = inject(Firestore);
  private readonly auth = inject(Auth);
  private readonly authService = inject(AuthService);
  private readonly dateService = inject(DateService);
  private readonly injector = inject(Injector);

  private readonly _loadError = signal<string | null>(null);
  /** Erreur de lecture (ex. règles Firestore non publiées), affichée par la page. */
  readonly loadError = this._loadError.asReadonly();

  /** Exercices de l'utilisateur connecté ; liste vide (et écoute coupée) après déconnexion. */
  readonly exercises$: Observable<Exercise[]> = this.authService.user$.pipe(
    map(user => user?.uid ?? null),
    distinctUntilChanged(),
    switchMap(uid => {
      this._loadError.set(null);
      if (!uid) {
        return of([] as Exercise[]);
      }
      const exercises = this.inContext(
        () => collectionData(this.exercisesCollection(uid), { idField: 'id' }) as Observable<Exercise[]>
      );
      return exercises.pipe(
        catchError((err: unknown) => {
          this._loadError.set(sportErrorMessage(err));
          return of([] as Exercise[]);
        })
      );
    })
  );

  async addExercise(data: ExerciseData): Promise<void> {
    const now = new Date().toISOString();
    const exercise: Exercise = {
      ...data,
      history: applyPerformanceChange([], null, data.performance, this.today()),
      createdAt: now,
      updatedAt: now
    };
    await this.write(uid => addDoc(this.exercisesCollection(uid), toFirestoreExercise(exercise)));
  }

  /** Remplace l'exercice ; l'historique est mis à jour si la performance change (R7, R8). */
  async updateExercise(current: Exercise, data: ExerciseData): Promise<void> {
    const id = this.requireId(current);
    const updated: Exercise = {
      ...data,
      history: applyPerformanceChange(current.history, current.performance, data.performance, this.today()),
      // Champ hors formulaire, réglé pendant les séances (spec 002, D5) : à conserver.
      restSeconds: current.restSeconds,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString()
    };
    await this.write(uid => setDoc(this.exerciseDoc(uid, id), toFirestoreExercise(updated)));
  }

  /**
   * Séance du jour (spec 002, R8, plan D4) : nouvelle performance + historique du jour, par mise à jour
   * partielle. Sans changement par rapport à `current`, rien n'est écrit.
   * La promesse n'est résolue qu'à la confirmation du serveur : l'appelant ne l'attend pas pour naviguer.
   */
  async updatePerformance(current: Exercise, performance: ExercisePerformance): Promise<void> {
    const id = this.requireId(current);
    const next = cleanPerformance(current.type, performance);
    if (isSamePerformance(current.performance, next)) {
      return;
    }
    const history = applyPerformanceChange(current.history, current.performance, next, this.today());
    await this.write(uid =>
      updateDoc(this.exerciseDoc(uid, id), {
        performance: next,
        history: history.map(entry => ({ date: entry.date, performance: withoutUndefined(entry.performance) })),
        updatedAt: new Date().toISOString()
      })
    );
  }

  /** Temps de récupération mémorisé (spec 002, R15) : pas d'entrée d'historique. */
  async updateRestSeconds(exerciseId: string, seconds: number): Promise<void> {
    await this.write(uid =>
      updateDoc(this.exerciseDoc(uid, exerciseId), {
        restSeconds: clampRest(seconds),
        updatedAt: new Date().toISOString()
      })
    );
  }

  /** Supprime l'exercice et, avec lui, son historique embarqué (R9). */
  async deleteExercise(exercise: Exercise): Promise<void> {
    const id = this.requireId(exercise);
    await this.write(uid => deleteDoc(this.exerciseDoc(uid, id)));
  }

  async deleteHistoryEntry(exercise: Exercise, date: string): Promise<void> {
    const id = this.requireId(exercise);
    const updated: Exercise = {
      ...exercise,
      history: removeHistoryEntry(exercise.history, date),
      updatedAt: new Date().toISOString()
    };
    await this.write(uid => setDoc(this.exerciseDoc(uid, id), toFirestoreExercise(updated)));
  }

  private today(): string {
    return this.dateService.formatLocalDate(new Date());
  }

  private requireId(exercise: Exercise): string {
    if (!exercise.id) {
      throw new Error("Exercice introuvable : rechargez la page.");
    }
    return exercise.id;
  }

  private async write(operation: (uid: string) => Promise<unknown>): Promise<void> {
    const uid = this.auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Vous devez être connecté pour modifier vos exercices.');
    }
    try {
      await this.inContext(() => operation(uid));
    } catch (err: unknown) {
      throw new Error(sportErrorMessage(err));
    }
  }

  private exercisesCollection(uid: string): CollectionReference {
    return collection(this.firestore, 'users', uid, 'exercises');
  }

  private exerciseDoc(uid: string, id: string): DocumentReference {
    return doc(this.firestore, 'users', uid, 'exercises', id);
  }

  /** Les API AngularFire doivent être appelées dans un contexte d'injection (plan D9). */
  private inContext<T>(fn: () => T): T {
    return runInInjectionContext(this.injector, fn);
  }
}
