// ============================================================================
// LEXEMAS DO BAIANOL#
// ============================================================================
// Aqui mora o "dicionário" da nossa linguagem: cada palavra em baianês que o
// programador escreve no .bnl e o tipo de token que ela vira dentro do
// transpilador.
//
//   chave  = a palavra em baianês (do jeito que aparece no código-fonte)
//   valor  = o nome do token, que o parser (parser.js) vai reconhecer
//
// Dica: se a equipe quiser trocar uma palavra, é só mexer neste arquivo.
// O resto do transpilador nem percebe, porque ele só conversa com os tipos
// (RETURN, IF, WHILE...) e nunca com a palavra em si.

const PALAVRAS_RESERVADAS = {
  // --- Palavras escolhidas pela equipe ---
  arrudeia: 'RETURN',     // vira "return"  -> devolve um valor e sai da função
  vei: 'IF',              // vira "if"      -> abre uma condição
  oxente: 'ELSE',         // vira "else"    -> o "senão" da condição
  oxe: 'ELSE',            // vira "else"    -> mesma coisa, só que mais curtinho
  'mísera': 'CONST',      // vira "const"   -> variável que não muda
  misera: 'CONST',        //                   (versão sem acento, pra quem não quer caçar o acento no teclado)
  'opaí': 'ELSEIF',       // vira "else if" -> o "senão se"
  opai: 'ELSEIF',         //                   (também sem acento)
  amostre: 'LOG',         // vira "console.log" -> mostra algo na tela
  arroche: 'WHILE',       // vira "while"   -> repete enquanto a condição for verdadeira
  'disgraça': 'LET',      // vira "let"     -> variável que pode mudar de valor
  disgraca: 'LET',        //                   (sem cedilha)
  traga: 'IMPORT',        // vira "import" (na prática, "require") -> traz algo de outro arquivo
  cuidha: 'FUNCTION',     // vira "function" -> declara uma função
  issae: 'THIS',          // vira "this"    -> "isso aí", o próprio objeto
  zerobala: 'NEW',        // vira "new"     -> cria um objeto novinho, "zero bala"

  // --- Complementos (tirados do Dicionário do Baianês) ---
  rebocado: 'TRUE',       // vira "true"    -> "Tá rebocado!" quer dizer "com certeza"
  aonde: 'FALSE',         // vira "false"   -> "Aonde?!" quer dizer "de jeito nenhum"
  vazio: 'NULL',          // vira "null"    -> sem valor nenhum, livre, desocupado
  morreuai: 'BREAK',      // vira "break"   -> "morreu aí": acabou o papo, sai do laço
  sigacerto: 'CONTINUE',  // vira "continue" -> "siga certo": pula pra próxima volta do laço
  mais: 'AND',            // vira "&&"      -> "mais" no sentido de "com" ("vou mais eu")

  // Palavrinha de apoio do "traga": traga <nome> DE "<arquivo>";
  de: 'FROM',
};

module.exports = { PALAVRAS_RESERVADAS };
