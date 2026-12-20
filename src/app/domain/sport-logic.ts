/**
 * Logique métier de l'onglet Sport (spec 001) : fonctions pures, sans dépendance Angular ni Firebase.
 * La date du jour est toujours passée en paramètre (`today` au format YYYY-MM-DD local).
 */
import {
  CardioStep,
  CatalogEntry,
  EXERCISE_TYPES,
  Exercise,
  ExerciseGroup,
  ExercisePerformance,
  ExerciseType,
  GroupBy,
  HistoryEntry,
  MUSCLE_ZONES,
  MuscleZone
} from '../models/sport.models';
import { EXERCISE_CATALOG } from './exercise-catalog';

// ---------------------------------------------------------------------------
// Modèle de formulaire (aucune propriété optionnelle, nombres saisis en texte)
// ---------------------------------------------------------------------------

export interface CardioStepForm {
  durationMin: string;
  speedKmh: string;
  inclinePct: string;
}

export interface ExerciseFormModel {
  name: string;
  type: ExerciseType;
  primaryZone: MuscleZone | '';
  secondaryZones: MuscleZone[];
  loadMin: string;
  loadMax: string;
  perSide: boolean;
  barWeight: string;
  sets: string;
  reps: string;
  cardioSteps: CardioStepForm[];
  settings: string;
  notes: string;
  catalogId: string;
}

/** Données d'un exercice hors identifiant, historique et horodatage. */
export type ExerciseData = Pick<
  Exercise,
  'name' | 'type' | 'primaryZone' | 'secondaryZones' | 'performance' | 'settings' | 'notes' | 'catalogId'
>;

/** Document tel qu'envoyé à Firestore (sans `id`). */
export type FirestoreExercise = Omit<Exercise, 'id'>;

export type FormFieldKey =
  | 'name'
  | 'primaryZone'
  | 'secondaryZones'
  | 'loadMin'
  | 'loadMax'
  | 'barWeight'
  | 'sets'
  | 'reps'
  | 'cardioSteps';

export interface FormIssue {
  field: FormFieldKey;
  /** Pour une erreur portant sur une étape cardio précise. */
  stepIndex?: number;
  stepField?: keyof CardioStepForm;
  message: string;
}

export const NAME_MAX_LENGTH = 100;
export const MAX_INCLINE_PCT = 30;
export const GROUP_BY_STORAGE_KEY = 'arathy.sport.groupBy';

export function emptyCardioStep(): CardioStepForm {
  return { durationMin: '', speedKmh: '', inclinePct: '' };
}

export function emptyExerciseForm(type: ExerciseType = 'guidee'): ExerciseFormModel {
  return {
    name: '',
    type,
    primaryZone: '',
    secondaryZones: [],
    loadMin: '',
    loadMax: '',
    perSide: defaultPerSide(type),
    barWeight: '',
    sets: '',
    reps: '',
    cardioSteps: type === 'cardio' ? [emptyCardioStep()] : [],
    settings: '',
    notes: '',
    catalogId: ''
  };
}

// ---------------------------------------------------------------------------
// Saisie
// ---------------------------------------------------------------------------

const DECIMAL_PATTERN = /^\d+(?:[.,]\d+)?$/;
const DECIMAL_2_PATTERN = /^\d+(?:[.,]\d{1,2})?$/;
const INTEGER_PATTERN = /^\d+$/;

/** « 6,25 » ou « 6.25 » → 6.25 ; `null` si vide, négatif ou invalide. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (!DECIMAL_PATTERN.test(trimmed)) {
    return null;
  }
  return Number(trimmed.replace(',', '.'));
}

function parseInteger(text: string): number | null {
  const trimmed = text.trim();
  return INTEGER_PATTERN.test(trimmed) ? Number(trimmed) : null;
}

/** R4 : « Charge par côté » cochée par défaut pour le type Libre uniquement. */
export function defaultPerSide(type: ExerciseType): boolean {
  return type === 'libre';
}

/** R3 : décimales autorisées sauf sur une machine guidée sans « par côté ». */
export function loadAllowsDecimals(type: ExerciseType, perSide: boolean): boolean {
  return type !== 'guidee' || perSide;
}

/** Déplace l'élément `from` à la position `to` ; renvoie un nouveau tableau (indices hors bornes : copie inchangée). */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items];
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) {
    return result;
  }
  const [moved] = result.splice(from, 1);
  result.splice(to, 0, moved);
  return result;
}

/** R6 : déplace une étape d'un cran ; renvoie un nouveau tableau. */
export function moveStep<T>(steps: readonly T[], index: number, direction: -1 | 1): T[] {
  return moveItem(steps, index, index + direction);
}

function isMuscu(type: ExerciseType): boolean {
  return type !== 'cardio';
}

function validateLoad(
  text: string,
  field: 'loadMin' | 'loadMax',
  allowDecimals: boolean,
  issues: FormIssue[]
): number | null {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }
  const pattern = allowDecimals ? DECIMAL_2_PATTERN : INTEGER_PATTERN;
  const value = parseDecimal(trimmed);
  if (!pattern.test(trimmed) || value === null) {
    issues.push({
      field,
      message: allowDecimals
        ? 'La charge doit être un nombre positif (2 décimales au maximum, ex. : 6,25).'
        : 'Sur une machine guidée, la charge doit être un nombre entier de kg (sauf charge par côté).'
    });
    return null;
  }
  if (value <= 0) {
    issues.push({ field, message: 'La charge doit être supérieure à 0.' });
    return null;
  }
  return value;
}

/** Règles R2 à R6 : liste des erreurs, en français. Liste vide = formulaire valide. */
export function validateExercise(model: ExerciseFormModel): FormIssue[] {
  const issues: FormIssue[] = [];
  const name = model.name.trim();

  if (!name) {
    issues.push({ field: 'name', message: 'Le nom est obligatoire.' });
  } else if (name.length > NAME_MAX_LENGTH) {
    issues.push({ field: 'name', message: `Le nom ne doit pas dépasser ${NAME_MAX_LENGTH} caractères.` });
  }

  if (isMuscu(model.type) && !model.primaryZone) {
    issues.push({ field: 'primaryZone', message: 'La zone principale est obligatoire.' });
  }
  if (model.primaryZone && model.secondaryZones.includes(model.primaryZone)) {
    issues.push({
      field: 'secondaryZones',
      message: 'Une zone secondaire ne peut pas être identique à la zone principale.'
    });
  }

  if (model.type === 'cardio') {
    validateCardioSteps(model.cardioSteps, issues);
    return issues;
  }

  // Charge
  const allowDecimals = loadAllowsDecimals(model.type, model.perSide);
  const loadRequired = model.type === 'guidee' || model.type === 'libre';
  const loadMin = validateLoad(model.loadMin, 'loadMin', allowDecimals, issues);
  const loadMax = validateLoad(model.loadMax, 'loadMax', allowDecimals, issues);
  if (loadRequired && !model.loadMin.trim()) {
    issues.push({ field: 'loadMin', message: 'La charge est obligatoire.' });
  }
  if (!model.loadMin.trim() && model.loadMax.trim()) {
    issues.push({ field: 'loadMin', message: 'Renseignez la charge minimale avant la charge maximale.' });
  }
  if (loadMin !== null && loadMax !== null && loadMax < loadMin) {
    issues.push({
      field: 'loadMax',
      message: 'La charge maximale doit être supérieure ou égale à la charge minimale.'
    });
  }

  // Barre (type Libre uniquement)
  if (model.type === 'libre' && model.barWeight.trim()) {
    const bar = parseDecimal(model.barWeight);
    if (!DECIMAL_2_PATTERN.test(model.barWeight.trim()) || bar === null || bar <= 0) {
      issues.push({
        field: 'barWeight',
        message: 'Le poids de la barre doit être un nombre positif (2 décimales au maximum).'
      });
    }
  }

  // Séries × répétitions
  const setsText = model.sets.trim();
  const repsText = model.reps.trim();
  if (setsText && (parseInteger(setsText) ?? 0) <= 0) {
    issues.push({ field: 'sets', message: 'Le nombre de séries doit être un entier supérieur à 0.' });
  }
  if (repsText && (parseInteger(repsText) ?? 0) <= 0) {
    issues.push({ field: 'reps', message: 'Le nombre de répétitions doit être un entier supérieur à 0.' });
  }
  if (setsText && !repsText) {
    issues.push({ field: 'reps', message: 'Indiquez aussi le nombre de répétitions par série.' });
  }
  if (repsText && !setsText) {
    issues.push({ field: 'sets', message: 'Indiquez aussi le nombre de séries.' });
  }

  return issues;
}

function validateCardioSteps(steps: readonly CardioStepForm[], issues: FormIssue[]): void {
  if (steps.length === 0) {
    issues.push({ field: 'cardioSteps', message: 'Ajoutez au moins une étape.' });
    return;
  }
  steps.forEach((step, stepIndex) => {
    const duration = parseInteger(step.durationMin);
    if (duration === null || duration <= 0) {
      issues.push({
        field: 'cardioSteps',
        stepIndex,
        stepField: 'durationMin',
        message: `Étape ${stepIndex + 1} : la durée doit être un nombre entier de minutes supérieur à 0.`
      });
    }
    if (parseDecimal(step.speedKmh) === null) {
      issues.push({
        field: 'cardioSteps',
        stepIndex,
        stepField: 'speedKmh',
        message: `Étape ${stepIndex + 1} : la vitesse doit être un nombre positif (ex. : 5,5).`
      });
    }
    const incline = parseDecimal(step.inclinePct);
    if (incline === null || incline > MAX_INCLINE_PCT) {
      issues.push({
        field: 'cardioSteps',
        stepIndex,
        stepField: 'inclinePct',
        message: `Étape ${stepIndex + 1} : l'inclinaison doit être comprise entre 0 et ${MAX_INCLINE_PCT} %.`
      });
    }
  });
}

// ---------------------------------------------------------------------------
// Calculs et affichage
// ---------------------------------------------------------------------------

const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** Affichage français sans décimale inutile : 8 → « 8 », 6.25 → « 6,25 ». */
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function formatKg(value: number): string {
  return `${formatNumber(value)} kg`;
}

function formatRange(min: number, max?: number): string {
  return max !== undefined && max !== min ? `${formatNumber(min)}–${formatNumber(max)}` : formatNumber(min);
}

/** R4, R4 bis : charge totale (× 2 si par côté, + barre). `null` sans charge. */
export function totalLoad(perf: ExercisePerformance): { min: number; max?: number } | null {
  if (perf.loadMin === undefined) {
    return null;
  }
  const factor = perf.perSide ? 2 : 1;
  const bar = perf.barWeight ?? 0;
  const total = (load: number): number => load * factor + bar;
  return perf.loadMax !== undefined
    ? { min: total(perf.loadMin), max: total(perf.loadMax) }
    : { min: total(perf.loadMin) };
}

export interface LoadParts {
  /** « 30–35 kg » ou « 8 kg / côté ». */
  main: string;
  /** « barre 20 kg » le cas échéant. */
  bar?: string;
  /** « 16 kg au total » si par côté. */
  total?: string;
}

export function loadParts(perf: ExercisePerformance): LoadParts | null {
  if (perf.loadMin === undefined) {
    return null;
  }
  const range = formatRange(perf.loadMin, perf.loadMax);
  if (!perf.perSide) {
    return { main: `${range} kg` };
  }
  const total = totalLoad(perf);
  return {
    main: `${range} kg / côté`,
    ...(perf.barWeight !== undefined ? { bar: `barre ${formatKg(perf.barWeight)}` } : {}),
    ...(total ? { total: `${formatRange(total.min, total.max)} kg au total` } : {})
  };
}

/** « 30–35 kg », « 8 kg / côté · 16 kg au total », « 10 kg / côté + barre 20 kg · 40 kg au total ». */
export function formatLoad(perf: ExercisePerformance): string | null {
  const parts = loadParts(perf);
  if (!parts) {
    return null;
  }
  const head = parts.bar ? `${parts.main} + ${parts.bar}` : parts.main;
  return parts.total ? `${head} · ${parts.total}` : head;
}

/** R5 : « 4 × 10 · 40 reps ». */
export function formatSetsReps(perf: ExercisePerformance): string | null {
  if (perf.sets === undefined || perf.reps === undefined) {
    return null;
  }
  return `${perf.sets} × ${perf.reps} · ${perf.sets * perf.reps} reps`;
}

/** R6 : durée totale (min) et distance estimée (km). */
export function cardioTotals(steps: readonly CardioStep[]): { durationMin: number; distanceKm: number } {
  return steps.reduce(
    (acc, step) => ({
      durationMin: acc.durationMin + step.durationMin,
      distanceKm: acc.distanceKm + (step.durationMin / 60) * step.speedKmh
    }),
    { durationMin: 0, distanceKm: 0 }
  );
}

export function formatCardioStep(step: CardioStep): string {
  return `${step.durationMin} min · ${formatNumber(step.speedKmh)} km/h · ${formatNumber(step.inclinePct)} %`;
}

/** « 20 min · ≈ 1,67 km ». */
export function formatCardioTotals(steps: readonly CardioStep[]): string {
  const totals = cardioTotals(steps);
  return `${totals.durationMin} min · ≈ ${formatNumber(totals.distanceKm)} km`;
}

/** Résumé d'une performance sur une ligne (historique). */
export function formatPerformance(type: ExerciseType, perf: ExercisePerformance): string {
  if (type === 'cardio') {
    const steps = perf.cardioSteps ?? [];
    return steps.length ? `${steps.map(formatCardioStep).join(' → ')} (${formatCardioTotals(steps)})` : '—';
  }
  const parts = [formatLoad(perf), formatSetsReps(perf)].filter((part): part is string => part !== null);
  return parts.length ? parts.join(' · ') : 'Poids du corps';
}

// ---------------------------------------------------------------------------
// Historique (R7, R8)
// ---------------------------------------------------------------------------

function canonicalPerformance(perf: ExercisePerformance): string {
  return JSON.stringify([
    perf.loadMin ?? null,
    perf.loadMax !== undefined && perf.loadMax !== perf.loadMin ? perf.loadMax : null,
    perf.perSide === true,
    perf.barWeight ?? null,
    perf.sets ?? null,
    perf.reps ?? null,
    perf.cardioSteps?.length
      ? perf.cardioSteps.map(step => [step.durationMin, step.speedKmh, step.inclinePct])
      : null
  ]);
}

/** Comparaison structurelle normalisée (champ absent = non renseigné / `false`). */
export function isSamePerformance(a: ExercisePerformance, b: ExercisePerformance): boolean {
  return canonicalPerformance(a) === canonicalPerformance(b);
}

function sortHistory(history: readonly HistoryEntry[]): HistoryEntry[] {
  return [...history].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * R7 / R8 : renvoie l'historique mis à jour.
 * - `previous` null (création) ou performance modifiée → ajoute l'entrée du jour, ou remplace celle du jour.
 * - performance inchangée → historique inchangé.
 */
export function applyPerformanceChange(
  history: readonly HistoryEntry[],
  previous: ExercisePerformance | null,
  next: ExercisePerformance,
  today: string
): HistoryEntry[] {
  if (previous !== null && isSamePerformance(previous, next)) {
    return sortHistory(history);
  }
  const withoutToday = history.filter(entry => entry.date !== today);
  return sortHistory([{ date: today, performance: next }, ...withoutToday]);
}

export function removeHistoryEntry(history: readonly HistoryEntry[], date: string): HistoryEntry[] {
  return sortHistory(history.filter(entry => entry.date !== date));
}

// ---------------------------------------------------------------------------
// Liste : regroupement, filtres, catalogue (R10, R12, US7)
// ---------------------------------------------------------------------------

/** Minuscules, sans accents ni espaces superflus. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

const byName = (a: Exercise, b: Exercise): number =>
  a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });

export const CARDIO_GROUP_KEY = 'cardio';

export function zoneLabel(zone: MuscleZone): string {
  return MUSCLE_ZONES.find(z => z.value === zone)?.label ?? zone;
}

export function typeLabel(type: ExerciseType): string {
  return EXERCISE_TYPES.find(t => t.value === type)?.label ?? type;
}

/** R10 : groupes non vides, dans l'ordre de R2 (+ « Cardio ») ou de R1, triés par nom. */
export function groupExercises(list: readonly Exercise[], mode: GroupBy): ExerciseGroup[] {
  const groups: ExerciseGroup[] =
    mode === 'zone'
      ? [
          ...MUSCLE_ZONES.map(zone => ({
            key: zone.value,
            label: zone.label,
            exercises: list.filter(ex => ex.primaryZone === zone.value)
          })),
          {
            key: CARDIO_GROUP_KEY,
            label: 'Cardio',
            exercises: list.filter(ex => !ex.primaryZone)
          }
        ]
      : EXERCISE_TYPES.map(type => ({
          key: type.value,
          label: type.label,
          exercises: list.filter(ex => ex.type === type.value)
        }));

  return groups
    .filter(group => group.exercises.length > 0)
    .map(group => ({ ...group, exercises: [...group.exercises].sort(byName) }));
}

export interface ExerciseFilters {
  search: string;
  type: ExerciseType | 'all';
  zone: MuscleZone | 'all';
}

/** US7 : recherche sans casse ni accents ; filtre par zone principale ou secondaire. */
export function filterExercises(list: readonly Exercise[], filters: ExerciseFilters): Exercise[] {
  const term = normalizeText(filters.search);
  return list.filter(
    ex =>
      (!term || normalizeText(ex.name).includes(term)) &&
      (filters.type === 'all' || ex.type === filters.type) &&
      (filters.zone === 'all' || ex.primaryZone === filters.zone || ex.secondaryZones.includes(filters.zone))
  );
}

/** R12 : suggestions du catalogue (nom et alias), les noms qui commencent par la saisie en premier. */
export function searchCatalog(
  text: string,
  limit = 6,
  catalog: readonly CatalogEntry[] = EXERCISE_CATALOG
): CatalogEntry[] {
  const term = normalizeText(text);
  if (term.length < 2) {
    return [];
  }
  const score = (entry: CatalogEntry): number => {
    const name = normalizeText(entry.name);
    if (name.startsWith(term)) return 0;
    if (name.includes(term)) return 1;
    return entry.aliases.some(alias => normalizeText(alias).includes(term)) ? 2 : -1;
  };
  return catalog
    .map(entry => ({ entry, rank: score(entry) }))
    .filter(item => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.entry.name.localeCompare(b.entry.name, 'fr'))
    .slice(0, limit)
    .map(item => item.entry);
}

/** R12 : pré-remplit le formulaire depuis le catalogue (charges, réglages et notes conservés). */
export function draftFromCatalog(entry: CatalogEntry, base: ExerciseFormModel): ExerciseFormModel {
  const switchingToCardio = entry.type === 'cardio' && base.type !== 'cardio';
  return {
    ...base,
    name: entry.name,
    type: entry.type,
    primaryZone: entry.primaryZone ?? '',
    secondaryZones: [...entry.secondaryZones],
    perSide: entry.perSide ?? defaultPerSide(entry.type),
    barWeight: entry.barWeight !== undefined ? toInputText(entry.barWeight) : '',
    cardioSteps: switchingToCardio && base.cardioSteps.length === 0 ? [emptyCardioStep()] : base.cardioSteps,
    catalogId: entry.id
  };
}

/** Mémorisation du regroupement (CA14), tolérante aux valeurs invalides et aux erreurs de stockage. */
export function loadGroupBy(storage: Pick<Storage, 'getItem'> | null): GroupBy {
  try {
    const value = storage?.getItem(GROUP_BY_STORAGE_KEY);
    return value === 'type' ? 'type' : 'zone';
  } catch {
    return 'zone';
  }
}

export function saveGroupBy(storage: Pick<Storage, 'setItem'> | null, value: GroupBy): void {
  try {
    storage?.setItem(GROUP_BY_STORAGE_KEY, value);
  } catch {
    // Stockage indisponible (navigation privée…) : le choix ne sera simplement pas mémorisé.
  }
}

// ---------------------------------------------------------------------------
// Conversions (D6, D8)
// ---------------------------------------------------------------------------

function toInputText(value: number | undefined): string {
  return value === undefined ? '' : String(value).replace('.', ',');
}

function optionalNumber(text: string): number | undefined {
  return parseDecimal(text) ?? undefined;
}

export function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/** D8 : ne garde que les champs pertinents pour le type, sans `undefined`. */
export function cleanPerformance(type: ExerciseType, perf: ExercisePerformance): ExercisePerformance {
  if (type === 'cardio') {
    return { cardioSteps: (perf.cardioSteps ?? []).map(step => ({ ...step })) };
  }
  const barWeight = type === 'libre' ? perf.barWeight : undefined;
  const perSide = perf.perSide === true || barWeight !== undefined;
  const hasLoad = perf.loadMin !== undefined;
  const hasSetsReps = perf.sets !== undefined && perf.reps !== undefined;
  return withoutUndefined<ExercisePerformance>({
    loadMin: perf.loadMin,
    loadMax: hasLoad && perf.loadMax !== undefined && perf.loadMax !== perf.loadMin ? perf.loadMax : undefined,
    perSide: perSide ? true : undefined,
    barWeight,
    sets: hasSetsReps ? perf.sets : undefined,
    reps: hasSetsReps ? perf.reps : undefined
  });
}

function sortZones(zones: readonly MuscleZone[], exclude?: MuscleZone): MuscleZone[] {
  return MUSCLE_ZONES.map(z => z.value).filter(zone => zones.includes(zone) && zone !== exclude);
}

/** Formulaire (supposé valide) → données d'exercice propres. */
export function exerciseFromForm(model: ExerciseFormModel): ExerciseData {
  const primaryZone = model.primaryZone || undefined;
  const performance: ExercisePerformance =
    model.type === 'cardio'
      ? {
          cardioSteps: model.cardioSteps.map(step => ({
            durationMin: parseDecimal(step.durationMin) ?? 0,
            speedKmh: parseDecimal(step.speedKmh) ?? 0,
            inclinePct: parseDecimal(step.inclinePct) ?? 0
          }))
        }
      : {
          loadMin: optionalNumber(model.loadMin),
          loadMax: optionalNumber(model.loadMax),
          perSide: model.perSide,
          barWeight: optionalNumber(model.barWeight),
          sets: optionalNumber(model.sets),
          reps: optionalNumber(model.reps)
        };

  return withoutUndefined<ExerciseData>({
    name: model.name.trim(),
    type: model.type,
    primaryZone,
    secondaryZones: sortZones(model.secondaryZones, primaryZone),
    performance: cleanPerformance(model.type, performance),
    settings: model.settings.trim() || undefined,
    notes: model.notes.trim() || undefined,
    catalogId: model.catalogId || undefined
  });
}

/** Exercice → formulaire d'édition. */
export function formFromExercise(exercise: Exercise): ExerciseFormModel {
  const perf = exercise.performance;
  return {
    name: exercise.name,
    type: exercise.type,
    primaryZone: exercise.primaryZone ?? '',
    secondaryZones: [...exercise.secondaryZones],
    loadMin: toInputText(perf.loadMin),
    loadMax: toInputText(perf.loadMax),
    perSide: perf.perSide === true,
    barWeight: toInputText(perf.barWeight),
    sets: toInputText(perf.sets),
    reps: toInputText(perf.reps),
    cardioSteps: (perf.cardioSteps ?? []).map(step => ({
      durationMin: toInputText(step.durationMin),
      speedKmh: toInputText(step.speedKmh),
      inclinePct: toInputText(step.inclinePct)
    })),
    settings: exercise.settings ?? '',
    notes: exercise.notes ?? '',
    catalogId: exercise.catalogId ?? ''
  };
}

/** D8 : document Firestore propre (sans `id`, sans `undefined`, sans chaîne vide, sans champ hors type). */
export function toFirestoreExercise(exercise: Exercise): FirestoreExercise {
  const primaryZone = exercise.primaryZone || undefined;
  return withoutUndefined<FirestoreExercise>({
    name: exercise.name.trim(),
    type: exercise.type,
    primaryZone,
    secondaryZones: sortZones(exercise.secondaryZones, primaryZone),
    performance: cleanPerformance(exercise.type, exercise.performance),
    settings: exercise.settings?.trim() || undefined,
    notes: exercise.notes?.trim() || undefined,
    catalogId: exercise.catalogId || undefined,
    restSeconds: exercise.restSeconds,
    // L'historique garde ses performances passées telles quelles (même si le type a changé depuis).
    history: sortHistory(exercise.history).map(entry => ({
      date: entry.date,
      performance: withoutUndefined(entry.performance)
    })),
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  });
}
