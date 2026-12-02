// ============================================================================
// "VOCÊ QUIS DIZER...?": acha a palavra mais parecida com uma digitada errado
// ============================================================================
// Usado pelo parser (palavra reservada escrita errado: "trag" -> "traga") e
// pela análise semântica (nome de variável escrito errado: "nmoe" -> "nome").

const { PALAVRAS_RESERVADAS } = require('./lexemas');

// Distância de edição: quantas letras trocar, pôr, tirar ou inverter de lugar
// pra ir de uma palavra na outra ("nmoe" -> "nome" é 1). Algoritmo de
// Damerau-Levenshtein, na versão simples.
function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Compara sem diferenciar maiúscula nem acento ("Misera" ~ "mísera").
const simplificar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// A palavra da lista mais parecida com "nome", ou null se nenhuma for parecida
// o bastante. O limite cresce com o tamanho: 1 letra de diferença a cada 3.
function maisParecida(nome, candidatas) {
  const alvo = simplificar(nome);
  const limite = Math.max(1, Math.floor(nome.length / 3));
  let melhor = null;
  for (const c of candidatas) {
    if (c === nome) continue;
    const d = distancia(simplificar(c), alvo);
    if (d <= limite && (!melhor || d < melhor.d)) melhor = { c, d };
  }
  return melhor && melhor.c;
}

// As palavras reservadas do Baianol# que fazem sentido sugerir, na grafia
// "oficial" (com acento). Ficam de fora "de" e "mais", que são curtinhas
// demais e só aparecem no meio de um comando, nunca começando um.
const SINONIMOS = new Set(['misera', 'disgraca', 'opai', 'oxe']);
const PALAVRAS_BAIANAS = Object.keys(PALAVRAS_RESERVADAS).filter((p) => !SINONIMOS.has(p) && p !== 'de' && p !== 'mais');

// Uma palavra baiana parecida com o que foi escrito (ou null).
const palavraBaianaParecida = (nome) => (nome.length >= 2 ? maisParecida(nome, PALAVRAS_BAIANAS) : null);

module.exports = { distancia, maisParecida, palavraBaianaParecida, PALAVRAS_BAIANAS };
