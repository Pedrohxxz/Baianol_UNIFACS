// ============================================================================
// PORTA DE ENTRADA DO TRANSPILADOR
// ============================================================================
// Este arquivo só junta as três fases, uma depois da outra, como uma linha de
// montagem:  texto -> tokens -> árvore -> código JavaScript.

const { tokenizar } = require('./lexer');    // fase 1: quebra o texto em tokens
const { analisar } = require('./parser');    // fase 2: confere a gramática e monta a árvore
const { gerar } = require('./gerador');      // fase 3: escreve o JavaScript final

// Recebe o código baianol# (texto) e devolve o JavaScript equivalente (texto).
// "opcoes" leva, por exemplo, a pasta base, usada pra achar os arquivos .bjson.
function transpilar(fonte, opcoes = {}) {
  const tokens = tokenizar(fonte);   // 1. análise léxica
  const ast = analisar(tokens);      // 2. análise sintática
  return gerar(ast, opcoes);         // 3. geração de código
}

// Exporta também cada fase separada, caso alguém queira usar uma só
// (a linha de comando usa isso nos comandos "tokens" e "arvore").
module.exports = { transpilar, tokenizar, analisar, gerar };
