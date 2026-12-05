import type { StudyModuleId } from './studyPlanTypes';

export type MisconceptionId =
  | 'precedence'
  | 'power-distribution'
  | 'inverse-vs-reciprocal'
  | 'trig-radian-unit'
  | 'quantifier-negation'
  | 'implication-converse'
  | 'calculus-limit-hole'
  | 'linear-matrix-columns'
  | 'bayes-base-rate';

export type DiagnosticItemKind = 'r-om' | 'visual' | 'python';

export interface DiagnosticQuestion {
  id: string;
  blockModuleId: StudyModuleId;
  blockLabel: string;
  level: 1 | 2 | 3;
  kind: DiagnosticItemKind;
  visualPreset?: 'parabola-shift' | 'unit-circle-q2' | 'venn-demorgan' | 'bayes-grid';
  codeSnippet?: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  misconceptionId: MisconceptionId;
  misconceptionLabel: string;
  explanation: string;
}

export type BlockRecommendation = 'repaso-rapido' | 'cursar-completo';

export interface DiagnosticBlockResult {
  moduleId: StudyModuleId;
  blockLabel: string;
  level: 1 | 2 | 3;
  correct: number;
  total: number;
  scorePercent: number;
  recommendation: BlockRecommendation;
}

export interface DiagnosticReport {
  completedAt: number;
  totalCorrect: number;
  totalQuestions: number;
  overallPercent: number;
  blocks: DiagnosticBlockResult[];
  detectedMisconceptions: Array<{
    id: MisconceptionId;
    label: string;
    moduleId: StudyModuleId;
  }>;
  fastTrackModules: StudyModuleId[];
  fullStudyModules: StudyModuleId[];
  recommendedEntryModule: StudyModuleId;
}

export const FAST_TRACK_THRESHOLD_PERCENT = 80;

const FOUNDATION_MODULES: StudyModuleId[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];

/**
 * Phase 0 Diagnostic Bank mapped directly to PLAN_ESTUDIO.md:
 * - Covers M1–M6 foundations + entry placement for M13, M18, M24.
 * - Uses plain math notation first (no Python syntax barrier on item 1) and
 *   distributes `correctIndex` across 0..3 even before UI shuffling.
 */
export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  {
    id: 'diag-m1-prec',
    blockModuleId: 'M1',
    blockLabel: 'Aritmética y bases',
    level: 1,
    kind: 'r-om',
    prompt: '¿Qué valor decimal produce la operación 2 + 3 × 2³ respetando el orden estándar de operaciones?',
    options: [
      'Produce 40 porque se suman 2 y 3 primero y luego se multiplica el resultado por 2 al cubo.',
      'Produce 26 porque primero se evalúa la potencia 2³, luego el producto 3 × 8 y al final se suma 2.',
      'Produce 218 porque se multiplica 3 por 2 antes de elevar ese producto parcial a la potencia 3.',
      'Produce 125 porque la suma 2 + 3 se eleva directamente al cubo ignorando el factor intermedio.',
    ],
    correctIndex: 1,
    misconceptionId: 'precedence',
    misconceptionLabel: 'Precedencia de operaciones (potencias antes que productos y sumas)',
    explanation: 'Primero va la potencia (2³ = 8), después el producto (3 × 8 = 24) y al final la suma (2 + 24 = 26).',
  },
  {
    id: 'diag-m2-pow',
    blockModuleId: 'M2',
    blockLabel: 'Álgebra e inecuaciones',
    level: 1,
    kind: 'r-om',
    prompt: 'Al expandir el binomio (x − 3)² y resolver la inecuación −2x > 6, ¿qué resultado combinado es correcto?',
    options: [
      'La expansión vale x² − 9 y la inecuación da x > −3 manteniendo el sentido original de desigualdad.',
      'La expansión vale x² + 9 y la inecuación da x < −3 al conservar únicamente los términos cuadrados.',
      'La expansión vale x² − 6x + 9 y la inecuación da x < −3 al invertir el signo por dividir entre −2.',
      'La expansión vale x² − 6x + 9 y la inecuación da x > −3 porque dividir no altera el signo mayor.',
    ],
    correctIndex: 2,
    misconceptionId: 'power-distribution',
    misconceptionLabel: 'Distribución incorrecta de potencias y cambio de signo en inecuaciones',
    explanation: '(x−3)² = x² − 6x + 9 (no x²−9) y dividir por un negativo invierte > a <.',
  },
  {
    id: 'diag-m3-inv',
    blockModuleId: 'M3',
    blockLabel: 'Funciones y gráficas',
    level: 1,
    kind: 'visual',
    visualPreset: 'parabola-shift',
    prompt: 'Observa la parábola desplazada g(x) = (x − 2)² + 1 respecto a f(x) = x². ¿Qué describe bien la traslación y el concepto de función inversa?',
    options: [
      'El vértice se mueve a (2, 1) a la derecha y arriba, y la inversa f⁻¹ deshace la regla reflejando en y = x.',
      'El vértice se mueve a (−2, 1) a la izquierda y arriba, y la inversa f⁻¹ equivale siempre al recíproco 1/f(x).',
      'El vértice se mueve a (2, −1) a la derecha y abajo, y la inversa f⁻¹ duplica todas las coordenadas de x.',
      'El vértice permanece en el origen (0, 0) y la inversa f⁻¹ se obtiene multiplicando la gráfica por menos uno.',
    ],
    correctIndex: 0,
    misconceptionId: 'inverse-vs-reciprocal',
    misconceptionLabel: 'Confusión entre traslación horizontal (x−h) e inversa f⁻¹ frente a recíproca 1/f',
    explanation: 'Restar h dentro del argumento desplaza hacia +h, y f⁻¹(f(x)) = x es distinto de 1/f(x).',
  },
  {
    id: 'diag-m4-trig',
    blockModuleId: 'M4',
    blockLabel: 'Trigonometría y vectores',
    level: 2,
    kind: 'visual',
    visualPreset: 'unit-circle-q2',
    prompt: 'Para el punto en el círculo unitario con ángulo θ = 2π/3 (segundo cuadrante), ¿qué signos tienen cos(θ) y sin(θ)?',
    options: [
      'cos(θ) es positivo (+0.5) por medirse en radianes y sin(θ) es negativo (−√3/2) al pasar de π/2.',
      'Ambos valores cos(θ) y sin(θ) son positivos porque el radio del círculo unitario siempre vale uno.',
      'Ambos valores cos(θ) y sin(θ) son negativos porque cualquier ángulo mayor que π/2 invierte los ejes.',
      'cos(θ) es negativo (−0.5) por estar a la izquierda y sin(θ) es positivo (+√3/2) por estar arriba.',
    ],
    correctIndex: 3,
    misconceptionId: 'trig-radian-unit',
    misconceptionLabel: 'Lectura geométrica de coseno (x) y seno (y) en el círculo unitario',
    explanation: 'En el cuadrante II la coordenada horizontal x = cos(θ) es negativa y la vertical y = sin(θ) es positiva.',
  },
  {
    id: 'diag-m5-quant',
    blockModuleId: 'M5',
    blockLabel: 'Lógica y conjuntos',
    level: 2,
    kind: 'visual',
    visualPreset: 'venn-demorgan',
    prompt: '¿Qué afirmación equivale exactamente a negar "Todos los servidores activos responden en menos de 50 ms"?',
    options: [
      'Todos los servidores activos tardan estrictamente más de 50 ms en responder.',
      'Existe al menos un servidor activo que tarda 50 ms o más en responder.',
      'Ningún servidor apagado logra responder en menos de 50 ms.',
      'Exactamente la mitad de los servidores activos supera el umbral de 50 ms.',
    ],
    correctIndex: 1,
    misconceptionId: 'quantifier-negation',
    misconceptionLabel: 'Negación de cuantificadores (¬∀x P(x) ≡ ∃x ¬P(x))',
    explanation: 'Negar "todos" cambia a "existe al menos uno" y niega la desigualdad estricta (< pasa a ≥).',
  },
  {
    id: 'diag-m6-imp',
    blockModuleId: 'M6',
    blockLabel: 'Razonamiento y demostraciones',
    level: 2,
    kind: 'r-om',
    prompt: 'Sabiendo que "Si un número es múltiplo de 4, entonces es par" es siempre verdadera, ¿qué otra frase se deduce con total seguridad?',
    options: [
      'Si un número es par, entonces obligatoriamente tiene que ser múltiplo de 4.',
      'Si un número no es múltiplo de 4, entonces nunca podrá ser un número par.',
      'Si un número NO es par, entonces con seguridad tampoco es múltiplo de 4.',
      'Si un número es impar, entonces al sumarle 1 se vuelve automáticamente múltiplo de 4.',
    ],
    correctIndex: 2,
    misconceptionId: 'implication-converse',
    misconceptionLabel: 'Confusión entre implicación P→Q, recíproca Q→P y contrapositiva ¬Q→¬P',
    explanation: 'Solo la contrapositiva ("si no pasa el resultado, no pudo pasar la condición") equivale a la regla original.',
  },
  {
    id: 'diag-m13-calc',
    blockModuleId: 'M13',
    blockLabel: 'Entrada: Cálculo',
    level: 3,
    kind: 'r-om',
    prompt: 'Si una gráfica tiene un punto vacío (hueco) en x = 2 pero se acerca a altura 5 por ambos lados, ¿qué ocurre con el límite y la continuidad en x = 2?',
    options: [
      'El límite cuando x tiende a 2 no existe, pero la función sigue siendo derivable en ese punto.',
      'Tanto el límite como la continuidad valen 5 porque ambos lados coinciden en la gráfica.',
      'El límite vale cero al faltar el punto y la derivada se vuelve infinita en toda la recta.',
      'El límite cuando x tiende a 2 existe y vale 5, pero la función no es continua en x = 2.',
    ],
    correctIndex: 3,
    misconceptionId: 'calculus-limit-hole',
    misconceptionLabel: 'Distinción entre existencia del límite y continuidad puntual',
    explanation: 'El límite mira a qué altura se acerca la curva alrededor de x = 2; la continuidad exige además que el punto f(2) exista y valga 5.',
  },
  {
    id: 'diag-m18-la',
    blockModuleId: 'M18',
    blockLabel: 'Entrada: Álgebra lineal',
    level: 3,
    kind: 'r-om',
    prompt: 'Una transformación duplica toda coordenada horizontal (×2) y triplica toda coordenada vertical (×3), representada por la matriz [[2, 0], [0, 3]]. ¿Qué le hace a un cuadrado de área 1?',
    options: [
      'Estira el eje horizontal por 2 y el vertical por 3, multiplicando el área del cuadrado por 6.',
      'Rota el cuadrado en sentido antihorario y conserva intacta el área original igual a 1.',
      'Desplaza todo el cuadrado 2 unidades a la derecha y 3 hacia arriba sin cambiar su tamaño.',
      'Aplasta el cuadrado completo sobre una sola recta diagonal porque los ceros eliminan el área.',
    ],
    correctIndex: 0,
    misconceptionId: 'linear-matrix-columns',
    misconceptionLabel: 'Interpretación de matrices como transformaciones lineales',
    explanation: 'El vector base horizontal va a (2, 0) y el vertical a (0, 3); el área se multiplica por det(A) = 2 × 3 = 6.',
  },
  {
    id: 'diag-m24-prob',
    blockModuleId: 'M24',
    blockLabel: 'Entrada: Probabilidad',
    level: 3,
    kind: 'visual',
    visualPreset: 'bayes-grid',
    prompt: 'Si una alarma falla en 5 % de días normales (99 % de días) y detecta 95 % de fallos reales (1 % de días), al sonar la alarma ¿qué es más probable?',
    options: [
      'Es seguro al 95 % que exista un fallo real porque la sensibilidad define la probabilidad posterior.',
      'Es más probable que sea falsa alarma porque el 5 % de los 99 días normales supera a los fallos reales.',
      'Ambas causas tienen exactamente la misma probabilidad del 50 % sin importar la frecuencia previa.',
      'La probabilidad de fallo real es exactamente 1 % porque la alarma no aporta información nueva.',
    ],
    correctIndex: 1,
    misconceptionId: 'bayes-base-rate',
    misconceptionLabel: 'Falacia de la tasa base al invertir P(+|H) por P(H|+)',
    explanation: 'P(Fallo|+) ≈ (0.95·0.01)/(0.95·0.01 + 0.05·0.99) ≈ 16.1%, luego ~83.9% son falsas alarmas.',
  },
];

export function evaluateDiagnostic(
  answers: Readonly<Record<string, number>>
): DiagnosticReport {
  const byBlock = new Map<StudyModuleId, DiagnosticQuestion[]>();
  for (const q of DIAGNOSTIC_QUESTIONS) {
    const list = byBlock.get(q.blockModuleId) ?? [];
    list.push(q);
    byBlock.set(q.blockModuleId, list);
  }

  const blocks: DiagnosticBlockResult[] = [];
  const detectedMisconceptions: DiagnosticReport['detectedMisconceptions'] = [];
  let totalCorrect = 0;

  for (const [moduleId, qs] of byBlock.entries()) {
    let correct = 0;
    for (const q of qs) {
      const ans = answers[q.id];
      if (ans === q.correctIndex) {
        correct++;
      } else if (typeof ans === 'number') {
        // Only register a conceptual misconception when the learner actually answered wrong.
        detectedMisconceptions.push({
          id: q.misconceptionId,
          label: q.misconceptionLabel,
          moduleId: q.blockModuleId,
        });
      }
    }
    totalCorrect += correct;
    const scorePercent = Math.round((correct / qs.length) * 100);
    blocks.push({
      moduleId,
      blockLabel: qs[0].blockLabel,
      level: qs[0].level,
      correct,
      total: qs.length,
      scorePercent,
      recommendation:
        scorePercent >= FAST_TRACK_THRESHOLD_PERCENT ? 'repaso-rapido' : 'cursar-completo',
    });
  }

  const fastTrackModules = blocks
    .filter((b) => b.recommendation === 'repaso-rapido')
    .map((b) => b.moduleId);
  const fullStudyModules = blocks
    .filter((b) => b.recommendation === 'cursar-completo')
    .map((b) => b.moduleId);

  // Entry routing:
  // 1. If any foundation block (M1..M6) failed, start at the earliest failed foundation block.
  // 2. If all M1..M6 passed and all advanced entry checks (M13, M18, M24) also passed, start at M28 (ML Math).
  // 3. Otherwise (M1..M6 passed, at least one advanced block needs study), start at M7 (Discrete Math)
  //    so the learner never silently skips M7–M12.
  const firstFailedFoundation = FOUNDATION_MODULES.find((id) => fullStudyModules.includes(id));
  const recommendedEntryModule: StudyModuleId = firstFailedFoundation
    ? firstFailedFoundation
    : fullStudyModules.length === 0
      ? 'M28'
      : 'M7';

  return {
    completedAt: Date.now(),
    totalCorrect,
    totalQuestions: DIAGNOSTIC_QUESTIONS.length,
    overallPercent: Math.round((totalCorrect / DIAGNOSTIC_QUESTIONS.length) * 100),
    blocks,
    detectedMisconceptions,
    fastTrackModules,
    fullStudyModules,
    recommendedEntryModule,
  };
}
