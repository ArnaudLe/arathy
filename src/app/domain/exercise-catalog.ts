import { CatalogEntry } from '../models/sport.models';

/**
 * Catalogue d'exercices types (spec 001, R12 ; plan §6).
 * Les ids sont stables : ne jamais les renommer (ils sont conservés dans `Exercise.catalogId`).
 */
export const EXERCISE_CATALOG: readonly CatalogEntry[] = [
  // Machines guidées et poulies
  { id: 'chest-press', name: 'Chest press', aliases: ['développé machine'], type: 'guidee', primaryZone: 'pectoraux', secondaryZones: ['triceps', 'epaules'] },
  { id: 'pectoral', name: 'Pectoral', aliases: ['pec deck', 'butterfly', 'écarté machine'], type: 'guidee', primaryZone: 'pectoraux', secondaryZones: ['epaules'] },
  { id: 'shoulder-press', name: 'Shoulder press', aliases: ['développé épaules machine'], type: 'guidee', primaryZone: 'epaules', secondaryZones: ['triceps'] },
  { id: 'iso-lateral-low-row', name: 'Iso-lateral low row', aliases: ['hammer strength', 'rowing machine', 'tirage bas'], type: 'guidee', primaryZone: 'dos', secondaryZones: ['biceps', 'epaules'], perSide: true },
  { id: 'tirage-vertical', name: 'Tirage vertical', aliases: ['lat pulldown'], type: 'guidee', primaryZone: 'dos', secondaryZones: ['biceps'] },
  { id: 'tirage-horizontal', name: 'Tirage horizontal', aliases: ['seated row', 'tirage poulie basse'], type: 'guidee', primaryZone: 'dos', secondaryZones: ['biceps', 'epaules'] },
  { id: 'leg-press', name: 'Leg press', aliases: ['presse à cuisses'], type: 'guidee', primaryZone: 'quadriceps', secondaryZones: ['fessiers', 'ischio-jambiers'] },
  { id: 'leg-extension', name: 'Leg extension', aliases: ['extension jambes'], type: 'guidee', primaryZone: 'quadriceps', secondaryZones: [] },
  { id: 'leg-curl', name: 'Leg curl', aliases: ['flexion jambes'], type: 'guidee', primaryZone: 'ischio-jambiers', secondaryZones: ['mollets'] },
  { id: 'adductor', name: 'Adductor', aliases: ['adducteurs'], type: 'guidee', primaryZone: 'adducteurs-abducteurs', secondaryZones: [] },
  { id: 'abductor', name: 'Abductor', aliases: ['abducteurs'], type: 'guidee', primaryZone: 'adducteurs-abducteurs', secondaryZones: ['fessiers'] },
  { id: 'mollets-machine', name: 'Mollets (machine)', aliases: ['calf raise'], type: 'guidee', primaryZone: 'mollets', secondaryZones: [] },
  { id: 'triceps-poulie', name: 'Triceps (poulie)', aliases: ['pushdown', 'extension triceps poulie'], type: 'guidee', primaryZone: 'triceps', secondaryZones: [] },
  { id: 'biceps-curl-poulie', name: 'Biceps curl (poulie)', aliases: ['curl poulie'], type: 'guidee', primaryZone: 'biceps', secondaryZones: ['avant-bras'] },
  { id: 'biceps-curl-machine', name: 'Biceps curl (machine)', aliases: ['curl pupitre machine'], type: 'guidee', primaryZone: 'biceps', secondaryZones: ['avant-bras'] },
  { id: 'abdos-hammer-strength', name: 'Abdos Hammer Strength', aliases: ['crunch machine', 'abdominal machine'], type: 'guidee', primaryZone: 'abdominaux', secondaryZones: [] },
  { id: 'extension-lombaires-machine', name: 'Extension lombaires (machine)', aliases: ['back extension'], type: 'guidee', primaryZone: 'lombaires', secondaryZones: ['fessiers'] },

  // Poids libres
  { id: 'biceps-curl-halteres', name: 'Biceps curl (haltères)', aliases: ['curl biceps'], type: 'libre', primaryZone: 'biceps', secondaryZones: ['avant-bras'], perSide: true },
  { id: 'developpe-epaules-halteres', name: 'Développé épaules (haltères)', aliases: ['développé militaire', 'shoulder press haltères'], type: 'libre', primaryZone: 'epaules', secondaryZones: ['triceps'], perSide: true },
  { id: 'arnold-press', name: 'Arnold press', aliases: ['développé arnold'], type: 'libre', primaryZone: 'epaules', secondaryZones: ['triceps'], perSide: true },
  { id: 'elevations-laterales', name: 'Élévations latérales', aliases: ['lateral raise'], type: 'libre', primaryZone: 'epaules', secondaryZones: [], perSide: true },
  { id: 'curl-marteau', name: 'Curl marteau', aliases: ['hammer curl'], type: 'libre', primaryZone: 'biceps', secondaryZones: ['avant-bras'], perSide: true },
  { id: 'curl-barre-ez', name: 'Curl barre EZ', aliases: ['curl barre'], type: 'libre', primaryZone: 'biceps', secondaryZones: ['avant-bras'], perSide: true, barWeight: 10 },
  { id: 'developpe-couche-barre', name: 'Développé couché barre', aliases: ['bench press'], type: 'libre', primaryZone: 'pectoraux', secondaryZones: ['triceps', 'epaules'], perSide: true, barWeight: 20 },
  { id: 'developpe-couche-halteres', name: 'Développé couché haltères', aliases: ['dumbbell press'], type: 'libre', primaryZone: 'pectoraux', secondaryZones: ['triceps', 'epaules'], perSide: true },
  { id: 'developpe-incline-halteres', name: 'Développé incliné haltères', aliases: ['incline press', 'développé couché incliné'], type: 'libre', primaryZone: 'pectoraux', secondaryZones: ['epaules', 'triceps'], perSide: true },
  { id: 'rowing-haltere', name: 'Rowing haltère', aliases: ['dumbbell row'], type: 'libre', primaryZone: 'dos', secondaryZones: ['biceps'], perSide: true },
  { id: 'extension-triceps-haltere', name: 'Extension triceps haltère', aliases: ['triceps nuque'], type: 'libre', primaryZone: 'triceps', secondaryZones: [], perSide: true },
  { id: 'squat-barre', name: 'Squat barre', aliases: ['squat'], type: 'libre', primaryZone: 'quadriceps', secondaryZones: ['fessiers', 'ischio-jambiers', 'lombaires'], perSide: true, barWeight: 20 },
  { id: 'souleve-de-terre', name: 'Soulevé de terre', aliases: ['deadlift'], type: 'libre', primaryZone: 'ischio-jambiers', secondaryZones: ['fessiers', 'lombaires', 'dos'], perSide: true, barWeight: 20 },
  { id: 'fentes-halteres', name: 'Fentes haltères', aliases: ['lunges'], type: 'libre', primaryZone: 'quadriceps', secondaryZones: ['fessiers', 'ischio-jambiers'], perSide: true },
  { id: 'hip-thrust-barre', name: 'Hip thrust barre', aliases: ['hip thrust'], type: 'libre', primaryZone: 'fessiers', secondaryZones: ['ischio-jambiers'], perSide: true, barWeight: 20 },

  // Poids du corps
  { id: 'pompes', name: 'Pompes', aliases: ['push-up'], type: 'poids-du-corps', primaryZone: 'pectoraux', secondaryZones: ['triceps', 'epaules'] },
  { id: 'tractions', name: 'Tractions', aliases: ['pull-up'], type: 'poids-du-corps', primaryZone: 'dos', secondaryZones: ['biceps'] },
  { id: 'dips', name: 'Dips', aliases: [], type: 'poids-du-corps', primaryZone: 'triceps', secondaryZones: ['pectoraux', 'epaules'] },
  { id: 'gainage', name: 'Gainage (planche)', aliases: ['plank'], type: 'poids-du-corps', primaryZone: 'abdominaux', secondaryZones: ['lombaires'] },
  { id: 'crunch', name: 'Crunch', aliases: ['abdos au sol'], type: 'poids-du-corps', primaryZone: 'abdominaux', secondaryZones: [] },

  // Cardio
  { id: 'tapis-de-course', name: 'Tapis de course', aliases: ['treadmill', 'marche', 'course'], type: 'cardio', secondaryZones: [] },
  { id: 'velo', name: 'Vélo', aliases: ["vélo d'appartement", 'bike'], type: 'cardio', secondaryZones: [] },
  { id: 'velo-elliptique', name: 'Vélo elliptique', aliases: ['elliptique'], type: 'cardio', secondaryZones: [] },
  { id: 'rameur', name: 'Rameur', aliases: ['rowing'], type: 'cardio', secondaryZones: [] },
  { id: 'stepper', name: 'Stepper', aliases: [], type: 'cardio', secondaryZones: [] }
];
