// ============================================================================
// ANALISADOR SINTÁTICO (a segunda fase do transpilador)
// ============================================================================
// O que ele faz: recebe a lista de tokens e confere se eles estão na ordem que
// a gramática (GRAMATICA.md) permite. Se estiverem, monta uma ÁRVORE (a AST)
// que representa a estrutura do programa. Se não, avisa o erro com linha e coluna.
//
// Técnica usada: descendente recursivo. Isso quer dizer que cada regra da
// gramática virou uma função, e as funções chamam umas às outras, do mais geral
// (programa inteiro) ao mais específico (um número, um nome...).
//
// Exemplo: "vei (x > 1) amostre(x);" vira uma árvore com um nó "Se", que guarda
// o teste "x > 1" e o comando que roda quando o teste dá verdadeiro.

const { ErroBaiano } = require('./lexer');

// Nomes amigáveis pra usar nas mensagens de erro. Em vez de "Esperava IF",
// a gente diz "Esperava vei", que o programador entende na hora.
const NOME_BONITO = {
  RETURN: 'arrudeia', IF: 'vei', ELSE: 'oxente', ELSEIF: 'opaí', CONST: 'mísera',
  LET: 'disgraça', WHILE: 'arroche', FUNCTION: 'cuidha', IMPORT: 'traga', FROM: 'de',
  IDENT: 'um nome', NUMERO: 'um número', STRING: 'uma string', EOF: 'o fim do arquivo',
};
const descrever = (tipo) => NOME_BONITO[tipo] || `'${tipo}'`;

class Parser {
  constructor(tokens) {
    this.tokens = tokens;  // a lista que veio do léxico
    this.pos = 0;          // em qual token a gente está agora
  }

  // ---------- ferramentas básicas (usadas por todas as regras) ----------

  // O token em que estamos olhando agora.
  get atual() { return this.tokens[this.pos]; }

  // Pergunta: o token (k posições à frente) é desse tipo? Não anda.
  ver(tipo, k = 0) { return this.tokens[this.pos + k].tipo === tipo; }

  // Consome o token atual e anda um passo.
  avancar() { return this.tokens[this.pos++]; }

  // "Se for um desses tipos, consome e devolve. Se não, devolve null."
  // Serve pra coisas opcionais, tipo a vírgula entre parâmetros.
  aceitar(...tipos) {
    if (tipos.includes(this.atual.tipo)) return this.avancar();
    return null;
  }

  // "Aqui TEM que ter esse tipo. Se não tiver, é erro de sintaxe."
  // É daqui que saem as mensagens "Esperava X mas veio Y".
  exigir(tipo) {
    if (this.ver(tipo)) return this.avancar();
    const t = this.atual;
    const veio = t.tipo === 'EOF' ? 'o fim do arquivo' : `'${t.valor}'`;
    throw new ErroBaiano(`Esperava ${descrever(tipo)} mas veio ${veio}`, t.linha, t.coluna);
  }

  // ---------- estrutura geral do programa ----------

  // Program ::= ( SourceElement )* <EOF>
  // Um programa é uma sequência de elementos até o fim do arquivo.
  programa() {
    const corpo = [];
    while (!this.ver('EOF')) corpo.push(this.elemento());
    return { tipo: 'Programa', corpo };
  }

  // SourceElement ::= FunctionDeclaration | Statement
  // Cada elemento é uma declaração de função ou um comando qualquer.
  // O truque: "cuidha" seguido de um nome é declaração; "cuidha" seguido de
  // parêntese é uma função anônima dentro de uma expressão.
  elemento() {
    if (this.ver('FUNCTION') && this.ver('IDENT', 1)) return this.declaracaoFuncao();
    return this.comando();
  }

  // FunctionDeclaration ::= "cuidha" Identifier "(" ( FormalParameterList )? ")" Block
  // Ex.: cuidha soma(a, b) { ... }
  declaracaoFuncao() {
    this.exigir('FUNCTION');
    const nome = this.exigir('IDENT').valor;
    const params = this.parametros();
    const corpo = this.bloco();
    return { tipo: 'DeclFuncao', nome, params, corpo };
  }

  // Lê a lista de parâmetros: "(" nome, nome, nome ")". Pode ser vazia.
  parametros() {
    this.exigir('(');
    const params = [];
    if (!this.ver(')')) {
      do { params.push(this.exigir('IDENT').valor); } while (this.aceitar(','));
    }
    this.exigir(')');
    return params;
  }

  // ---------- comandos ----------

  // Statement ::= Block | VariableStatement | ImportStatement | EmptyStatement | IfStatement
  //             | IterationStatement | ReturnStatement | BreakStatement
  //             | ContinueStatement | ExpressionStatement
  // Olha o primeiro token do comando e decide qual regra seguir.
  comando() {
    switch (this.atual.tipo) {
      case '{': return this.bloco();
      case 'CONST': case 'LET': return this.declaracaoVariavel();
      case 'IMPORT': return this.importacao();
      case ';': this.avancar(); return { tipo: 'Vazio' };
      case 'IF': return this.se();
      case 'WHILE': return this.enquanto();
      case 'RETURN': return this.retorno();
      case 'BREAK': this.avancar(); this.exigir(';'); return { tipo: 'Pare' };
      case 'CONTINUE': this.avancar(); this.exigir(';'); return { tipo: 'Continue' };
      case 'ELSE': case 'ELSEIF': {
        // "oxente" ou "opaí" soltos, sem um "vei" antes, não fazem sentido.
        const t = this.atual;
        throw new ErroBaiano(`'${t.valor}' sem um 'vei' antes`, t.linha, t.coluna);
      }
      default: {
        // Se não é nenhum dos acima, só pode ser uma expressão como comando
        // (uma chamada de função, uma atribuição...), que termina com ";".
        const expr = this.expressao();
        this.exigir(';');
        return { tipo: 'ComandoExpr', expr };
      }
    }
  }

  // Block ::= "{" ( Statement )* "}"
  // Um bloco é qualquer coisa entre chaves. Se o arquivo acabar antes de fechar
  // a chave, o "exigir('}')" já reclama do jeito certo.
  bloco() {
    this.exigir('{');
    const corpo = [];
    while (!this.ver('}')) {
      if (this.ver('EOF')) this.exigir('}');
      corpo.push(this.elemento());
    }
    this.exigir('}');
    return { tipo: 'Bloco', corpo };
  }

  // VariableStatement ::= ("mísera" | "disgraça") VariableDeclaration ( "," VariableDeclaration )* ";"
  // VariableDeclaration ::= Identifier ( "=" Expression )?
  // Ex.: disgraça a = 0, b = 1;
  // Regra extra: "mísera" (const) é obrigada a ter valor, porque não dá pra
  // preencher depois.
  declaracaoVariavel() {
    const tipoTok = this.avancar();
    const tipoDecl = tipoTok.tipo === 'CONST' ? 'const' : 'let';
    const decls = [];
    do {
      const nomeTok = this.exigir('IDENT');
      let valor = null;
      if (this.aceitar('=')) valor = this.expressao();
      else if (tipoDecl === 'const') {
        throw new ErroBaiano(`'mísera ${nomeTok.valor}' precisa de um valor`, nomeTok.linha, nomeTok.coluna);
      }
      decls.push({ nome: nomeTok.valor, valor });
    } while (this.aceitar(','));
    this.exigir(';');
    return { tipo: 'DeclVariavel', tipoDecl, decls };
  }

  // ImportStatement ::= "traga" Identifier "de" StringLiteral ";"
  // Ex.: traga cardapio de "./cardapio.bjson";
  importacao() {
    this.exigir('IMPORT');
    const nome = this.exigir('IDENT').valor;
    this.exigir('FROM');
    const caminho = this.exigir('STRING').valor;
    this.exigir(';');
    return { tipo: 'Importacao', nome, caminho };
  }

  // IfStatement ::= "vei" "(" Expression ")" Statement
  //                 ( "opaí" "(" Expression ")" Statement )*
  //                 ( "oxente" Statement )?
  // Um "vei", zero ou mais "opaí" e, no máximo, um "oxente" no final.
  // Os ramos com teste (vei e opaí) vão numa lista; o "oxente" fica separado.
  se() {
    this.exigir('IF');
    const ramos = [this.ramo()];
    while (this.aceitar('ELSEIF')) ramos.push(this.ramo());
    let senao = null;
    if (this.aceitar('ELSE')) senao = this.comando();
    return { tipo: 'Se', ramos, senao };
  }

  // Um ramo é:  ( teste ) comando
  ramo() {
    this.exigir('(');
    const teste = this.expressao();
    this.exigir(')');
    return { teste, entao: this.comando() };
  }

  // IterationStatement ::= "arroche" "(" Expression ")" Statement
  // O laço de repetição: roda o comando enquanto o teste for verdadeiro.
  enquanto() {
    this.exigir('WHILE');
    this.exigir('(');
    const teste = this.expressao();
    this.exigir(')');
    return { tipo: 'Enquanto', teste, corpo: this.comando() };
  }

  // ReturnStatement ::= "arrudeia" ( Expression )? ";"
  // O valor é opcional: "arrudeia;" sozinho também vale.
  retorno() {
    this.exigir('RETURN');
    const valor = this.ver(';') ? null : this.expressao();
    this.exigir(';');
    return { tipo: 'Retorno', valor };
  }

  // ================= EXPRESSÕES =================
  // As funções abaixo vão da MENOR precedência pra MAIOR. A que fica mais
  // "embaixo" é a que gruda mais forte (por exemplo, "*" ganha de "+").
  // Cada uma chama a próxima, e é assim que 1 + 2 * 3 dá 7 e não 9.

  expressao() { return this.atribuicao(); }

  // AssignmentExpression ::= LeftHandSide AssignOp AssignmentExpression | OrExpression
  // Lê o lado esquerdo e, se vier um "=" (ou "+=", "-="...), lê o lado direito.
  // O lado esquerdo só pode ser uma variável, uma propriedade (a.b) ou um índice (a[0]).
  atribuicao() {
    const esq = this.ou();
    const op = this.aceitar('=', '+=', '-=', '*=', '/=');
    if (op) {
      if (esq.tipo !== 'Ident' && esq.tipo !== 'Membro' && esq.tipo !== 'Indice') {
        throw new ErroBaiano('Só dá pra atribuir valor a uma variável ou propriedade', op.linha, op.coluna);
      }
      return { tipo: 'Atribuicao', op: op.valor, alvo: esq, valor: this.atribuicao() };
    }
    return esq;
  }

  // Molde pras regras do tipo  X ::= Y ( op Y )*  (várias se repetem igualzinho).
  //   proxima = função da regra de baixo (a de maior precedência)
  //   ops     = quais operadores essa regra aceita
  //   traduz  = troca de operador (ex.: "mais" vira "&&")
  // Vai juntando da esquerda pra direita: a op b op c = ((a op b) op c).
  binaria(proxima, ops, traduz = {}) {
    let esq = proxima();
    let op;
    while ((op = this.aceitar(...ops))) {
      const dir = proxima();
      esq = { tipo: 'Binaria', op: traduz[op.tipo] || op.valor, esq, dir };
    }
    return esq;
  }

  // OrExpression ::= AndExpression ( "||" AndExpression )*
  ou() { return this.binaria(() => this.e(), ['||']); }

  // AndExpression ::= EqualityExpression ( ("&&" | "mais") EqualityExpression )*
  // Aqui o "mais" do baianês entra e é traduzido pra "&&".
  e() { return this.binaria(() => this.igualdade(), ['&&', 'AND'], { AND: '&&' }); }

  // EqualityExpression ::= RelationalExpression ( ("===" | "!==" | "==" | "!=") RelationalExpression )*
  igualdade() { return this.binaria(() => this.relacional(), ['===', '!==', '==', '!=']); }

  // RelationalExpression ::= AdditiveExpression ( ("<" | ">" | "<=" | ">=") AdditiveExpression )*
  relacional() { return this.binaria(() => this.aditiva(), ['<', '>', '<=', '>=']); }

  // AdditiveExpression ::= MultiplicativeExpression ( ("+" | "-") MultiplicativeExpression )*
  aditiva() { return this.binaria(() => this.multiplicativa(), ['+', '-']); }

  // MultiplicativeExpression ::= UnaryExpression ( ("*" | "/" | "%") UnaryExpression )*
  multiplicativa() { return this.binaria(() => this.unaria(), ['*', '/', '%']); }

  // UnaryExpression ::= ( "!" | "-" | "++" | "--" ) UnaryExpression | PostfixExpression
  // Operadores que vêm ANTES do valor: !x, -x, ++x, --x.
  unaria() {
    const op = this.aceitar('!', '-', '++', '--');
    if (op) return { tipo: 'Unaria', op: op.valor, arg: this.unaria() };
    return this.posfixa();
  }

  // PostfixExpression ::= CallExpression ( "++" | "--" )?
  // Operadores que vêm DEPOIS do valor: i++, i--.
  posfixa() {
    const expr = this.chamada();
    const op = this.aceitar('++', '--');
    if (op) return { tipo: 'Posfixa', op: op.valor, arg: expr };
    return expr;
  }

  // CallExpression ::= MemberExpression ( Arguments | "." Identifier | "[" Expression "]" )*
  // Começa por um valor simples (ou um "zerobala") e vai encadeando, quantas
  // vezes aparecer: chamada f(x), propriedade a.b ou índice a[0].
  // É isso que permite escrever coisas como  aluno.notas[0].toFixed(1).
  chamada() {
    let expr = this.ver('NEW') ? this.novo() : this.primaria();
    for (;;) {
      if (this.ver('(')) expr = { tipo: 'Chamada', callee: expr, args: this.argumentos() };
      else if (this.aceitar('.')) expr = { tipo: 'Membro', objeto: expr, prop: this.nomePropriedade() };
      else if (this.aceitar('[')) {
        const indice = this.expressao();
        this.exigir(']');
        expr = { tipo: 'Indice', objeto: expr, indice };
      } else return expr;
    }
  }

  // Depois do ponto, aceita QUALQUER palavra, até as reservadas.
  // Assim funciona "obj.vazio" ou "lista.de", mesmo "vazio" e "de" sendo lexemas.
  nomePropriedade() {
    const t = this.avancar();
    const ehPalavra = t.tipo !== 'STRING' && /^[\p{L}_$][\p{L}\d_$]*$/u.test(t.valor);
    if (ehPalavra) return t.valor;
    throw new ErroBaiano(`Esperava um nome depois do '.' mas veio '${t.valor}'`, t.linha, t.coluna);
  }

  // AllocationExpression ::= "zerobala" Identifier ( "." Identifier )* Arguments
  // Ex.: zerobala Pedido("Pedro")  ->  new Pedido("Pedro")
  novo() {
    this.exigir('NEW');
    let classe = { tipo: 'Ident', nome: this.exigir('IDENT').valor };
    while (this.aceitar('.')) classe = { tipo: 'Membro', objeto: classe, prop: this.nomePropriedade() };
    const args = this.ver('(') ? this.argumentos() : [];
    return { tipo: 'Novo', classe, args };
  }

  // Arguments ::= "(" ( Expression ( "," Expression )* )? ")"
  // Os valores passados numa chamada de função. Pode ser uma lista vazia.
  argumentos() {
    this.exigir('(');
    const args = [];
    if (!this.ver(')')) {
      do { args.push(this.expressao()); } while (this.aceitar(','));
    }
    this.exigir(')');
    return args;
  }

  // PrimaryExpression ::= "issae" | "amostre" | Identifier | Literal | ArrayLiteral
  //                     | ObjectLiteral | FunctionExpression | "(" Expression ")"
  // As peças mais básicas de uma expressão: números, textos, nomes, listas,
  // objetos, funções anônimas e expressões entre parênteses.
  primaria() {
    const t = this.atual;
    switch (t.tipo) {
      case 'NUMERO': this.avancar(); return { tipo: 'Numero', valor: t.valor };
      case 'STRING': this.avancar(); return { tipo: 'Texto', valor: t.valor, aspas: t.aspas };
      case 'TRUE': this.avancar(); return { tipo: 'Literal', valor: 'true' };
      case 'FALSE': this.avancar(); return { tipo: 'Literal', valor: 'false' };
      case 'NULL': this.avancar(); return { tipo: 'Literal', valor: 'null' };
      case 'THIS': this.avancar(); return { tipo: 'Literal', valor: 'this' };
      case 'LOG': this.avancar(); return { tipo: 'Literal', valor: 'console.log' };
      case 'IDENT': this.avancar(); return { tipo: 'Ident', nome: t.valor };
      case '[': return this.lista();
      case '{': return this.objeto();
      case 'FUNCTION': {
        // Função como valor (expressão): o nome é opcional.
        // Ex.: issae.total = cuidha () { ... };
        this.avancar();
        const nome = this.ver('IDENT') ? this.avancar().valor : null;
        return { tipo: 'FuncaoExpr', nome, params: this.parametros(), corpo: this.bloco() };
      }
      case '(': {
        // Parênteses só servem pra mudar a ordem das contas.
        this.avancar();
        const expr = this.expressao();
        this.exigir(')');
        return { tipo: 'Grupo', expr };
      }
      default: {
        const veio = t.tipo === 'EOF' ? 'o fim do arquivo' : `'${t.valor}'`;
        throw new ErroBaiano(`Esperava uma expressão mas veio ${veio}`, t.linha, t.coluna);
      }
    }
  }

  // ArrayLiteral ::= "[" ( Expression ( "," Expression )* ","? )? "]"
  // Ex.: [8, 9.5, 7]. Aceita vírgula sobrando no final, igual ao JavaScript.
  lista() {
    this.exigir('[');
    const itens = [];
    while (!this.ver(']')) {
      itens.push(this.expressao());
      if (!this.aceitar(',')) break;
    }
    this.exigir(']');
    return { tipo: 'Lista', itens };
  }

  // ObjectLiteral ::= "{" ( Property ( "," Property )* ","? )? "}"
  // Property ::= ( Identifier | StringLiteral ) ":" Expression
  // Ex.: { nome: "Pedro", notas: [8, 9] }. A chave pode ser nome ou texto.
  objeto() {
    this.exigir('{');
    const props = [];
    while (!this.ver('}')) {
      const t = this.avancar();
      if (t.tipo !== 'IDENT' && t.tipo !== 'STRING') {
        throw new ErroBaiano(`Chave de objeto inválida: '${t.valor}'`, t.linha, t.coluna);
      }
      this.exigir(':');
      props.push({ chave: t.valor, valor: this.expressao() });
      if (!this.aceitar(',')) break;
    }
    this.exigir('}');
    return { tipo: 'Objeto', props };
  }
}

// Atalho que o resto do projeto usa: tokens entram, árvore sai.
function analisar(tokens) {
  return new Parser(tokens).programa();
}

module.exports = { analisar, Parser };
