import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPageContextSnapshot,
  buildSelectionTutorPrompt,
  computeSelectionPopoverPosition,
  extractSurroundingExcerpt,
  normalizeSelectionText,
} from './selectionContext';
import { buildTutorUserPrompt } from './geminiTutor';

describe('selectionContext pure helpers', () => {
  it('normalizes whitespace and rejects single characters or pure punctuation', () => {
    assert.equal(normalizeSelectionText('   '), '');
    assert.equal(normalizeSelectionText('a'), '');
    assert.equal(normalizeSelectionText('· — ...'), '');
    assert.equal(normalizeSelectionText('  distancia   de\nHamming  '), 'distancia de Hamming');
  });

  it('extracts a bounded excerpt centered around the selected phrase', () => {
    const longText = `${'A '.repeat(140)}distancia de Hamming igual a 1 entre vértices vecinos${' B'.repeat(140)}`;
    const excerpt = extractSurroundingExcerpt(longText, 'distancia de Hamming', 160);
    assert.ok(excerpt.includes('distancia de Hamming'));
    assert.ok(excerpt.length <= 170);
    assert.ok(excerpt.startsWith('…'));
    assert.ok(excerpt.endsWith('…'));
  });

  it('builds a deduplicated, length-bounded snapshot of the whole module page', () => {
    const snap = buildPageContextSnapshot(
      [
        { heading: 'M1 · Números', text: 'Representación binaria y pesos posicionales.' },
        { heading: 'M1 · Números', text: 'Representación binaria y pesos posicionales.' },
        { heading: 'II. 3D y Teoría', text: 'Hipercubo binario Q3 con aristas de distancia 1.' },
      ],
      260
    );
    assert.match(snap, /\[M1 · Números\]/);
    assert.match(snap, /\[II\. 3D y Teoría\]/);
    // Duplicate section should appear only once
    assert.equal(snap.split('Representación binaria').length - 1, 1);
  });

  it('places popover above selection normally and flips below when near the top bar', () => {
    const above = computeSelectionPopoverPosition(
      { left: 400, right: 560, top: 240, bottom: 264 },
      { width: 1280, height: 800 }
    );
    assert.equal(above.placement, 'above');
    assert.ok(above.y < 240);

    const below = computeSelectionPopoverPosition(
      { left: 20, right: 90, top: 60, bottom: 82 },
      { width: 390, height: 844 }
    );
    assert.equal(below.placement, 'below');
    assert.ok(below.y >= 82);
    // Clamped inside mobile viewport horizontally
    assert.ok(below.x >= 110);
  });

  it('embeds selected text, section, surrounding block, and full page context in Tutor prompt', () => {
    const payload = {
      selectedText: 'complemento a dos',
      surroundingText: 'Los enteros con signo se representan en complemento a dos para unificar suma y resta.',
      sectionHeading: 'II. Recorrido 3D y formalización',
      pageContext: '[M1] Representación binaria y hexadecimal.\n[IV. Python] Conversor de bases.',
    };
    const studentMsg = buildSelectionTutorPrompt(payload);
    assert.match(studentMsg, /«complemento a dos»/);

    const wirePrompt = buildTutorUserPrompt(studentMsg, {
      appView: 'module',
      moduleId: 'M1',
      moduleTitle: 'Números y Bases',
      selectedText: payload.selectedText,
      selectedSection: payload.sectionHeading,
      surroundingText: payload.surroundingText,
      pageContext: payload.pageContext,
    });
    assert.match(wirePrompt, /Texto seleccionado por el estudiante: «complemento a dos»/);
    assert.match(wirePrompt, /Sección donde fue seleccionado: II\. Recorrido 3D y formalización/);
    assert.match(wirePrompt, /Contexto extraído de toda la página del módulo/);
    assert.match(wirePrompt, /Conversor de bases/);
  });
});
