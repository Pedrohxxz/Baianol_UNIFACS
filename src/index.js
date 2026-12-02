// ============================================================================
// PORTA DE ENTRADA DO TRANSPILADOR
// ============================================================================
// Este arquivo só junta as quatro fases, uma depois da outra, como uma linha
// de montagem:  texto -> tokens -> árvore -> árvore conferida -> JavaScript.
//
// Qualquer erro no programa do usuário sai como ErroBaiano ("Oxe! ...") com
// linha e coluna, não importa em qual fase ele foi descoberto.

const { tokenizar, ErroBaiano } = require('./lexer');  // fase 1: quebra o texto em tokens
const { analisar } = require('./parser');               // fase 2: confere a gramática e monta a árvore
const { verificar } = require('./semantico');           // fase 3: confere se os nomes fazem sentido
const { gerar, gerarComMapa } = require('./gerador');   // fase 4: escreve o JavaScript final

// Recebe o código baianol# (texto) e devolve { js, mapa }, onde mapa[n - 1] é a
// linha do .bnl que gerou a linha n do JavaScript (usado pra explicar erros de
// execução). "opcoes" leva, por exemplo, a pasta base, usada pra achar os .bjson.
function transpilarComMapa(fonte, opcoes = {}) {
  if (typeof fonte !== 'string') throw new TypeError('transpilar() espera o código-fonte como texto');
  const tokens = tokenizar(fonte);   // 1. análise léxica
  const ast = analisar(tokens);      // 2. análise sintática
  verificar(ast);                    // 3. análise semântica
  return gerarComMapa(ast, opcoes);  // 4. geração de código
}

// Só o JavaScript (texto).
const transpilar = (fonte, opcoes) => transpilarComMapa(fonte, opcoes).js;

// Exporta também cada fase separada, caso alguém queira usar uma só
// (a linha de comando usa isso nos comandos "tokens" e "arvore").
module.exports = { transpilar, transpilarComMapa, tokenizar, analisar, verificar, gerar, gerarComMapa, ErroBaiano };
