import { describe, expect, it } from 'vitest';
import { EXERCISE_CATALOG } from './exercise-catalog';

/** Ids figés : un id ne doit jamais être renommé (il est conservé dans `Exercise.catalogId`). */
const STABLE_IDS = [
  'chest-press', 'pectoral', 'shoulder-press', 'iso-lateral-low-row', 'tirage-vertical',
  'tirage-horizontal', 'leg-press', 'leg-extension', 'leg-curl', 'adductor', 'abductor',
  'mollets-machine', 'triceps-poulie', 'biceps-curl-poulie', 'biceps-curl-machine',
  'abdos-hammer-strength', 'extension-lombaires-machine', 'biceps-curl-halteres',
  'developpe-epaules-halteres', 'arnold-press', 'elevations-laterales', 'curl-marteau',
  'curl-barre-ez', 'developpe-couche-barre', 'developpe-couche-halteres',
  'developpe-incline-halteres', 'rowing-haltere', 'extension-triceps-haltere', 'squat-barre',
  'souleve-de-terre', 'fentes-halteres', 'hip-thrust-barre', 'pompes', 'tractions', 'dips',
  'gainage', 'crunch', 'tapis-de-course', 'velo', 'velo-elliptique', 'rameur', 'stepper'
];

/** Exercices pratiqués aujourd'hui par l'utilisateur (★ du plan §6). */
const USER_EXERCISES = [
  'biceps-curl-halteres', 'developpe-epaules-halteres', 'leg-extension', 'chest-press',
  'shoulder-press', 'iso-lateral-low-row', 'triceps-poulie', 'biceps-curl-poulie', 'leg-curl',
  'pectoral', 'abdos-hammer-strength', 'adductor', 'abductor', 'leg-press', 'tapis-de-course'
];

describe('EXERCISE_CATALOG', () => {
  const ids = EXERCISE_CATALOG.map(entry => entry.id);

  it('contient les 42 exercices du plan, avec des ids uniques', () => {
    expect(EXERCISE_CATALOG).toHaveLength(42);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('conserve des ids stables', () => {
    expect([...ids].sort()).toEqual([...STABLE_IDS].sort());
  });

  it('contient tous les exercices pratiqués par l’utilisateur', () => {
    for (const id of USER_EXERCISES) {
      expect(ids).toContain(id);
    }
  });

  it('respecte les règles de zones (R2)', () => {
    for (const entry of EXERCISE_CATALOG) {
      if (entry.type !== 'cardio') {
        expect(entry.primaryZone, entry.id).toBeDefined();
      }
      if (entry.primaryZone) {
        expect(entry.secondaryZones, entry.id).not.toContain(entry.primaryZone);
      }
      expect(new Set(entry.secondaryZones).size, entry.id).toBe(entry.secondaryZones.length);
    }
  });

  it('réserve la barre au type Libre, toujours « par côté », et rien au cardio', () => {
    for (const entry of EXERCISE_CATALOG) {
      if (entry.barWeight !== undefined) {
        expect(entry.type, entry.id).toBe('libre');
        expect(entry.perSide, entry.id).toBe(true);
      }
      if (entry.type === 'cardio') {
        expect(entry.perSide, entry.id).toBeUndefined();
        expect(entry.secondaryZones, entry.id).toEqual([]);
      }
    }
  });
});
