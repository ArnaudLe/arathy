import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Exercise } from '../../../models/sport.models';
import { ACTIVE_SESSION_STORAGE, ActiveSessionStore } from '../../../services/active-session.store';
import { AuthService } from '../../../services/auth.service';
import { SessionService } from '../../../services/session.service';
import { SportService } from '../../../services/sport.service';
import { SessionRunComponent } from './session-run.component';

const legExtension: Exercise = {
  id: 'leg',
  name: 'Leg extension',
  type: 'guidee',
  primaryZone: 'quadriceps',
  secondaryZones: [],
  performance: { loadMin: 25, loadMax: 30, sets: 4, reps: 10 },
  settings: 'siège 3, boudin 5',
  history: []
};

const chestPress: Exercise = {
  id: 'chest',
  name: 'Chest press',
  type: 'guidee',
  primaryZone: 'pectoraux',
  secondaryZones: ['epaules', 'triceps'],
  performance: { loadMin: 30, loadMax: 35 },
  history: []
};

describe('SessionRunComponent', () => {
  let fixture: ComponentFixture<SessionRunComponent>;
  let host: HTMLElement;
  let store: ActiveSessionStore;
  let updatePerformance: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    updatePerformance = vi.fn(() => Promise.resolve());
    const storage = new Map<string, string>();
    TestBed.configureTestingModule({
      imports: [SessionRunComponent],
      providers: [
        provideRouter([]),
        {
          provide: ACTIVE_SESSION_STORAGE,
          useValue: {
            getItem: (key: string) => storage.get(key) ?? null,
            setItem: (key: string, value: string) => storage.set(key, value),
            removeItem: (key: string) => storage.delete(key)
          }
        },
        { provide: AuthService, useValue: { user$: new BehaviorSubject({ uid: 'uid-1' }) } },
        {
          provide: SportService,
          useValue: {
            exercises$: new BehaviorSubject<Exercise[]>([legExtension, chestPress]),
            updatePerformance,
            updateRestSeconds: vi.fn(() => Promise.resolve())
          }
        },
        { provide: SessionService, useValue: { saveSession: vi.fn(() => Promise.resolve()), newSessionId: () => 's1' } }
      ]
    });
    store = TestBed.inject(ActiveSessionStore);
    store.start([legExtension, chestPress]);
    fixture = TestBed.createComponent(SessionRunComponent);
    host = fixture.nativeElement as HTMLElement;
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const text = (): string => host.textContent?.replace(/\s+/g, ' ') ?? '';
  const button = (label: string): HTMLButtonElement => {
    const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes(label));
    if (!found) throw new Error(`Bouton introuvable : ${label}`);
    return found;
  };

  async function typeLoad(min: string, max: string): Promise<void> {
    const inputs = host.querySelectorAll<HTMLInputElement>('app-performance-editor input');
    inputs[0].value = min;
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = max;
    inputs[1].dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('affiche la position, la dernière performance, les réglages et l’exercice suivant (CA3)', () => {
    expect(text()).toContain('1 / 2');
    expect(text()).toContain('Leg extension');
    expect(text()).toContain('25–30 kg · 4 × 10 · 40 reps');
    expect(text()).toContain('siège 3, boudin 5');
    expect(text()).toContain('Ensuite : Chest press');
    expect(text()).toContain('Chronomètre');
  });

  it('passe à l’exercice suivant sans écriture si rien n’a changé (CA8)', async () => {
    button('Exercice suivant').click();
    await fixture.whenStable();
    expect(text()).toContain('2 / 2');
    expect(text()).toContain('🏁 Terminer');
    expect(updatePerformance).not.toHaveBeenCalled();
  });

  it('bloque sur une charge invalide avec le message du formulaire (CA9)', async () => {
    await typeLoad('32,5', '');
    button('Exercice suivant').click();
    await fixture.whenStable();
    expect(text()).toContain('1 / 2');
    expect(text()).toContain('nombre entier de kg');
  });

  it('enregistre la nouvelle charge puis affiche le récapitulatif (CA7, CA10)', async () => {
    button('Exercice suivant').click();
    await fixture.whenStable();
    await typeLoad('35', '40');
    expect(text()).toContain('= 35–40 kg');
    button('🏁 Terminer').click();
    await fixture.whenStable();
    expect(updatePerformance).toHaveBeenCalledWith(chestPress, { loadMin: 35, loadMax: 40 });
    expect(text()).toContain('Séance terminée');
    expect(text()).toMatch(/30–35 kg → 35–40 kg ?▲/);
    expect(text()).toContain('Enregistrer la séance');
  });
});
