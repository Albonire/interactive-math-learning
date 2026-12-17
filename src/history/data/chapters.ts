import { ERAS } from './eras';

interface Chapter {
  heading: string;
  accent: string;
  lead: string;
  question: string;
  hint: string;
}

const chapters: Record<string, Chapter> = {
  ishango: {
    heading: 'El hueso de',
    accent: 'Ishango',
    lead: 'Mucho antes de escribir números, alguien talló pequeñas marcas en un hueso. ¿Qué estaba contando?',
    question: '¿Cómo llevarías la cuenta de 23 peces sin escribir cifras?',
    hint: 'Prueba a agrupar las marcas de cinco en cinco. ¿Cuántos grupos completos te quedan? ¿Y cuántas marcas sueltas?',
  },
  babilonia: {
    heading: 'La escuela de',
    accent: 'escribas',
    lead: 'Con una caña y un poco de arcilla, los escribas hacían cuentas en base 60. Tu reloj aún guarda esa historia.',
    question: '¿Qué ventaja tiene repartir 60 unidades entre varios grupos?',
    hint: 'Intenta dividir 60 en mitades, tercios, cuartos, quintos y sextos. Después prueba con 100.',
  },
  egipto: {
    heading: 'El papiro de',
    accent: 'Ahmes',
    lead: 'El Nilo borraba los límites de los campos. Para recuperarlos, los agrimensores llevaban cuerdas y geometría.',
    question: '¿Cómo repartirías tres panes entre cuatro personas?',
    hint: 'Divide dos panes en mitades y el tercero en cuartos. Prueba a dar la misma combinación de piezas a cada persona.',
  },
  alejandria: {
    heading: 'Los Elementos',
    accent: 'de Euclides',
    lead: '¿Hasta dónde puedes llegar con unas pocas reglas? Euclides construyó toda una geometría paso a paso.',
    question: '¿Cómo construirías un triángulo equilátero con un compás?',
    hint: 'Traza un segmento y abre el compás a esa distancia. Dibuja un círculo desde cada extremo. ¿Qué ocurre donde se cruzan?',
  },
  siracusa: {
    heading: 'Arquímedes',
    accent: 'y el círculo',
    lead: 'Para medir una curva, Arquímedes la rodeó de líneas rectas. Cada nuevo lado lo acercaba un poco más a π.',
    question: '¿Por qué un hexágono inscrito da una estimación baja de π?',
    hint: 'Compara cada lado del hexágono con el arco que une sus extremos. Piensa en cuál de los dos caminos es más corto.',
  },
  wei: {
    heading: 'El método de',
    accent: 'Liu Hui',
    lead: 'Un círculo, cientos de lados y unas varillas de colores. Así afinó Liu Hui la medida de π.',
    question: '¿Cuántas veces debes duplicar seis lados para llegar a 96?',
    hint: 'Escribe la sucesión desde 6 y cuenta los saltos entre términos, empezando por el salto de 6 a 12.',
  },
  india: {
    heading: 'Las reglas',
    accent: 'del cero',
    lead: '¿Qué ocurre cuando sumas la nada? Brahmagupta escribió reglas para el cero, las deudas y las fortunas.',
    question: '¿Por qué no hay un único resultado para cero dividido por cero?',
    hint: 'Busca un número que al multiplicarlo por cero dé cero. Ahora busca otro. ¿Cuántos cumplen la condición?',
  },
  copan: {
    heading: 'El cero',
    accent: 'maya',
    lead: 'Una concha, puntos y barras bastaban para guardar fechas enormes en las piedras de Copán.',
    question: '¿Cómo representarías el 19 con puntos y barras?',
    hint: 'Una barra vale cinco y un punto vale uno. Coloca tantas barras como puedas sin superar 19 y completa con puntos.',
  },
  bagdad: {
    heading: 'El origen',
    accent: 'del álgebra',
    lead: 'En Bagdad, Al-Juarismi enseñó a equilibrar ecuaciones. Su nombre viajó hasta convertirse en «algoritmo».',
    question: 'Si x + 8 = 15, ¿cómo mantienes el equilibrio al despejar x?',
    hint: 'Piensa en dos platos de una balanza. Si retiras ocho unidades de un lado, ¿qué debes hacer en el otro?',
  },
  pisa: {
    heading: 'Los conejos de',
    accent: 'Fibonacci',
    lead: 'Una pregunta sobre parejas de conejos escondía una sucesión que crece sumando sus dos últimos términos.',
    question: '¿Qué dos números siguen a 1, 1, 2, 3, 5, 8?',
    hint: 'Suma 5 y 8. Para el segundo paso, conserva el 8 y súmale el resultado anterior.',
  },
  descartes: {
    heading: 'Las curvas de',
    accent: 'Descartes',
    lead: 'Una ecuación también puede ser un dibujo. Descartes unió el lenguaje de las curvas con el del álgebra.',
    question: '¿Qué forma aparece al dibujar y = x²?',
    hint: 'Prueba con −2, −1, 0, 1 y 2. Marca los cinco puntos y busca parejas que estén a la misma altura.',
  },
  newton: {
    heading: 'Newton',
    accent: 'y la luz',
    lead: 'Un rayo de sol entró por una rendija y salió del prisma convertido en un abanico de colores.',
    question: '¿Qué relación hay entre una curva y la velocidad?',
    hint: 'En una gráfica de posición frente a tiempo, compara la pendiente entre dos puntos. Acércalos cada vez más.',
  },
  euler: {
    heading: 'Los siete',
    accent: 'puentes',
    lead: '¿Se puede cruzar cada puente de la ciudad una sola vez? Euler encontró la clave contando las entradas y salidas.',
    question: '¿Por qué importa que una zona tenga un número impar de puentes?',
    hint: 'Cada visita consume una entrada y una salida. Solo el comienzo y el final del paseo pueden quedarse sin pareja.',
  },
  lovelace: {
    heading: 'Las notas de',
    accent: 'Ada Lovelace',
    lead: 'Antes de que existieran los ordenadores modernos, Ada imaginó una máquina capaz de trabajar incluso con música.',
    question: '¿Cómo convertirías una melodía en instrucciones?',
    hint: 'Separa cada nota en altura y duración. Busca fragmentos que se repitan y describe cuántas veces deben sonar.',
  },
  cantor: {
    heading: 'Los infinitos',
    accent: 'de Cantor',
    lead: '¿Puede un infinito ser más grande que otro? Cantor cambió las matemáticas al demostrar que sí.',
    question: '¿Puedes emparejar cada entero positivo con un número par positivo?',
    hint: 'Prueba a asociar cada número con su doble. Comprueba si algún par positivo queda fuera o aparece dos veces.',
  },
  noether: {
    heading: 'La simetría',
    accent: 'de Noether',
    lead: 'Emmy Noether descubrió una conexión profunda entre las simetrías de la naturaleza y lo que se conserva.',
    question: '¿Cuántos giros dejan un cuadrado con el mismo aspecto?',
    hint: 'Cuenta también el giro de cero grados y detente antes de completar una vuelta. Imagina una marca en una esquina.',
  },
  godel: {
    heading: 'Los límites',
    accent: 'de la lógica',
    lead: 'Gödel encontró una grieta en el sueño de demostrar todas las verdades aritméticas con un conjunto de reglas.',
    question: '¿Cómo guardarías una fórmula como una secuencia de números?',
    hint: 'Asigna un código distinto a cada símbolo, incluidos los paréntesis. ¿Qué necesitas para poder leerlo de vuelta sin ambigüedad?',
  },
  turing: {
    heading: 'La máquina',
    accent: 'de Turing',
    lead: 'Una cinta, un cabezal y unas pocas reglas. Con esa máquina imaginaria, Turing exploró los límites del cálculo.',
    question: '¿Qué reglas usarías para invertir los bits de una cinta?',
    hint: 'Decide qué escribir al leer un 0 o un 1 y hacia dónde moverte. Reserva una regla para la primera casilla vacía.',
  },
  mandelbrot: {
    heading: 'El mundo',
    accent: 'fractal',
    lead: 'Una regla diminuta, repetida una y otra vez, dibuja formas que parecen no terminar nunca.',
    question: '¿Qué pasa si repites z² + 1 empezando con z = 0?',
    hint: 'Usa el resultado de cada paso como entrada del siguiente. Después de 0, 1 y 2, ¿a qué velocidad crecen los valores?',
  },
  hoy: {
    heading: 'Demostrar',
    accent: 'juntos',
    lead: 'Hoy compartimos ideas a través de redes y comprobamos pruebas con programas. ¿Qué te gustaría descubrir?',
    question: '¿Basta probar mil ejemplos para demostrar una regla universal?',
    hint: 'Piensa en una regla que funcione para los primeros mil enteros positivos y falle en el siguiente. ¿Cuántos contraejemplos bastan para refutarla?',
  },
};

export const pages = ERAS.map((era) => ({
  ...era,
  ...chapters[era.id],
  place: era.title.split(':')[0],
}));

export function initial_page() {
  const raw = new URLSearchParams(location.search).get('era');
  const index = pages.findIndex((page, i) => page.id === raw || String(i) === raw);
  return Math.max(0, index);
}
