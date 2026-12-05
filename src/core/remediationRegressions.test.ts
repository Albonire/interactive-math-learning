import test from 'node:test';
import assert from 'node:assert/strict';
import { DIAGNOSTIC_QUESTIONS, evaluateDiagnostic } from './diagnostic';
import { SYMBOLIC_LESSONS, evaluateMathExpression } from '../engines/symbolicEngine';
import { evaluateCodeLabSubmission } from '../engines/codelabEngine';
import {
  EMPTY_GAME,
  daysGoalMet,
  grantAward,
  isValidCalendarDay,
  sanitizeGame,
  type GameState,
} from '../storage/gameProgress';
import { isValidStudyDay, sanitizeStudyRhythm } from '../storage/studyRhythm';

test('diagnostic: correctIndex is distributed (not all 0) and M1 avoids Python syntax barrier', () => {
  const indices = new Set(DIAGNOSTIC_QUESTIONS.map((q) => q.correctIndex));
  assert.ok(indices.size >= 3, 'correctIndex should be distributed across options');
  const m1 = DIAGNOSTIC_QUESTIONS.find((q) => q.blockModuleId === 'M1');
  assert.ok(m1, 'M1 question must exist');
  assert.equal(m1.codeSnippet, undefined, 'M1 beginner diagnostic item must not require reading Python');
});

test('diagnostic: passing M1-M6 and failing M13 recommends M7 (never skips M7-M12); 9/9 recommends M28', () => {
  const answersPassFoundationsFailM13: Record<string, number> = {};
  const answersAllPerfect: Record<string, number> = {};
  for (const q of DIAGNOSTIC_QUESTIONS) {
    answersAllPerfect[q.id] = q.correctIndex;
    answersPassFoundationsFailM13[q.id] =
      q.blockModuleId === 'M13' ? ((q.correctIndex + 1) % 4) : q.correctIndex;
  }
  const rep1 = evaluateDiagnostic(answersPassFoundationsFailM13);
  assert.equal(rep1.recommendedEntryModule, 'M7');

  const rep2 = evaluateDiagnostic(answersAllPerfect);
  assert.equal(rep2.recommendedEntryModule, 'M28');

  // Unanswered questions must not produce false misconceptions
  const repEmpty = evaluateDiagnostic({});
  assert.equal(repEmpty.detectedMisconceptions.length, 0);
});

test('symbolicEngine: placeholderExpression never leaks targetExpression and sqrt(-9) fails domain', () => {
  for (const [sceneId, spec] of Object.entries(SYMBOLIC_LESSONS)) {
    assert.notEqual(
      spec.placeholderExpression.replace(/\s+/g, ''),
      spec.targetExpression.replace(/\s+/g, ''),
      `Scene ${sceneId} placeholder leaks the exact targetExpression`
    );
  }
  const negSqrt = evaluateMathExpression('sqrt(-9)', {});
  assert.ok(!Number.isFinite(negSqrt), 'sqrt(-9) must return NaN instead of silently clamping to 0');
});

test('codelabEngine: accepts mathematically equivalent commutative block orders', () => {
  // calc-autodiff: computing grad_y (ad-b4) before grad_x (ad-b3) is mathematically identical
  const res = evaluateCodeLabSubmission(
    'calc-autodiff',
    ['ad-b1', 'ad-b2', 'ad-b4', 'ad-b3'],
    { chain_x: 'both_branches' }
  );
  assert.equal(res.passed, true, 'Commutative grad_y/grad_x ordering must pass');
});

test('gameProgress: rejects invalid dates and prevents retroactive goal-7 spoofing', () => {
  assert.equal(isValidCalendarDay('9999-99-99'), false);
  assert.equal(isValidCalendarDay('2026-02-30'), false);
  assert.equal(isValidCalendarDay('2026-12-04'), true);

  // Earn 25 XP/day across 7 days while goal is 40 -> 0 days met
  let state: GameState = { ...EMPTY_GAME, goal: 40 };
  for (let d = 1; d <= 7; d++) {
    const day = `2026-11-0${d}`;
    state = grantAward(state, `k:${d}`, 25, day).state;
  }
  assert.equal(daysGoalMet(state), 0);
  // Lowering goal later to 20 must NOT retroactively turn those 7 days into met days
  const lowered = { ...state, goal: 20 as const };
  assert.equal(daysGoalMet(lowered), 0);

  // Prototype pollution and invalid dates are stripped
  const sanitized = sanitizeGame({
    awards: {
      __proto__: { xp: 10, day: '2026-12-01' },
      badDate: { xp: 10, day: '9999-99-99' },
      good: { xp: 10, day: '2026-12-01' },
    },
    goal: 40,
    achievements: {},
  });
  assert.deepEqual(Object.keys(sanitized.awards), ['good']);
});

test('studyRhythm: rejects invalid and far-future dates during sanitization', () => {
  assert.equal(isValidStudyDay('9999-99-99'), false);
  const clean = sanitizeStudyRhythm({
    activeDays: ['2026-11-20', '9999-99-99', '2099-01-01'],
    reviews: {
      M1: { stage: 0, due: '9999-99-99' },
      M2: { stage: 1, due: '2026-12-10' },
    },
  });
  assert.deepEqual(clean.activeDays, ['2026-11-20']);
  assert.deepEqual(Object.keys(clean.reviews), ['M2']);
});
