import { ComponentFixture, TestBed } from '@angular/core/testing';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { ExerciseData } from '../../../domain/sport-logic';
import { ExerciseFormComponent } from './exercise-form.component';

describe('ExerciseFormComponent', () => {
  let fixture: ComponentFixture<ExerciseFormComponent>;
  let host: HTMLElement;
  let saved: ExerciseData[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ExerciseFormComponent],
      providers: [
        provideFirebaseApp(() => initializeApp({ projectId: 'arathy-test', apiKey: 'test', appId: '1:1:web:test' })),
        provideFirestore(() => getFirestore())
      ]
    });
    fixture = TestBed.createComponent(ExerciseFormComponent);
    host = fixture.nativeElement as HTMLElement;
    saved = [];
    fixture.componentInstance.saved.subscribe(data => saved.push(data));
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  function input(selector: string): HTMLInputElement {
    const element = host.querySelector<HTMLInputElement>(selector);
    if (!element) throw new Error(`Champ introuvable : ${selector}`);
    return element;
  }

  async function type(selector: string, value: string): Promise<void> {
    const element = input(selector);
    element.value = value;
    element.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function select(selector: string, value: string): Promise<void> {
    const element = host.querySelector<HTMLSelectElement>(selector)!;
    element.value = value;
    element.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    host.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  const errors = (): string[] =>
    [...host.querySelectorAll('.field-error')].map(element => element.textContent?.trim() ?? '');

  it('propose le catalogue et pré-remplit le formulaire (CA7 bis)', async () => {
    input('#exercise-name').dispatchEvent(new Event('focus'));
    await type('#exercise-name', 'chest');
    const suggestion = host.querySelector<HTMLButtonElement>('.suggestion');
    expect(suggestion?.textContent?.trim()).toBe('Chest press');

    suggestion!.click();
    await fixture.whenStable();
    const model = fixture.componentInstance.model();
    expect(model).toMatchObject({ name: 'Chest press', type: 'guidee', primaryZone: 'pectoraux', catalogId: 'chest-press' });
    expect(model.secondaryZones).toEqual(['triceps', 'epaules']);
    expect(host.querySelector('.suggestion')).toBeNull();
  });

  it('affiche les erreurs en français et n’envoie rien si invalide (CA6)', async () => {
    await submit();
    expect(saved).toEqual([]);
    expect(errors()).toEqual(
      expect.arrayContaining(['Le nom est obligatoire.', 'La zone principale est obligatoire.', 'La charge est obligatoire.'])
    );

    await type('#exercise-name', 'Chest press');
    await select('#exercise-zone', 'pectoraux');
    await type('#load-min', '22,5');
    await submit();
    expect(saved).toEqual([]);
    expect(errors()).toContain(
      'Sur une machine guidée, la charge doit être un nombre entier de kg (sauf charge par côté).'
    );
  });

  it('enregistre un exercice valide', async () => {
    await type('#exercise-name', 'Leg extension');
    await select('#exercise-zone', 'quadriceps');
    await type('#load-min', '25');
    await type('#load-max', '30');
    await type('[aria-label="Nombre de séries"]', '4');
    await type('[aria-label="Répétitions par série"]', '10');
    await type('#settings', 'siège 3, boudin 5');
    await submit();

    expect(errors()).toEqual([]);
    expect(saved).toEqual([
      {
        name: 'Leg extension',
        type: 'guidee',
        primaryZone: 'quadriceps',
        secondaryZones: [],
        performance: { loadMin: 25, loadMax: 30, sets: 4, reps: 10 },
        settings: 'siège 3, boudin 5'
      }
    ]);
  });

  it('coche « par côté » pour le type Libre et le force avec une barre (CA7, R4 bis)', async () => {
    const perSide = (): HTMLInputElement => input('.check input');
    expect(perSide().checked).toBe(false);

    await select('#exercise-type', 'libre');
    expect(perSide().checked).toBe(true);

    perSide().click();
    await fixture.whenStable();
    expect(perSide().checked).toBe(false);

    await type('#bar-weight', '20');
    expect(perSide().checked).toBe(true);
    expect(perSide().disabled).toBe(true);
  });

  it('gère les étapes cardio et affiche les totaux (CA5)', async () => {
    await select('#exercise-type', 'cardio');
    expect(host.querySelectorAll('.step')).toHaveLength(1);

    host.querySelector<HTMLButtonElement>('.step-footer button')!.click();
    await fixture.whenStable();
    const steps = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('.step')];
    expect(steps()).toHaveLength(2);

    const values = [['10', '5', '10'], ['10', '5', '12,5']];
    for (const [i, step] of steps().entries()) {
      const inputs = step.querySelectorAll<HTMLInputElement>('input');
      for (const [j, value] of values[i].entries()) {
        inputs[j].value = value;
        inputs[j].dispatchEvent(new Event('input'));
      }
    }
    await fixture.whenStable();
    expect(host.querySelector('.summary')?.textContent).toContain('20 min · ≈ 1,67 km');

    await type('#exercise-name', 'Tapis de course');
    await submit();
    expect(saved[0]?.performance.cardioSteps).toEqual([
      { durationMin: 10, speedKmh: 5, inclinePct: 10 },
      { durationMin: 10, speedKmh: 5, inclinePct: 12.5 }
    ]);
  });
});
