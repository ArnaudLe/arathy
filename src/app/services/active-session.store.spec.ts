import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIVE_SESSION_STORAGE_KEY } from '../domain/session-logic';
import { ActiveSession, WorkoutSession } from '../models/session.models';
import { Exercise, ExercisePerformance } from '../models/sport.models';
import { ACTIVE_SESSION_STORAGE, ActiveSessionStore } from './active-session.store';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { SportService } from './sport.service';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

const chestPress: Exercise = {
  id: 'chest',
  name: 'Chest press',
  type: 'guidee',
  primaryZone: 'pectoraux',
  secondaryZones: ['epaules', 'triceps'],
  performance: { loadMin: 30, loadMax: 35 },
  history: []
};

const legExtension: Exercise = {
  id: 'leg',
  name: 'Leg extension',
  type: 'guidee',
  primaryZone: 'quadriceps',
  secondaryZones: [],
  performance: { loadMin: 25, loadMax: 30, sets: 4, reps: 10 },
  restSeconds: 90,
  history: []
};

describe('ActiveSessionStore', () => {
  let storage: MemoryStorage;
  let user$: BehaviorSubject<{ uid: string } | null>;
  let exercises$: BehaviorSubject<Exercise[]>;
  let updatePerformance: ReturnType<typeof vi.fn<(e: Exercise, p: ExercisePerformance) => Promise<void>>>;
  let updateRestSeconds: ReturnType<typeof vi.fn<(id: string, s: number) => Promise<void>>>;
  let saveSession: ReturnType<typeof vi.fn<(id: string, s: WorkoutSession) => Promise<void>>>;

  function createStore(): ActiveSessionStore {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: ACTIVE_SESSION_STORAGE, useValue: storage },
        { provide: AuthService, useValue: { user$ } },
        { provide: SportService, useValue: { exercises$, updatePerformance, updateRestSeconds } },
        { provide: SessionService, useValue: { saveSession, newSessionId: () => 'session-1' } }
      ]
    });
    const store = TestBed.inject(ActiveSessionStore);
    TestBed.tick();
    return store;
  }

  const stored = (): ActiveSession | null => {
    const raw = storage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ActiveSession) : null;
  };

  const flush = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
  };

  beforeEach(() => {
    storage = new MemoryStorage();
    user$ = new BehaviorSubject<{ uid: string } | null>({ uid: 'uid-1' });
    exercises$ = new BehaviorSubject<Exercise[]>([legExtension, chestPress]);
    updatePerformance = vi.fn(() => Promise.resolve());
    updateRestSeconds = vi.fn(() => Promise.resolve());
    saveSession = vi.fn(() => Promise.resolve());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('démarre une séance et la sauvegarde sur l’appareil, puis la restaure (R12, CA12)', () => {
    const store = createStore();
    store.start([legExtension, chestPress]);
    store.next();
    expect(store.session()?.currentIndex).toBe(1);
    expect(stored()?.currentIndex).toBe(1);

    const reloaded = createStore();
    expect(reloaded.session()?.currentIndex).toBe(1);
    expect(reloaded.current()?.snapshot.name).toBe('Chest press');
  });

  it('ignore la séance d’un autre compte et l’efface à la déconnexion (plan D1)', () => {
    createStore().start([chestPress]);
    user$.next({ uid: 'uid-2' });
    const other = createStore();
    expect(other.session()).toBeNull();

    user$.next({ uid: 'uid-1' });
    const store = createStore();
    expect(store.session()).not.toBeNull();
    user$.next(null);
    expect(store.session()).toBeNull();
    expect(stored()).toBeNull();
  });

  it('n’écrit rien si la performance est inchangée (CA8)', async () => {
    const store = createStore();
    store.start([chestPress]);
    expect(store.next()).toBeNull();
    await flush();
    expect(updatePerformance).not.toHaveBeenCalled();
    expect(store.session()?.phase).toBe('recap');
  });

  it('bloque sur une saisie invalide sans avancer (CA9)', () => {
    const store = createStore();
    store.start([chestPress]);
    store.updateDraft({ ...store.current()!.draft, loadMin: '32,5' });
    const issues = store.next();
    expect(issues?.[0].message).toContain('nombre entier de kg');
    expect(store.session()?.currentIndex).toBe(0);
  });

  it('écrit la nouvelle performance sans l’attendre, puis la marque confirmée (CA7, plan D4)', async () => {
    let resolveWrite: () => void = () => undefined;
    updatePerformance.mockImplementation(() => new Promise<void>(resolve => (resolveWrite = resolve)));
    const store = createStore();
    store.start([chestPress, legExtension]);
    store.updateDraft({ ...store.current()!.draft, loadMin: '35', loadMax: '40' });

    store.next();
    expect(store.session()?.currentIndex).toBe(1);
    expect(updatePerformance).toHaveBeenCalledWith(chestPress, { loadMin: 35, loadMax: 40 });
    expect(store.session()?.items[0].saved).toBe(false);

    resolveWrite();
    await flush();
    expect(store.session()?.items[0].saved).toBe(true);
    expect(updatePerformance).toHaveBeenCalledTimes(1);
  });

  it('rejoue à la reprise une écriture non confirmée', async () => {
    updatePerformance.mockImplementation(() => new Promise<void>(() => undefined));
    const store = createStore();
    store.start([chestPress, legExtension]);
    store.updateDraft({ ...store.current()!.draft, loadMin: '35', loadMax: '40' });
    store.next();
    expect(stored()?.items[0].saved).toBe(false);

    updatePerformance.mockReset();
    updatePerformance.mockImplementation(() => Promise.resolve());
    const reloaded = createStore();
    await flush();
    expect(updatePerformance).toHaveBeenCalledWith(chestPress, { loadMin: 35, loadMax: 40 });
    expect(reloaded.session()?.items[0].saved).toBe(true);
  });

  it('regroupe les appuis sur − / + en une seule écriture du temps de récupération (R15)', () => {
    vi.useFakeTimers();
    const store = createStore();
    store.start([legExtension]);
    store.changeRest(1);
    store.changeRest(1);
    store.changeRest(-1);
    expect(store.current()?.snapshot.restSeconds).toBe(105);
    expect(store.session()?.timer.durationSec).toBe(105);
    expect(updateRestSeconds).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(updateRestSeconds).toHaveBeenCalledTimes(1);
    expect(updateRestSeconds).toHaveBeenCalledWith('leg', 105);
  });

  it('enregistre la séance puis l’efface de l’appareil à la confirmation (R20, CA11)', async () => {
    const store = createStore();
    store.start([chestPress]);
    store.next();
    store.setNote('Bonne séance');
    store.save();
    await flush();
    expect(saveSession).toHaveBeenCalledTimes(1);
    const [id, workout] = saveSession.mock.calls[0];
    expect(id).toBe('session-1');
    expect(workout).toMatchObject({ note: 'Bonne séance', items: [{ name: 'Chest press', status: 'done' }] });
    expect(store.session()).toBeNull();
    expect(stored()).toBeNull();
  });

  it('garde le récapitulatif si l’enregistrement échoue, avec le message d’erreur', async () => {
    saveSession.mockImplementation(() => Promise.reject(new Error('Accès refusé')));
    const store = createStore();
    store.start([chestPress]);
    store.next();
    store.save();
    await flush();
    expect(store.session()?.phase).toBe('recap');
    expect(store.writeError()).toBe('Accès refusé');
  });

  it('abandonne la séance (R4)', () => {
    const store = createStore();
    store.start([chestPress]);
    store.discard();
    expect(store.session()).toBeNull();
    expect(stored()).toBeNull();
  });
});
