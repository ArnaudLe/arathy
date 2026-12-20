import { describe, expect, it } from 'vitest';
import { ActiveSession } from '../models/session.models';
import { Exercise } from '../models/sport.models';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  addTimerSeconds,
  advance,
  buildWorkoutSession,
  clampRest,
  createActiveSession,
  currentItem,
  doneItems,
  finishEarly,
  formatDuration,
  formatTimer,
  goToPrevious,
  markSaved,
  needsWrite,
  parseActiveSession,
  pauseTimer,
  pendingPerformance,
  progression,
  progressionSymbol,
  remainingMs,
  restSecondsOf,
  resumeTimer,
  setCurrentRest,
  setDraft,
  startTimer,
  stepRest,
  stopTimer,
  timerStatus,
  toFirestoreSession,
  toggleSelection,
  unsavedItems,
  zonesWorked
} from './session-logic';
import { formatPerformance } from './sport-logic';

// ---------------------------------------------------------------------------
// Exemple de référence (spec 002, §9)
// ---------------------------------------------------------------------------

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
  settings: 'position 5',
  history: []
};

const bicepsCurl: Exercise = {
  id: 'curl',
  name: 'Biceps curl',
  type: 'libre',
  primaryZone: 'biceps',
  secondaryZones: ['avant-bras'],
  performance: { loadMin: 8, perSide: true },
  restSeconds: 45,
  history: []
};

const treadmill: Exercise = {
  id: 'tapis',
  name: 'Tapis de course',
  type: 'cardio',
  secondaryZones: [],
  performance: {
    cardioSteps: [
      { durationMin: 10, speedKmh: 5, inclinePct: 10 },
      { durationMin: 10, speedKmh: 5, inclinePct: 12.5 }
    ]
  },
  history: []
};

const START = '2026-12-20T18:00:00.000Z';
const END = '2026-12-20T18:52:00.000Z';

function referenceSession(): ActiveSession {
  return createActiveSession('uid-1', [legExtension, chestPress, bicepsCurl, treadmill], START);
}

// ---------------------------------------------------------------------------

describe('préparation (R1–R3)', () => {
  it('garde l’ordre des coches et renumérote au retrait (CA2)', () => {
    let selected: string[] = [];
    selected = toggleSelection(selected, 'leg');
    selected = toggleSelection(selected, 'chest');
    selected = toggleSelection(selected, 'curl');
    expect(selected).toEqual(['leg', 'chest', 'curl']);
    expect(toggleSelection(selected, 'chest')).toEqual(['leg', 'curl']);
  });

  it('liste les zones travaillées, secondaires hors principales, par région (R2, CA1)', () => {
    const zones = zonesWorked([legExtension, chestPress, treadmill]);
    expect(zones.primary).toEqual(['pectoraux', 'quadriceps']);
    expect(zones.secondary).toEqual(['epaules', 'triceps']);
    expect(zones.byRegion.map(region => region.region)).toEqual(['haut-du-corps', 'bas-du-corps']);
    expect(zones.byRegion[0]).toMatchObject({ primary: ['pectoraux'], secondary: ['epaules', 'triceps'] });
  });

  it('ne compte pas une zone secondaire déjà principale', () => {
    const zones = zonesWorked([chestPress, { primaryZone: 'triceps', secondaryZones: [] }]);
    expect(zones.primary).toEqual(['pectoraux', 'triceps']);
    expect(zones.secondary).toEqual(['epaules']);
  });

  it('crée la séance dans l’ordre choisi, avec instantanés et brouillons', () => {
    const session = referenceSession();
    expect(session.items.map(item => item.snapshot.name)).toEqual([
      'Leg extension',
      'Chest press',
      'Biceps curl',
      'Tapis de course'
    ]);
    expect(session).toMatchObject({ phase: 'running', currentIndex: 0, uid: 'uid-1', startedAt: START });
    expect(session.items[0].draft.loadMin).toBe('25');
    expect(session.items[0].snapshot.settings).toBe('siège 3, boudin 5');
    expect(session.items.every(item => item.status === 'pending' && item.saved)).toBe(true);
    expect(session.timer).toEqual({ durationSec: 60 });
  });
});

describe('temps de récupération (R14, R15)', () => {
  it('vaut 60 s par défaut, sinon la valeur mémorisée (CA4, CA5)', () => {
    expect(restSecondsOf(legExtension)).toBe(60);
    expect(restSecondsOf(bicepsCurl)).toBe(45);
    expect(referenceSession().items[2].snapshot.restSeconds).toBe(45);
  });

  it('avance par pas de 15 s entre 15 s et 10 min', () => {
    expect(stepRest(60, 1)).toBe(75);
    expect(stepRest(15, -1)).toBe(15);
    expect(stepRest(600, 1)).toBe(600);
    expect(clampRest(97)).toBe(90);
    expect(clampRest(98)).toBe(105);
    expect(clampRest(Number.NaN)).toBe(60);
  });

  it('applique la nouvelle durée à l’exercice en cours et au chronomètre (1:30, CA5)', () => {
    const session = setCurrentRest(referenceSession(), 90);
    expect(session.items[0].snapshot.restSeconds).toBe(90);
    expect(session.items[1].snapshot.restSeconds).toBe(60);
    expect(session.timer.durationSec).toBe(90);
  });
});

describe('chronomètre (R16, plan D6)', () => {
  const t0 = 1_000_000;

  it('décompte à partir de l’horodatage de fin, même après 30 s « en arrière-plan » (CA6)', () => {
    const timer = startTimer({ durationSec: 60 }, t0);
    expect(timerStatus(timer, t0)).toBe('running');
    expect(formatTimer(remainingMs(timer, t0 + 30_000))).toBe('0:30');
    expect(timerStatus(timer, t0 + 60_000)).toBe('finished');
    expect(remainingMs(timer, t0 + 90_000)).toBe(0);
  });

  it('se met en pause, reprend, ajoute 15 s et s’arrête', () => {
    let timer = startTimer({ durationSec: 60 }, t0);
    timer = pauseTimer(timer, t0 + 20_000);
    expect(timerStatus(timer, t0 + 99_000)).toBe('paused');
    expect(remainingMs(timer, t0 + 99_000)).toBe(40_000);
    timer = resumeTimer(timer, t0 + 100_000);
    expect(remainingMs(timer, t0 + 110_000)).toBe(30_000);
    timer = addTimerSeconds(timer, 15, t0 + 110_000);
    expect(remainingMs(timer, t0 + 110_000)).toBe(45_000);
    expect(stopTimer(timer)).toEqual({ durationSec: 60 });
  });

  it('+15 s relance un chronomètre terminé, et ne fait rien au repos', () => {
    const finished = startTimer({ durationSec: 60 }, t0);
    expect(remainingMs(addTimerSeconds(finished, 15, t0 + 70_000), t0 + 70_000)).toBe(15_000);
    expect(addTimerSeconds({ durationSec: 60 }, 15, t0)).toEqual({ durationSec: 60 });
  });

  it('formate le temps restant', () => {
    expect(formatTimer(90_000)).toBe('1:30');
    expect(formatTimer(500)).toBe('0:01');
    expect(formatTimer(0)).toBe('0:00');
    expect(formatTimer(600_000)).toBe('10:00');
  });
});

describe('déroulé (R6–R11)', () => {
  it('refuse une charge invalide avec le message du formulaire (CA9)', () => {
    const session = referenceSession();
    const item = { ...session.items[1], draft: { ...session.items[1].draft, loadMin: '32,5' } };
    const result = pendingPerformance(item);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].message).toContain('nombre entier de kg');
    }
  });

  it('n’écrit rien sans modification, écrit si la charge change (CA7, CA8)', () => {
    const session = referenceSession();
    const unchanged = pendingPerformance(session.items[1]);
    expect(unchanged.ok && needsWrite(unchanged.performance, chestPress.performance)).toBe(false);

    const changed = pendingPerformance({
      ...session.items[1],
      draft: { ...session.items[1].draft, loadMin: '35', loadMax: '40' }
    });
    expect(changed.ok && changed.performance).toEqual({ loadMin: 35, loadMax: 40 });
    expect(changed.ok && needsWrite(changed.performance, chestPress.performance)).toBe(true);
  });

  it('passe à l’exercice suivant, arrête le chronomètre et prend la durée du suivant', () => {
    let session = referenceSession();
    session = { ...session, timer: startTimer(session.timer, 0) };
    session = advance(session, 'done', null, END);
    expect(session.currentIndex).toBe(1);
    expect(session.items[0].status).toBe('done');
    expect(session.timer).toEqual({ durationSec: 60 });
    session = advance(session, 'done', { loadMin: 35, loadMax: 40 }, END);
    expect(session.items[1]).toMatchObject({ savedPerformance: { loadMin: 35, loadMax: 40 }, saved: false });
    expect(session.timer).toEqual({ durationSec: 45 });
    expect(currentItem(session)?.snapshot.name).toBe('Biceps curl');
  });

  it('passe au récapitulatif après le dernier exercice', () => {
    let session = referenceSession();
    for (let i = 0; i < 4; i++) {
      session = advance(session, 'done', null, END);
    }
    expect(session).toMatchObject({ phase: 'recap', endedAt: END });
  });

  it('revient en arrière, y compris depuis le récapitulatif (R10)', () => {
    let session = referenceSession();
    expect(goToPrevious(session)).toBe(session);
    session = advance(session, 'done', null, END);
    expect(goToPrevious(session).currentIndex).toBe(0);
    session = finishEarly(session, END);
    const back = goToPrevious(session);
    expect(back).toMatchObject({ phase: 'running', currentIndex: 3 });
    expect(back.endedAt).toBeUndefined();
  });

  it('confirme une écriture et liste celles à rejouer (plan D4)', () => {
    let session = advance(referenceSession(), 'done', { loadMin: 30, sets: 4, reps: 12 }, END);
    expect(unsavedItems(session).map(item => item.exerciseId)).toEqual(['leg']);
    session = markSaved(session, 'leg', { loadMin: 99 });
    expect(unsavedItems(session)).toHaveLength(1);
    session = markSaved(session, 'leg', { loadMin: 30, sets: 4, reps: 12 });
    expect(unsavedItems(session)).toHaveLength(0);
  });

  it('modifie le brouillon d’un exercice sans toucher aux autres', () => {
    const session = referenceSession();
    const updated = setDraft(session, 1, { ...session.items[1].draft, loadMin: '40' });
    expect(updated.items[1].draft.loadMin).toBe('40');
    expect(updated.items[0]).toBe(session.items[0]);
  });
});

describe('récapitulatif (R19–R22)', () => {
  function playedReference(): ActiveSession {
    let session = referenceSession();
    session = advance(session, 'done', null, END); // Leg extension
    session = advance(session, 'done', { loadMin: 35, loadMax: 40 }, END); // Chest press
    session = advance(session, 'skipped', null, END); // Biceps curl passé
    session = advance(session, 'done', null, END); // Tapis
    return { ...session, note: '  Bonne séance  ' };
  }

  it('reprend l’exemple de référence : durée, statuts, progression, zones (CA10)', () => {
    const workout = buildWorkoutSession(playedReference(), END);
    expect(workout.durationSec).toBe(52 * 60);
    expect(formatDuration(workout.durationSec)).toBe('52 min');
    expect(workout.note).toBe('Bonne séance');
    expect(workout.items.map(item => item.status)).toEqual(['done', 'done', 'skipped', 'done']);

    const chest = workout.items[1];
    expect(chest.after).toEqual({ loadMin: 35, loadMax: 40 });
    expect(workout.items[0].after).toBeUndefined();
    const line = `${formatPerformance(chest.type, chest.before)} → ${formatPerformance(chest.type, chest.after!)} ${progressionSymbol(progression(chest.type, chest.before, chest.after!))}`;
    expect(line).toBe('30–35 kg → 35–40 kg ▲');

    const zones = zonesWorked(doneItems(workout));
    expect(zones.primary).toEqual(['pectoraux', 'quadriceps']);
    expect(zones.secondary).toEqual(['epaules', 'triceps']);
  });

  it('marque « non faits » les exercices non atteints (R11, CA14)', () => {
    const session = finishEarly(advance(referenceSession(), 'done', null, END), END);
    expect(buildWorkoutSession(session, END).items.map(item => item.status)).toEqual([
      'done',
      'not-done',
      'not-done',
      'not-done'
    ]);
  });

  it('n’indique pas de progression si la valeur est revenue à la référence', () => {
    const session = advance(referenceSession(), 'done', { loadMin: 25, loadMax: 30, sets: 4, reps: 10 }, END);
    expect(buildWorkoutSession(session, END).items[0].after).toBeUndefined();
  });

  it('produit un document Firestore sans id, sans undefined, performances nettoyées', () => {
    const workout = { ...buildWorkoutSession(playedReference(), END), id: 'x' };
    workout.items[2] = { ...workout.items[2], before: { loadMin: 8, perSide: true, cardioSteps: [] } };
    const doc = toFirestoreSession(workout);
    expect('id' in doc).toBe(false);
    expect(JSON.stringify(doc)).not.toContain('undefined');
    expect(doc.items[2].before).toEqual({ loadMin: 8, perSide: true });
    expect(doc.items[3].before).toEqual(treadmill.performance);
  });

  it('formate les durées', () => {
    expect(formatDuration(30)).toBe('< 1 min');
    expect(formatDuration(3900)).toBe('1 h 05');
  });

  it('calcule la progression en charge, en volume et en cardio', () => {
    expect(progression('guidee', { loadMin: 30 }, { loadMin: 25 })).toBe('down');
    expect(progression('guidee', { loadMin: 30, sets: 3, reps: 10 }, { loadMin: 30, sets: 4, reps: 10 })).toBe('up');
    expect(progression('libre', { loadMin: 8, perSide: true }, { loadMin: 8, perSide: true })).toBe('same');
    const faster = { cardioSteps: [{ durationMin: 20, speedKmh: 6, inclinePct: 10 }] };
    expect(progression('cardio', treadmill.performance, faster)).toBe('up');
  });
});

describe('persistance locale (R12, plan D1)', () => {
  it('relit une séance sauvegardée (CA12)', () => {
    const session = advance(referenceSession(), 'done', null, END);
    expect(parseActiveSession(JSON.stringify(session), 'uid-1')).toEqual(session);
  });

  it('ignore une séance absente, illisible, d’une autre version ou d’un autre compte', () => {
    const session = referenceSession();
    expect(ACTIVE_SESSION_STORAGE_KEY).toBe('arathy.sport.activeSession');
    expect(parseActiveSession(null, 'uid-1')).toBeNull();
    expect(parseActiveSession('{pas du json', 'uid-1')).toBeNull();
    expect(parseActiveSession(JSON.stringify({ ...session, version: 2 }), 'uid-1')).toBeNull();
    expect(parseActiveSession(JSON.stringify(session), 'uid-2')).toBeNull();
    expect(parseActiveSession(JSON.stringify({ ...session, currentIndex: 9 }), 'uid-1')).toBeNull();
    expect(parseActiveSession(JSON.stringify({ ...session, items: [{ exerciseId: 'x' }] }), 'uid-1')).toBeNull();
  });
});
