// ============================================================================
// TESTES DE ERRO: cada programa errado tem que parar na fase certa, com
// mensagem "Oxe!" explicando o problema e apontando a linha e a coluna certas.
// ============================================================================
// A tabela abaixo também serve de catálogo dos erros que o Baianol# reconhece.

const { esperarErro } = require('./ajuda');

const CASOS = [
  // ---------------- análise léxica ----------------
  { nome: 'caractere desconhecido', fonte: 'amostre(1) @', fase: 'lexico', contem: "Caractere desconhecido '@' (U+0040)", linha: 1, coluna: 12 },
  { nome: 'caractere invisível mostra o código', fonte: 'amostre(1);​', fase: 'lexico', contem: 'U+200B', linha: 1, coluna: 12 },
  // O emoji vai escrito como escape (\u{1F600}, a carinha sorrindo) pra não ter emoji no código do projeto.
  { nome: 'emoji fora de string', fonte: 'amostre(1); \u{1F600}', fase: 'lexico', contem: '\u{1F600}', coluna: 13 },
  { nome: 'aspas curvas do Word', fonte: 'amostre(“oi”);', fase: 'lexico', contem: 'aspa curva', coluna: 9 },
  { nome: 'ternário', fonte: 'mísera a = 1 ? 2 : 3;', fase: 'lexico', contem: 'ternário' },
  { nome: 'template string (crase)', fonte: 'amostre(`oi`);', fase: 'lexico', contem: 'template string' },
  { nome: 'arrow function', fonte: 'mísera f = (a) => a;', fase: 'lexico', contem: 'arrow function', coluna: 16 },
  { nome: 'operador **', fonte: 'amostre(2 ** 3);', fase: 'lexico', contem: 'Math.pow' },
  { nome: '& sozinho', fonte: 'amostre(1 & 2);', fase: 'lexico', contem: "'mais'" },
  { nome: 'string não fechada', fonte: 'amostre("oi);', fase: 'lexico', contem: 'nunca fechada', linha: 1, coluna: 9 },
  { nome: 'string quebrando a linha', fonte: 'amostre("oi\n");', fase: 'lexico', contem: 'quebrou a linha', linha: 1, coluna: 9 },
  { nome: 'comentário não fechado', fonte: 'amostre(1);\n/* oi', fase: 'lexico', contem: 'nunca fechado', linha: 2, coluna: 1 },
  { nome: 'escape \\x inválido', fonte: 'amostre("\\xZZ");', fase: 'lexico', contem: '\\x', coluna: 10 },
  { nome: 'escape \\u inválido', fonte: 'amostre("\\u12");', fase: 'lexico', contem: '\\u' },
  { nome: 'número colado em letra', fonte: 'disgraça 2x = 1;', fase: 'lexico', contem: "'2x'", coluna: 10 },
  { nome: 'número com zero à esquerda', fonte: 'amostre(0123);', fase: 'lexico', contem: 'octal', coluna: 9 },

  // ---------------- análise sintática ----------------
  { nome: 'faltou ; aponta o fim da linha', fonte: 'disgraça x = 1\namostre(x);', fase: 'sintatico', contem: "Faltou ';' no fim da linha, depois de '1'", linha: 1, coluna: 15 },
  { nome: 'faltou ; no fim do arquivo', fonte: 'amostre(1)', fase: 'sintatico', contem: "Esperava ';' mas veio o fim do arquivo" },
  { nome: 'chave aberta aponta a abertura', fonte: 'cuidha f() {\n  amostre(1);\n', fase: 'sintatico', contem: "O '{' aberto aqui nunca foi fechado", linha: 1, coluna: 12 },
  { nome: 'parêntese aberto', fonte: 'amostre((1 + 2);', fase: 'sintatico', contem: "Esperava ')'" },
  { nome: 'parêntese aberto até o fim', fonte: 'amostre(1', fase: 'sintatico', contem: "O '(' aberto aqui nunca foi fechado", coluna: 8 },
  { nome: 'colchete aberto', fonte: 'mísera l = [1, 2', fase: 'sintatico', contem: "O '[' aberto aqui", coluna: 12 },
  { nome: 'vei sem parênteses', fonte: 'vei rebocado { }', fase: 'sintatico', contem: 'vai entre parênteses', coluna: 5 },
  { nome: 'condição vazia', fonte: 'vei () amostre(1);', fase: 'sintatico', contem: 'está vazia' },
  { nome: 'vei sem comando', fonte: 'vei (rebocado)', fase: 'sintatico', contem: "Faltou o comando do 'vei'" },
  { nome: 'arroche sem comando', fonte: '{ arroche (rebocado) }', fase: 'sintatico', contem: "Faltou o comando do 'arroche'" },
  { nome: 'oxente sem vei', fonte: 'oxente amostre(1);', fase: 'sintatico', contem: "'oxente' sem um 'vei' antes", coluna: 1 },
  { nome: 'opaí depois do oxente', fonte: 'vei (rebocado) amostre(1); oxe amostre(2); opaí (aonde) amostre(3);', fase: 'sintatico', contem: "todo 'opaí' tem que vir antes do 'oxente'" },
  { nome: 'mísera sem valor', fonte: 'mísera x;', fase: 'sintatico', contem: 'precisa de um valor', coluna: 8 },
  { nome: 'palavra do Baianol# como nome', fonte: 'disgraça mais = 1;', fase: 'sintatico', contem: "'mais' é palavra reservada do Baianol#" },
  { nome: 'palavra do JavaScript como nome', fonte: 'disgraça if = 1;', fase: 'sintatico', contem: "se escreve 'vei'" },
  { nome: 'return do JavaScript', fonte: 'cuidha f() { return 1; }', fase: 'sintatico', contem: "se escreve 'arrudeia'", coluna: 14 },
  { nome: 'traga escrito errado', fonte: 'trag entrada de "./entrada.js";', fase: 'sintatico', contem: "'trag' não é palavra do Baianol#. Você quis dizer 'traga'?", linha: 1, coluna: 1 },
  { nome: 'cuidha escrito errado', fonte: 'cuidah f() {}', fase: 'sintatico', contem: "Você quis dizer 'cuidha'?" },
  { nome: 'mísera escrita sem o e', fonte: 'misra x = 1;', fase: 'sintatico', contem: "Você quis dizer 'mísera'?" },
  { nome: 'vei escrito errado (parece chamada)', fonte: 'vie (rebocado) { amostre(1); }', fase: 'sintatico', contem: "Você quis dizer 'vei'?", coluna: 1 },
  { nome: 'oxente escrito errado', fonte: 'oxent { }', fase: 'sintatico', contem: "Você quis dizer 'oxente'?" },
  { nome: 'arrudeia escrito errado', fonte: 'cuidha f() {\n  arudeia 1;\n}', fase: 'sintatico', contem: "Você quis dizer 'arrudeia'?", linha: 2, coluna: 3 },
  { nome: 'dois valores colados', fonte: 'disgraça a = 1, b = 2;\na b;', fase: 'sintatico', contem: "Dois valores colados, 'a' e 'b'", linha: 2, coluna: 3 },
  { nome: 'palavra do JS sem equivalente', fonte: 'disgraça class = 1;', fase: 'sintatico', contem: 'não tem esse recurso' },
  { nome: 'atribuir a algo que não é variável', fonte: '1 = 2;', fase: 'sintatico', contem: "Do lado esquerdo do '='" },
  { nome: '++ em número', fonte: 'amostre(5++);', fase: 'sintatico', contem: "'++' só funciona em variável" },
  { nome: 'ponto sem nome', fonte: 'amostre(x.);', fase: 'sintatico', contem: "depois do '.'" },
  { nome: 'ponto no fim do arquivo', fonte: 'amostre(x.', fase: 'sintatico', contem: 'o fim do arquivo' },
  { nome: 'parênteses vazios', fonte: 'amostre(());', fase: 'sintatico', contem: 'Parênteses vazios' },
  { nome: 'vírgula sobrando na chamada', fonte: 'amostre(1,);', fase: 'sintatico', contem: 'Vírgula sobrando' },
  { nome: 'vírgula sem item na lista', fonte: 'mísera l = [, 1];', fase: 'sintatico', contem: 'Vírgula sem item' },
  { nome: 'índice vazio', fonte: 'mísera l = [1];\namostre(l[]);', fase: 'sintatico', contem: 'Faltou o índice' },
  { nome: 'chave de objeto inválida', fonte: 'mísera o = { 1: 2 };', fase: 'sintatico', contem: 'Chave de objeto inválida' },
  { nome: 'traga sem o de', fonte: 'traga x "./a.js";', fase: 'sintatico', contem: "traga nome de" },
  { nome: 'traga com caminho vazio', fonte: 'traga x de "";', fase: 'sintatico', contem: 'caminho do traga está vazio' },
  { nome: 'de solto', fonte: 'de;', fase: 'sintatico', contem: "'de' só é usado no traga" },
  { nome: 'palavra reservada no lugar de valor', fonte: 'mísera x = vei;', fase: 'sintatico', contem: "palavra reservada 'vei'" },
  { nome: 'código aninhado demais', fonte: `amostre(${'('.repeat(20000)}1${')'.repeat(20000)});`, fase: 'sintatico', contem: 'aninhado demais' },

  // ---------------- análise semântica ----------------
  { nome: 'nome não declarado', fonte: 'amostre(ninguem);', fase: 'semantico', contem: "'ninguem' não foi declarado", coluna: 9 },
  { nome: 'erro de digitação sugere o nome certo', fonte: 'disgraça nome = "a";\namostre(nmoe);', fase: 'semantico', contem: "Você quis dizer 'nome'?", linha: 2, coluna: 9 },
  { nome: 'sugestão vale pra nome de fora da função', fonte: 'mísera cardapio = 1;\ncuidha f() { arrudeia cardapo; }', fase: 'semantico', contem: "Você quis dizer 'cardapio'?" },
  { nome: 'sugestão vale pra global do Node', fonte: 'amostre(Mat.max(1, 2));', fase: 'semantico', contem: "Você quis dizer 'Math'?" },
  { nome: 'amostre escrito errado', fonte: 'amostr("oi");', fase: 'semantico', contem: "Você quis dizer 'amostre'?" },
  { nome: 'morreuai escrito errado', fonte: 'arroche (rebocado) { morreuia; }', fase: 'semantico', contem: "Você quis dizer 'morreuai'?" },
  { nome: 'rebocado escrito errado', fonte: 'disgraça x = rebocdo;', fase: 'semantico', contem: "Você quis dizer 'rebocado'?" },
  { nome: 'sem nada parecido, sugere declarar', fonte: 'disgraça nome = 1;\namostre(xyz);', fase: 'semantico', contem: "Faltou declarar com 'disgraça' ou 'mísera'?" },
  { nome: 'atribuir sem declarar', fonte: 'total = 1;', fase: 'semantico', contem: "'total' não foi declarado" },
  { nome: 'declarado duas vezes', fonte: 'mísera x = 1;\ndisgraça x = 2;', fase: 'semantico', contem: 'já foi declarado neste mesmo bloco (mísera, linha 1)', linha: 2, coluna: 10 },
  { nome: 'função com nome repetido', fonte: 'cuidha f() {}\ncuidha f() {}', fase: 'semantico', contem: "'f' já foi declarado" },
  { nome: 'parâmetro repetido', fonte: 'cuidha f(a, a) { arrudeia a; }', fase: 'semantico', contem: "Parâmetro 'a' repetido", coluna: 13 },
  { nome: 'variável com o nome do parâmetro', fonte: 'cuidha f(a) { disgraça a = 1; }', fase: 'semantico', contem: '(parâmetro, linha 1)' },
  { nome: 'usar antes de declarar', fonte: 'amostre(y);\ndisgraça y = 1;', fase: 'semantico', contem: 'usado antes de ser declarado (a declaração está na linha 2)', linha: 1, coluna: 9 },
  { nome: 'usar a si mesmo na declaração', fonte: 'disgraça x = x + 1;', fase: 'semantico', contem: 'usado antes de ser declarado' },
  { nome: 'bloco interno esconde a de fora', fonte: 'disgraça x = 1;\n{ amostre(x); disgraça x = 2; }', fase: 'semantico', contem: 'usado antes', linha: 2, coluna: 11 },
  { nome: 'mudar uma mísera', fonte: 'mísera x = 1;\nx = 2;', fase: 'semantico', contem: "declarado com 'mísera' (linha 1) e é constante", linha: 2, coluna: 3 },
  { nome: '++ numa mísera', fonte: 'mísera x = 1;\nx++;', fase: 'semantico', contem: 'é constante' },
  { nome: 'mudar o que veio do traga', fonte: 'traga e de "./entrada.js";\ne = 1;', fase: 'semantico', contem: "declarado com 'traga'" },
  { nome: 'morreuai fora do arroche', fonte: 'morreuai;', fase: 'semantico', contem: "'morreuai' só pode ser usado dentro de um 'arroche'", coluna: 1 },
  { nome: 'sigacerto fora do arroche', fonte: 'vei (rebocado) sigacerto;', fase: 'semantico', contem: "'sigacerto' só pode" },
  { nome: 'morreuai numa função dentro do laço', fonte: 'arroche (rebocado) { mísera f = cuidha () { morreuai; }; }', fase: 'semantico', contem: "'morreuai' só pode" },
  { nome: 'arrudeia fora de função', fonte: 'arrudeia 1;', fase: 'semantico', contem: "'arrudeia' só pode ser usado dentro de uma 'cuidha'" },
  { nome: '= na condição do vei', fonte: 'disgraça x = 1;\nvei (x = 2) amostre(x);', fase: 'semantico', contem: "Pra comparar use '==='", linha: 2, coluna: 8 },
  { nome: '= na condição do arroche', fonte: 'disgraça x = 1;\narroche (x = 0) amostre(x);', fase: 'semantico', contem: "condição do 'arroche'" },

  // ---------------- geração de código ----------------
  { nome: 'traga de .bjson que não existe', fonte: 'traga x de "./nao-existe.bjson";', fase: 'gerador', contem: "'./nao-existe.bjson' do traga não existe", linha: 1, coluna: 12 },
  { nome: 'traga de .bjson com erro dentro', fonte: 'amostre(1);\ntraga x de "../testes/dados/quebrado.bjson";', fase: 'gerador', contem: "Erro dentro de '../testes/dados/quebrado.bjson' (linha 3, coluna 13 de lá): Chave 'nome' repetida", linha: 2, coluna: 12 },
];

module.exports = (teste) => {
  for (const c of CASOS) {
    teste(`[${c.fase}] ${c.nome}`, () => esperarErro(c.fonte, c));
  }
};
// O catálogo também é usado pelos testes da mascote (cada erro tem que ter fala própria).
module.exports.CASOS = CASOS;
