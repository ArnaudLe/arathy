import { describe, expect, it } from 'vitest';
import { Exercise, ExercisePerformance } from '../models/sport.models';
import { EXERCISE_CATALOG } from './exercise-catalog';
import {
  ExerciseFormModel,
  GROUP_BY_STORAGE_KEY,
  applyPerformanceChange,
  cardioTotals,
  defaultPerSide,
  draftFromCatalog,
  emptyExerciseForm,
  exerciseFromForm,
  filterExercises,
  formFromExercise,
  formatCardioTotals,
  formatLoad,
  formatPerformance,
  formatSetsReps,
  groupExercises,
  isSamePerformance,
  loadGroupBy,
  moveItem,
  moveStep,
  parseDecimal,
  removeHistoryEntry,
  saveGroupBy,
  searchCatalog,
  toFirestoreExercise,
  totalLoad,
  validateExercise
} from './sport-logic';

// ---------------------------------------------------------------------------
// Exemples de référence (spec §9)
// ---------------------------------------------------------------------------

function form(overrides: Partial<ExerciseFormModel>): ExerciseFormModel {
  return { ...emptyExerciseForm(overrides.type ?? 'guidee'), ...overrides };
}

const chestPressForm = form({
  name: 'Chest press',
  type: 'guidee',
  primaryZone: 'pectoraux',
  secondaryZones: ['triceps', 'epaules'],
  loadMin: '30',
  loadMax: '35',
  settings: 'position 5'
});

const legExtensionForm = form({
  name: 'Leg extension',
  type: 'guidee',
  primaryZone: 'quadriceps',
  loadMin: '25',
  loadMax: '30',
  sets: '4',
  reps: '10',
  settings: 'siège 3, boudin 5'
});

const bicepsCurlForm = form({
  name: 'Biceps curl',
  type: 'libre',
  primaryZone: 'biceps',
  secondaryZones: ['avant-bras'],
  loadMin: '8',
  perSide: true
});

const inclineBenchForm = form({
  name: 'Développé couché incliné',
  type: 'libre',
  primaryZone: 'pectoraux',
  secondaryZones: ['epaules', 'triceps'],
  loadMin: '6,25',
  perSide: true
});

const treadmillForm = form({
  name: 'Tapis de course',
  type: 'cardio',
  cardioSteps: [
    { durationMin: '10', speedKmh: '5', inclinePct: '10' },
    { durationMin: '10', speedKmh: '5', inclinePct: '12,5' }
  ]
});

const REFERENCE_FORMS = [chestPressForm, legExtensionForm, bicepsCurlForm, inclineBenchForm, treadmillForm];

function exercise(model: ExerciseFormModel, id = model.name): Exercise {
  const data = exerciseFromForm(model);
  return { ...data, id, history: [{ date: '2026-12-20', performance: data.performance }] };
}

function messages(model: ExerciseFormModel): string[] {
  return validateExercise(model).map(issue => issue.message);
}

// ---------------------------------------------------------------------------

describe('parseDecimal', () => {
  it('accepte la virgule et le point', () => {
    expect(parseDecimal('6,25')).toBe(6.25);
    expect(parseDecimal('6.25')).toBe(6.25);
    expect(parseDecimal(' 8 ')).toBe(8);
    expect(parseDecimal('0')).toBe(0);
  });

  it('refuse les saisies vides, négatives ou invalides', () => {
    for (const text of ['', '   ', '-3', 'abc', '6,', ',5', '1,2,3', '6 kg']) {
      expect(parseDecimal(text), text).toBeNull();
    }
  });
});

describe('validateExercise', () => {
  it('accepte les 5 exemples de référence (CA2)', () => {
    for (const model of REFERENCE_FORMS) {
      expect(validateExercise(model), model.name).toEqual([]);
    }
  });

  it('exige le nom et la zone principale hors cardio', () => {
    const issues = validateExercise(form({ loadMin: '10' }));
    expect(issues.map(i => i.field)).toEqual(['name', 'primaryZone']);
    expect(validateExercise({ ...treadmillForm, primaryZone: '' })).toEqual([]);
  });

  it('refuse une zone secondaire identique à la zone principale', () => {
    expect(messages({ ...chestPressForm, secondaryZones: ['pectoraux'] })).toContain(
      'Une zone secondaire ne peut pas être identique à la zone principale.'
    );
  });

  it('refuse une charge décimale sur une machine guidée sans « par côté » (R3, CA6)', () => {
    const issues = validateExercise({ ...chestPressForm, loadMin: '22,5', loadMax: '' });
    expect(issues).toHaveLength(1);
    expect(issues[0].field).toBe('loadMin');
  });

  it('accepte 22,5 kg par côté sur une machine guidée chargée de disques (R3 v3.1)', () => {
    expect(validateExercise(form({ name: 'Iso-lateral low row', primaryZone: 'dos', loadMin: '22,5', perSide: true }))).toEqual([]);
  });

  it('limite les charges libres à 2 décimales', () => {
    expect(validateExercise({ ...bicepsCurlForm, loadMin: '6,255' })[0].field).toBe('loadMin');
  });

  it('refuse une charge nulle, absente ou un max inférieur au min (CA6)', () => {
    expect(validateExercise({ ...chestPressForm, loadMin: '0', loadMax: '' })[0].message).toBe(
      'La charge doit être supérieure à 0.'
    );
    expect(validateExercise({ ...chestPressForm, loadMin: '', loadMax: '' })[0].message).toBe(
      'La charge est obligatoire.'
    );
    expect(validateExercise({ ...chestPressForm, loadMin: '35', loadMax: '30' })[0].field).toBe('loadMax');
  });

  it('rend la charge facultative pour le poids du corps', () => {
    expect(validateExercise(form({ name: 'Pompes', type: 'poids-du-corps', primaryZone: 'pectoraux' }))).toEqual([]);
  });

  it('exige séries et répétitions ensemble (R5, CA6)', () => {
    expect(validateExercise({ ...legExtensionForm, reps: '' }).map(i => i.field)).toEqual(['reps']);
    expect(validateExercise({ ...legExtensionForm, sets: '' }).map(i => i.field)).toEqual(['sets']);
    expect(validateExercise({ ...legExtensionForm, sets: '2,5' }).map(i => i.field)).toEqual(['sets']);
  });

  it('valide le poids de la barre en Libre', () => {
    expect(validateExercise({ ...bicepsCurlForm, barWeight: '20' })).toEqual([]);
    expect(validateExercise({ ...bicepsCurlForm, barWeight: '0' })[0].field).toBe('barWeight');
  });

  it('valide les étapes cardio (R6, CA6)', () => {
    expect(validateExercise({ ...treadmillForm, cardioSteps: [] })[0].message).toBe('Ajoutez au moins une étape.');
    const issues = validateExercise({
      ...treadmillForm,
      cardioSteps: [{ durationMin: '0', speedKmh: 'vite', inclinePct: '31' }]
    });
    expect(issues.map(i => i.stepField)).toEqual(['durationMin', 'speedKmh', 'inclinePct']);
    expect(issues.every(i => i.stepIndex === 0)).toBe(true);
  });
});

describe('defaultPerSide / moveStep', () => {
  it('coche « par côté » par défaut pour le type Libre uniquement (R4, CA7)', () => {
    expect(defaultPerSide('libre')).toBe(true);
    expect(defaultPerSide('guidee')).toBe(false);
    expect(defaultPerSide('poids-du-corps')).toBe(false);
    expect(defaultPerSide('cardio')).toBe(false);
  });

  it('déplace une étape d’un cran sans muter le tableau', () => {
    const steps = ['a', 'b', 'c'];
    expect(moveStep(steps, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveStep(steps, 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveStep(steps, 0, -1)).toEqual(['a', 'b', 'c']);
    expect(steps).toEqual(['a', 'b', 'c']);
  });

  it('déplace un élément à une position quelconque (moveItem)', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(moveItem(items, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(items, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(items, 1, 9)).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('affichage des charges (CA3, CA4, CA5)', () => {
  it('formate les exemples de référence', () => {
    expect(formatLoad(exercise(chestPressForm).performance)).toBe('30–35 kg');
    expect(formatLoad(exercise(bicepsCurlForm).performance)).toBe('8 kg / côté · 16 kg au total');
    expect(formatLoad(exercise(inclineBenchForm).performance)).toBe('6,25 kg / côté · 12,5 kg au total');
  });

  it('ajoute le poids de la barre au total', () => {
    const perf: ExercisePerformance = { loadMin: 10, perSide: true, barWeight: 20 };
    expect(totalLoad(perf)).toEqual({ min: 40 });
    expect(formatLoad(perf)).toBe('10 kg / côté + barre 20 kg · 40 kg au total');
    expect(formatLoad({ loadMin: 8, loadMax: 10, perSide: true })).toBe('8–10 kg / côté · 16–20 kg au total');
  });

  it('formate les séries × répétitions', () => {
    expect(formatSetsReps(exercise(legExtensionForm).performance)).toBe('4 × 10 · 40 reps');
    expect(formatSetsReps({ loadMin: 8 })).toBeNull();
  });

  it('calcule les totaux du tapis de course de référence', () => {
    const steps = exercise(treadmillForm).performance.cardioSteps ?? [];
    expect(cardioTotals(steps).durationMin).toBe(20);
    expect(cardioTotals(steps).distanceKm).toBeCloseTo(1.667, 3);
    expect(formatCardioTotals(steps)).toBe('20 min · ≈ 1,67 km');
  });

  it('résume une performance pour l’historique', () => {
    expect(formatPerformance('guidee', exercise(legExtensionForm).performance)).toBe('25–30 kg · 4 × 10 · 40 reps');
    expect(formatPerformance('poids-du-corps', {})).toBe('Poids du corps');
    expect(formatPerformance('cardio', exercise(treadmillForm).performance)).toBe(
      '10 min · 5 km/h · 10 % → 10 min · 5 km/h · 12,5 % (20 min · ≈ 1,67 km)'
    );
  });
});

describe('historique (R7, R8)', () => {
  const before: ExercisePerformance = { loadMin: 30, loadMax: 35 };
  const after: ExercisePerformance = { loadMin: 35, loadMax: 40 };
  const history = [{ date: '2026-12-01', performance: before }];

  it('normalise la comparaison des performances', () => {
    expect(isSamePerformance({ loadMin: 8 }, { loadMin: 8, perSide: false })).toBe(true);
    expect(isSamePerformance({ loadMin: 8, loadMax: 8 }, { loadMin: 8 })).toBe(true);
    expect(isSamePerformance({ loadMin: 8 }, { loadMin: 8, perSide: true })).toBe(false);
  });

  it('crée une entrée à la création', () => {
    expect(applyPerformanceChange([], null, before, '2026-12-01')).toEqual(history);
  });

  it('ajoute une entrée datée quand la performance change, en gardant l’ancienne (CA9)', () => {
    expect(applyPerformanceChange(history, before, after, '2026-12-20')).toEqual([
      { date: '2026-12-20', performance: after },
      { date: '2026-12-01', performance: before }
    ]);
  });

  it('ne garde qu’une entrée par jour (CA10)', () => {
    const first = applyPerformanceChange(history, before, after, '2026-12-20');
    const second = applyPerformanceChange(first, after, { loadMin: 40 }, '2026-12-20');
    expect(second).toEqual([
      { date: '2026-12-20', performance: { loadMin: 40 } },
      { date: '2026-12-01', performance: before }
    ]);
  });

  it('ne crée pas d’entrée si seuls les réglages ou les notes changent (CA11)', () => {
    const chest = exercise(chestPressForm);
    const edited = exerciseFromForm({ ...chestPressForm, settings: 'position 6', notes: 'Dos bien calé' });
    expect(applyPerformanceChange(chest.history, chest.performance, edited.performance, '2026-12-21')).toEqual(chest.history);
  });

  it('supprime une entrée (CA12)', () => {
    const two = applyPerformanceChange(history, before, after, '2026-12-20');
    expect(removeHistoryEntry(two, '2026-12-01')).toEqual([{ date: '2026-12-20', performance: after }]);
  });
});

describe('liste : regroupement, filtres, catalogue', () => {
  const exercises = REFERENCE_FORMS.map(model => exercise(model));

  it('groupe par zone dans l’ordre de R2, puis Cardio (CA8)', () => {
    const groups = groupExercises(exercises, 'zone');
    expect(groups.map(g => g.label)).toEqual(['Pectoraux', 'Biceps', 'Quadriceps', 'Cardio']);
    expect(groups[0].exercises.map(e => e.name)).toEqual(['Chest press', 'Développé couché incliné']);
    expect(groups[0].exercises.map(e => e.type)).toEqual(['guidee', 'libre']);
  });

  it('groupe par type dans l’ordre de R1, trié par nom', () => {
    const groups = groupExercises(exercises, 'type');
    expect(groups.map(g => g.label)).toEqual(['Guidée', 'Libre', 'Cardio']);
    expect(groups[1].exercises.map(e => e.name)).toEqual(['Biceps curl', 'Développé couché incliné']);
  });

  it('filtre par recherche (sans accents), type et zone principale ou secondaire (CA14)', () => {
    expect(filterExercises(exercises, { search: 'developpe', type: 'all', zone: 'all' }).map(e => e.name)).toEqual([
      'Développé couché incliné'
    ]);
    expect(filterExercises(exercises, { search: '', type: 'guidee', zone: 'all' })).toHaveLength(2);
    expect(filterExercises(exercises, { search: '', type: 'all', zone: 'triceps' }).map(e => e.name)).toEqual([
      'Chest press',
      'Développé couché incliné'
    ]);
  });

  it('suggère les exercices du catalogue par nom et par alias (CA7 bis)', () => {
    expect(searchCatalog('chest')[0].id).toBe('chest-press');
    expect(searchCatalog('butterfly').map(e => e.id)).toEqual(['pectoral']);
    expect(searchCatalog('presse a cuisses').map(e => e.id)).toEqual(['leg-press']);
    expect(searchCatalog('c')).toEqual([]);
  });

  it('pré-remplit le formulaire depuis le catalogue', () => {
    const chest = EXERCISE_CATALOG.find(e => e.id === 'chest-press')!;
    const draft = draftFromCatalog(chest, { ...emptyExerciseForm('libre'), loadMin: '30' });
    expect(draft).toMatchObject({
      name: 'Chest press',
      type: 'guidee',
      primaryZone: 'pectoraux',
      secondaryZones: ['triceps', 'epaules'],
      perSide: false,
      loadMin: '30',
      catalogId: 'chest-press'
    });
    const bench = EXERCISE_CATALOG.find(e => e.id === 'developpe-couche-barre')!;
    expect(draftFromCatalog(bench, emptyExerciseForm())).toMatchObject({ perSide: true, barWeight: '20' });
    const treadmill = EXERCISE_CATALOG.find(e => e.id === 'tapis-de-course')!;
    expect(draftFromCatalog(treadmill, emptyExerciseForm()).cardioSteps).toHaveLength(1);
  });

  it('mémorise le regroupement en tolérant les valeurs invalides', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value)
    };
    expect(loadGroupBy(storage)).toBe('zone');
    saveGroupBy(storage, 'type');
    expect(store.get(GROUP_BY_STORAGE_KEY)).toBe('type');
    expect(loadGroupBy(storage)).toBe('type');
    store.set(GROUP_BY_STORAGE_KEY, 'n’importe quoi');
    expect(loadGroupBy(storage)).toBe('zone');
    expect(loadGroupBy(null)).toBe('zone');
    expect(loadGroupBy({ getItem: () => { throw new Error('indisponible'); } })).toBe('zone');
  });
});

describe('conversions (D6, D8)', () => {
  function hasUndefined(value: unknown): boolean {
    if (value === undefined) return true;
    if (Array.isArray(value)) return value.some(hasUndefined);
    if (value && typeof value === 'object') return Object.values(value).some(hasUndefined);
    return false;
  }

  it('fait l’aller-retour formulaire → exercice → formulaire', () => {
    for (const model of REFERENCE_FORMS) {
      const roundTrip = formFromExercise(exercise(model));
      // Les zones secondaires sont rangées dans l'ordre de R2.
      expect(roundTrip, model.name).toEqual({ ...model, secondaryZones: roundTrip.secondaryZones });
      expect([...roundTrip.secondaryZones].sort()).toEqual([...model.secondaryZones].sort());
    }
  });

  it('force « par côté » quand une barre est saisie (R4 bis)', () => {
    const data = exerciseFromForm({ ...bicepsCurlForm, perSide: false, barWeight: '10' });
    expect(data.performance).toEqual({ loadMin: 8, perSide: true, barWeight: 10 });
  });

  it('produit un document Firestore sans id ni undefined ni chaîne vide', () => {
    for (const model of REFERENCE_FORMS) {
      const doc = toFirestoreExercise({ ...exercise(model), id: 'abc', notes: '  ', settings: undefined });
      expect('id' in doc).toBe(false);
      expect('notes' in doc).toBe(false);
      expect(hasUndefined(doc), model.name).toBe(false);
    }
  });

  it('conserve le temps de récupération, ou l’omet s’il est absent (spec 002, D5)', () => {
    const base = exercise(chestPressForm);
    expect(toFirestoreExercise({ ...base, restSeconds: 90 }).restSeconds).toBe(90);
    expect('restSeconds' in toFirestoreExercise(base)).toBe(false);
  });

  it('retire les champs hors type lors d’un changement de type (Libre → Cardio, Libre → Guidée)', () => {
    const curl = exercise({ ...bicepsCurlForm, barWeight: '10', sets: '3', reps: '12' });
    expect(toFirestoreExercise({ ...curl, type: 'cardio' }).performance).toEqual({ cardioSteps: [] });
    expect(toFirestoreExercise({ ...curl, type: 'guidee' }).performance).toEqual({
      loadMin: 8,
      perSide: true,
      sets: 3,
      reps: 12
    });
    // L'historique conserve les performances passées.
    expect(toFirestoreExercise({ ...curl, type: 'cardio' }).history).toEqual(curl.history);
  });
});
