/** Façon dont un exercice est réalisé (spec 001, R1). */
export type ExerciseType = 'guidee' | 'libre' | 'poids-du-corps' | 'cardio';

/** Zone musculaire travaillée (spec 001, R2). */
export type MuscleZone =
  | 'pectoraux'
  | 'dos'
  | 'epaules'
  | 'biceps'
  | 'triceps'
  | 'avant-bras'
  | 'abdominaux'
  | 'lombaires'
  | 'quadriceps'
  | 'ischio-jambiers'
  | 'fessiers'
  | 'mollets'
  | 'adducteurs-abducteurs';

export type BodyRegion = 'haut-du-corps' | 'tronc' | 'bas-du-corps';

export interface CardioStep {
  /** Durée en minutes (entier > 0). */
  durationMin: number;
  /** Vitesse en km/h (≥ 0, décimales autorisées). */
  speedKmh: number;
  /** Inclinaison en % (0–30, décimales autorisées). */
  inclinePct: number;
}

/** Ce qui constitue la « performance » d'un exercice (R7 : son changement alimente l'historique). */
export interface ExercisePerformance {
  loadMin?: number;
  loadMax?: number;
  perSide?: boolean;
  barWeight?: number;
  sets?: number;
  reps?: number;
  cardioSteps?: CardioStep[];
}

export interface HistoryEntry {
  /** Date locale au format YYYY-MM-DD. */
  date: string;
  performance: ExercisePerformance;
}

export interface Exercise {
  id?: string;
  name: string;
  type: ExerciseType;
  /** Obligatoire hors cardio (R2). */
  primaryZone?: MuscleZone;
  secondaryZones: MuscleZone[];
  performance: ExercisePerformance;
  settings?: string;
  notes?: string;
  catalogId?: string;
  /** Temps de récupération entre deux séries, en secondes (spec 002, R14 : 60 s si absent). */
  restSeconds?: number;
  /** Trié du plus récent au plus ancien, au plus une entrée par jour (R8). */
  history: HistoryEntry[];
  createdAt?: string;
  updatedAt?: string;
}

/** Exercice type du catalogue fourni par l'application (R12). */
export interface CatalogEntry {
  /** Identifiant stable : ne jamais renommer. */
  id: string;
  name: string;
  aliases: string[];
  type: ExerciseType;
  primaryZone?: MuscleZone;
  secondaryZones: MuscleZone[];
  perSide?: boolean;
  barWeight?: number;
}

export type GroupBy = 'zone' | 'type';

export interface ExerciseGroup {
  key: string;
  label: string;
  exercises: Exercise[];
}

export const EXERCISE_TYPES: readonly { value: ExerciseType; label: string }[] = [
  { value: 'guidee', label: 'Guidée' },
  { value: 'libre', label: 'Libre' },
  { value: 'poids-du-corps', label: 'Poids du corps' },
  { value: 'cardio', label: 'Cardio' }
];

export const BODY_REGIONS: readonly { value: BodyRegion; label: string }[] = [
  { value: 'haut-du-corps', label: 'Haut du corps' },
  { value: 'tronc', label: 'Tronc' },
  { value: 'bas-du-corps', label: 'Bas du corps' }
];

export const MUSCLE_ZONES: readonly { value: MuscleZone; label: string; region: BodyRegion }[] = [
  { value: 'pectoraux', label: 'Pectoraux', region: 'haut-du-corps' },
  { value: 'dos', label: 'Dos', region: 'haut-du-corps' },
  { value: 'epaules', label: 'Épaules', region: 'haut-du-corps' },
  { value: 'biceps', label: 'Biceps', region: 'haut-du-corps' },
  { value: 'triceps', label: 'Triceps', region: 'haut-du-corps' },
  { value: 'avant-bras', label: 'Avant-bras', region: 'haut-du-corps' },
  { value: 'abdominaux', label: 'Abdominaux', region: 'tronc' },
  { value: 'lombaires', label: 'Lombaires', region: 'tronc' },
  { value: 'quadriceps', label: 'Quadriceps', region: 'bas-du-corps' },
  { value: 'ischio-jambiers', label: 'Ischio-jambiers', region: 'bas-du-corps' },
  { value: 'fessiers', label: 'Fessiers', region: 'bas-du-corps' },
  { value: 'mollets', label: 'Mollets', region: 'bas-du-corps' },
  { value: 'adducteurs-abducteurs', label: 'Adducteurs / abducteurs', region: 'bas-du-corps' }
];
