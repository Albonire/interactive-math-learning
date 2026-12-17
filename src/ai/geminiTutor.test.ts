import { describe, it } from 'node:test';
import { pages } from '../history/data/chapters';
import assert from 'node:assert/strict';
import {
  TUTOR_MODEL,
  buildTutorSystemInstruction,
  buildTutorUserPrompt,
  getContextBadgeLabel,
  getQuickActionsForView,
  parse3DParamSuggestion,
  splitMathSegments,
  type TutorContext,
  type TutorParamSpec,
} from './geminiTutor';

const SPAN_SPECS: TutorParamSpec[] = [
  { id: 'c1', label: 'c₁ (peso v₁)', min: -2, max: 2, step: 0.1 },
  { id: 'c2', label: 'c₂ (peso v₂)', min: -2, max: 2, step: 0.1 },
  { id: 'collinear', label: 'Colinealidad', min: 0, max: 1, step: 0.05 },
];

describe('geminiTutor contextual prompts and quick actions', () => {
  it('uses gemini-2.5-flash and provides 3 contextual quick actions per view', () => {
    assert.equal(TUTOR_MODEL, 'gemini-2.5-flash');
    assert.equal(getQuickActionsForView('module').length, 3);
    assert.equal(getQuickActionsForView('lab3d').length, 3);
    assert.equal(getQuickActionsForView('history').length, 3);

    assert.equal(getQuickActionsForView('module')[0].label, 'Explícame con una analogía');
    assert.equal(getQuickActionsForView('lab3d')[2].label, 'Proponer un experimento 3D');
    assert.equal(getQuickActionsForView('history')[0].label, '¿Cómo lo usamos hoy?');
  });

  it('formats concise context badge labels for module, lab3d, and history', () => {
    assert.equal(
      getContextBadgeLabel({ appView: 'module', moduleId: 'M1', moduleTitle: 'Bases y representación' }),
      'M1 · Bases y representación'
    );
    assert.equal(
      getContextBadgeLabel({ appView: 'lab3d', sceneId: 'lin-span', sceneTitle: 'Span' }),
      'Lab 3D · Span'
    );
    assert.equal(
      getContextBadgeLabel({ appView: 'history' }),
      'Historia · Tiempo matemático'
    );
  });

  it('gives every era a contextual reading challenge and a historically grounded prompt', () => {
    for (const page of pages) {
      assert.ok(page.lead && page.question && page.hint && page.accent && page.heading, page.id);
      const context: TutorContext = {
        appView: 'history',
        sceneTitle: page.heading + ' ' + page.accent,
        pageContext: page.story,
        history_question: page.question,
      };
      assert.ok(getContextBadgeLabel(context).includes(page.accent));
      const prompt = buildTutorUserPrompt('Dame una pista', context);
      assert.ok(prompt.includes(page.story) && prompt.includes(page.question), page.id);
      assert.match(buildTutorSystemInstruction(context), /hipótesis/);
    }
  });

  it('builds a Spanish Socratic system instruction with LaTeX rules and Lab 3D JSON contract', () => {
    const labCtx: TutorContext = {
      appView: 'lab3d',
      sceneId: 'lin-span',
      sceneTitle: 'Span y Combinación Lineal',
      paramSpecs: SPAN_SPECS,
    };
    const sys = buildTutorSystemInstruction(labCtx);
    assert.match(sys, /socr[aá]tico/i);
    assert.match(sys, /\$...\$/);
    assert.match(sys, /\$\$...\$\$/);
    assert.match(sys, /`c1`/);
    assert.match(sys, /`collinear`/);
    assert.match(sys, /"params"/);
  });

  it('includes module goal, Python code/output, and BKT mastery in contextual user prompt', () => {
    const modCtx: TutorContext = {
      appView: 'module',
      moduleId: 'M1',
      moduleTitle: 'Números, Bases y Representación',
      moduleGoal: 'Dominar binario, complemento a dos e IEEE 754',
      pythonCode: 'print(0.1 + 0.2)',
      pythonOutput: '0.30000000000000004',
      bktMastery: '68% promedio · 4/32 módulos dominados',
    };
    const prompt = buildTutorUserPrompt('¿Por qué no sale 0.3 exacto?', modCtx);
    assert.match(prompt, /M1 — Números, Bases y Representación/);
    assert.match(prompt, /IEEE 754/);
    assert.match(prompt, /print\(0\.1 \+ 0\.2\)/);
    assert.match(prompt, /0\.30000000000000004/);
    assert.match(prompt, /68% promedio/);
    assert.match(prompt, /¿Por qué no sale 0\.3 exacto\?/);
  });

  it('includes live 3D parameter values when appView is lab3d', () => {
    const labCtx: TutorContext = {
      appView: 'lab3d',
      sceneId: 'lin-span',
      sceneTitle: 'Span',
      paramValues: { c1: 1.2, c2: -0.5, collinear: 0.95 },
    };
    const prompt = buildTutorUserPrompt('¿Qué ves aquí?', labCtx);
    assert.match(prompt, /lin-span — Span/);
    assert.match(prompt, /c1=1\.2/);
    assert.match(prompt, /collinear=0\.95/);
  });
});

describe('parse3DParamSuggestion safe parsing & validation', () => {
  it('extracts valid parameters, clamps out-of-range values, snaps to step, and strips JSON fence', () => {
    const raw = [
      'Observa qué ocurre cuando los vectores se alinean: el plano colapsa a una recta.',
      '',
      '```json',
      '{',
      '  "params": { "c1": 1.24, "c2": -9.5, "collinear": 1.0, "invented": 42 },',
      '  "reason": "Colapsar el plano a una recta para ver rango 1"',
      '}',
      '```',
    ].join('\n');

    const { cleanText, suggestion } = parse3DParamSuggestion(raw, SPAN_SPECS);
    assert.equal(
      cleanText,
      'Observa qué ocurre cuando los vectores se alinean: el plano colapsa a una recta.'
    );
    assert.ok(suggestion);
    assert.equal(suggestion.params.c1, 1.2);
    assert.equal(suggestion.params.c2, -2);
    assert.equal(suggestion.params.collinear, 1);
    assert.equal('invented' in suggestion.params, false);
    assert.equal(suggestion.reason, 'Colapsar el plano a una recta para ver rango 1');
  });

  it('returns null suggestion without throwing on malformed JSON or unknown-only params', () => {
    const broken = 'Prueba esto:\n```json\n{ "params": { "c1": \n```';
    const r1 = parse3DParamSuggestion(broken, SPAN_SPECS);
    assert.equal(r1.suggestion, null);
    assert.match(r1.cleanText, /Prueba esto/);

    const unknownOnly = 'Texto.\n```json\n{"params": {"foo": 3, "bar": "abc"}}\n```';
    const r2 = parse3DParamSuggestion(unknownOnly, SPAN_SPECS);
    assert.equal(r2.suggestion, null);
  });

  it('hides incomplete trailing ```json fence during live streaming', () => {
    const partial = 'Analiza el gradiente.\n```json\n{"params": {"c1": 1';
    const { cleanText, suggestion } = parse3DParamSuggestion(partial, SPAN_SPECS);
    assert.equal(cleanText, 'Analiza el gradiente.');
    assert.equal(suggestion, null);
  });
});

describe('splitMathSegments LaTeX tokenizer', () => {
  it('splits inline math, block math, inline code, and plain text accurately', () => {
    const input = 'El gradiente $\\nabla f(x)$ apunta hacia:\n$$x_{t+1} = x_t - \\eta \\nabla f(x_t)$$\nEn Python usa `lr = 0.05`.';
    const segs = splitMathSegments(input);
    assert.deepEqual(
      segs.map((s) => s.kind),
      ['text', 'inline-math', 'text', 'block-math', 'text', 'inline-code', 'text']
    );
    assert.equal(segs[1].value, '\\nabla f(x)');
    assert.equal(segs[3].value, 'x_{t+1} = x_t - \\eta \\nabla f(x_t)');
    assert.equal(segs[5].value, 'lr = 0.05');
  });
});
