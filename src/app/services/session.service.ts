import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import {
  CollectionReference,
  DocumentReference,
  Firestore,
  collection,
  collectionData,
  deleteDoc,
  doc,
  docData,
  limit,
  orderBy,
  query,
  setDoc
} from '@angular/fire/firestore';
import { Observable, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { toFirestoreSession } from '../domain/session-logic';
import { WorkoutSession } from '../models/session.models';
import { AuthService } from './auth.service';
import { sportErrorMessage } from './sport.service';

/**
 * Journal des séances : `users/{uid}/sessions` (spec 002, plan D7).
 * Les erreurs de lecture sont émises par les observables ; les écritures lèvent un message en français.
 */
@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private readonly firestore = inject(Firestore);
  private readonly auth = inject(Auth);
  private readonly authService = inject(AuthService);
  private readonly injector = inject(Injector);

  private readonly uid$: Observable<string | null> = this.authService.user$.pipe(
    map(user => user?.uid ?? null),
    distinctUntilChanged()
  );

  /** Les `count` séances les plus récentes (R21 : 20, puis « Afficher plus »). */
  sessions$(count: number): Observable<WorkoutSession[]> {
    return this.uid$.pipe(
      switchMap(uid =>
        uid
          ? this.inContext(
              () =>
                collectionData(query(this.sessionsCollection(uid), orderBy('startedAt', 'desc'), limit(count)), {
                  idField: 'id'
                }) as Observable<WorkoutSession[]>
            )
          : of([] as WorkoutSession[])
      )
    );
  }

  /** Une séance, ou `null` si elle n'existe pas (ou plus). */
  session$(id: string): Observable<WorkoutSession | null> {
    return this.uid$.pipe(
      switchMap(uid =>
        uid
          ? (this.inContext(() => docData(this.sessionDoc(uid, id), { idField: 'id' })) as Observable<
              WorkoutSession | undefined
            >).pipe(map(session => session ?? null))
          : of(null)
      )
    );
  }

  /** Identifiant généré côté client : permet de rejouer l'enregistrement sans doublon (plan D7). */
  newSessionId(): string {
    return crypto.randomUUID();
  }

  /** Résolue à la confirmation du serveur ; l'appelant n'attend pas pour revenir à l'accueil. */
  async saveSession(id: string, session: WorkoutSession): Promise<void> {
    await this.write(uid => setDoc(this.sessionDoc(uid, id), toFirestoreSession(session)));
  }

  async deleteSession(id: string): Promise<void> {
    await this.write(uid => deleteDoc(this.sessionDoc(uid, id)));
  }

  private async write(operation: (uid: string) => Promise<unknown>): Promise<void> {
    const uid = this.auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Vous devez être connecté pour enregistrer vos séances.');
    }
    try {
      await this.inContext(() => operation(uid));
    } catch (err: unknown) {
      throw new Error(sportErrorMessage(err));
    }
  }

  private sessionsCollection(uid: string): CollectionReference {
    return collection(this.firestore, 'users', uid, 'sessions');
  }

  private sessionDoc(uid: string, id: string): DocumentReference {
    return doc(this.firestore, 'users', uid, 'sessions', id);
  }

  private inContext<T>(fn: () => T): T {
    return runInInjectionContext(this.injector, fn);
  }
}
