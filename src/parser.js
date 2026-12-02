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
//
// Cada nó guarda também "linha" e "coluna" de onde começou no .bnl. Isso serve
// pra análise semântica apontar erros e pra traduzir um erro de execução do
// JavaScript de volta pra linha do programa Baianol#.

const { ErroBaiano } = require('./lexer');
const { PALAVRAS_RESERVADAS } = require('./lexemas');
const { palavraBaianaParecida } = require('./parecido');

// Nomes amigáveis pra usar nas mensagens de erro. Em vez de "Esperava IF",
// a gente diz "Esperava vei", que o programador entende na hora.
const NOME_BONITO = {
  RETURN: "'arrudeia'", IF: "'vei'", ELSE: "'oxente'", ELSEIF: "'opaí'", CONST: "'mísera'",
  LET: "'disgraça'", WHILE: "'arroche'", FUNCTION: "'cuidha'", IMPORT: "'traga'", FROM: "'de'",
  IDENT: 'um nome', NUMERO: 'um número', STRING: 'uma string', EOF: 'o fim do arquivo',
};
const descrever = (tipo) => NOME_BONITO[tipo] || `'${tipo}'`;
const descreverToken = (t) => (t.tipo === 'EOF' ? 'o fim do arquivo' : `'${t.valor}'`);

// Palavras reservadas do JavaScript. Como o Baianol# vira JavaScript, elas não
// podem ser nome de variável (o JS gerado quebraria). Quando existe a palavra
// equivalente em baianês, o erro já sugere.
const RESERVADAS_JS = {
  if: 'vei', else: 'oxente', return: 'arrudeia', const: 'mísera', let: 'disgraça', var: 'disgraça',
  while: 'arroche', for: 'arroche', do: 'arroche', function: 'cuidha', this: 'issae', new: 'zerobala',
  true: 'rebocado', false: 'aonde', null: 'vazio', break: 'morreuai', continue: 'sigacerto',
  import: 'traga', from: 'de',
};
for (const p of ['case', 'catch', 'class', 'debugger', 'default', 'delete', 'enum', 'export', 'extends',
  'finally', 'in', 'instanceof', 'super', 'switch', 'throw', 'try', 'typeof', 'void', 'with', 'yield',
  'await', 'static', 'implements', 'interface', 'package', 'private', 'protected', 'public']) {
  RESERVADAS_JS[p] = null;
}

// Pra que serve cada palavra reservada do Baianol# (usado nas mensagens).
const ehPalavraBaiana = (t) => Object.prototype.hasOwnProperty.call(PALAVRAS_RESERVADAS, t.valor) && t.tipo !== 'IDENT';

class Parser {
  constructor(tokens) {
    this.tokens = tokens;  // a lista que veio do léxico
    this.pos = 0;          // em qual token a gente está agora
  }

  // ---------- ferramentas básicas (usadas por todas as regras) ----------

  // O token em que estamos olhando agora (nunca passa do EOF).
  get atual() { return this.tokens[Math.min(this.pos, this.tokens.length - 1)]; }

  // O último token consumido (pra dizer "faltou ';' depois de tal coisa").
  get anterior() { return this.tokens[Math.max(0, this.pos - 1)]; }

  // Pergunta: o token (k posições à frente) é desse tipo? Não anda.
  ver(tipo, k = 0) {
    const t = this.tokens[this.pos + k];
    return t !== undefined && t.tipo === tipo;
  }

  // Consome o token atual e anda um passo (o EOF nunca é "comido").
  avancar() {
    const t = this.atual;
    if (t.tipo !== 'EOF') this.pos++;
    return t;
  }

  // "Se for um desses tipos, consome e devolve. Se não, devolve null."
  // Serve pra coisas opcionais, tipo a vírgula entre parâmetros.
  aceitar(...tipos) {
    if (tipos.includes(this.atual.tipo)) return this.avancar();
    return null;
  }

  // "Aqui TEM que ter esse tipo. Se não tiver, é erro de sintaxe."
  // É daqui que saem as mensagens "Esperava X mas veio Y".
  exigir(tipo, explicacao) {
    if (this.ver(tipo)) return this.avancar();
    const t = this.atual;

    // Faltou ";" e o próximo token já está em outra linha: o erro de verdade
    // está no FIM da linha anterior, então é pra lá que a gente aponta.
    if (tipo === ';' && this.pos > 0 && t.linha > this.anterior.linhaFim) {
      const a = this.anterior;
      throw new ErroBaiano(`Faltou ';' no fim da linha, depois de '${a.valor}'`, a.linhaFim, a.colunaFim);
    }
    // Esperava um nome e veio uma palavra reservada.
    if (tipo === 'IDENT' && ehPalavraBaiana(t)) {
      throw new ErroBaiano(`'${t.valor}' é palavra reservada do Baianol# e não pode ser usada como nome`, t.linha, t.coluna);
    }
    const motivo = explicacao ? `. ${explicacao}` : '';
    throw new ErroBaiano(`Esperava ${descrever(tipo)} mas veio ${descreverToken(t)}${motivo}`, t.linha, t.coluna);
  }

  // Fecha algo que foi aberto ("(", "[", "{"). Se o arquivo acabar antes, o erro
  // aponta pra ABERTURA, que é onde a pessoa precisa olhar.
  fechar(tipo, abertura) {
    if (this.ver(tipo)) return this.avancar();
    if (this.ver('EOF')) {
      throw new ErroBaiano(`O '${abertura.valor}' aberto aqui nunca foi fechado (faltou o '${tipo}')`, abertura.linha, abertura.coluna);
    }
    return this.exigir(tipo);
  }

  // Um nome (de variável, função, parâmetro...). Além de exigir um IDENT,
  // recusa as palavras reservadas do JavaScript.
  nome() {
    const t = this.exigir('IDENT');
    this.checarNome(t);
    return t;
  }

  checarNome(t) {
    if (!Object.prototype.hasOwnProperty.call(RESERVADAS_JS, t.valor)) return;
    const baiano = RESERVADAS_JS[t.valor];
    const dica = baiano ? ` Em Baianol# o '${t.valor}' do JavaScript se escreve '${baiano}'` : ' O Baianol# não tem esse recurso';
    throw new ErroBaiano(`'${t.valor}' é palavra reservada do JavaScript e não pode ser usada aqui.${dica}`, t.linha, t.coluna);
  }

  // Marca no nó onde ele começou no código-fonte.
  marcar(no, t) {
    if (no.linha === undefined) { no.linha = t.linha; no.coluna = t.coluna; }
    return no;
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
  // (a declaração de função é tratada dentro de comando(), pra também valer
  // dentro de um vei/arroche sem chaves)
  elemento() { return this.comando(); }

  // FunctionDeclaration ::= "cuidha" Identifier "(" ( FormalParameterList )? ")" Block
  // Ex.: cuidha soma(a, b) { ... }
  declaracaoFuncao() {
    const inicio = this.exigir('FUNCTION');
    const nomeTok = this.nome();
    const { params, posParams } = this.parametros();
    const corpo = this.bloco();
    return { tipo: 'DeclFuncao', nome: nomeTok.valor, params, posParams, corpo,
      linha: inicio.linha, coluna: inicio.coluna, linhaNome: nomeTok.linha, colunaNome: nomeTok.coluna };
  }

  // FormalParameterList ::= Identifier ( "," Identifier )*
  // Lê a lista de parâmetros: "(" nome, nome, nome ")". Pode ser vazia.
  parametros() {
    const abre = this.exigir('(', "Depois do nome da função vêm os parâmetros entre parênteses, ex.: cuidha soma(a, b)");
    const params = [], posParams = [];
    if (!this.ver(')')) {
      do {
        const t = this.nome();
        params.push(t.valor);
        posParams.push({ linha: t.linha, coluna: t.coluna });
      } while (this.aceitar(','));
    }
    this.fechar(')', abre);
    return { params, posParams };
  }

  // ---------- comandos ----------

  // Statement ::= Block | VariableStatement | ImportStatement | EmptyStatement | IfStatement
  //             | IterationStatement | ReturnStatement | BreakStatement
  //             | ContinueStatement | ExpressionStatement | FunctionDeclaration
  // Olha o primeiro token do comando e decide qual regra seguir.
  comando() {
    const inicio = this.atual;
    return this.marcar(this.comandoSemPosicao(), inicio);
  }

  comandoSemPosicao() {
    const t = this.atual;
    switch (t.tipo) {
      case '{': return this.bloco();
      case 'CONST': case 'LET': return this.declaracaoVariavel();
      case 'IMPORT': return this.importacao();
      case ';': this.avancar(); return { tipo: 'Vazio' };
      case 'IF': return this.se();
      case 'WHILE': return this.enquanto();
      case 'RETURN': return this.retorno();
      case 'BREAK': this.avancar(); this.exigir(';'); return { tipo: 'Pare' };
      case 'CONTINUE': this.avancar(); this.exigir(';'); return { tipo: 'Continue' };
      case 'FUNCTION':
        // "cuidha" seguido de nome é declaração; seguido de "(" é função anônima
        // dentro de uma expressão (cai no default lá embaixo).
        if (this.ver('IDENT', 1)) return this.declaracaoFuncao();
        break;
      case 'ELSE': case 'ELSEIF':
        // "oxente" ou "opaí" soltos, sem um "vei" antes, não fazem sentido.
        throw new ErroBaiano(`'${t.valor}' sem um 'vei' antes`, t.linha, t.coluna);
      case 'FROM':
        throw new ErroBaiano("'de' só é usado no traga: traga nome de \"arquivo\";", t.linha, t.coluna);
      default:
        break;
    }
    // Se não é nenhum dos acima, só pode ser uma expressão como comando
    // (uma chamada de função, uma atribuição...), que termina com ";".
    this.checarPalavraErrada(t);
    const expr = this.expressao();
    // "vie (x > 1) { ... }" parece uma chamada de função seguida de bloco,
    // mas é um "vei" escrito errado.
    if (this.ver('{') && expr.tipo === 'Chamada' && expr.callee.tipo === 'Ident') {
      const sugestao = palavraBaianaParecida(expr.callee.nome);
      if (sugestao) this.palavraErrada(expr.callee.nome, sugestao, expr.callee);
    }
    this.exigir(';');
    return { tipo: 'ComandoExpr', expr };
  }

  // Um comando que começa com um nome seguido de outro nome, número, texto ou
  // "{" ("trag entrada de...", "cuidah f() {", "oxent {") nunca é válido.
  // Quase sempre é uma palavra do Baianol# escrita errado: aí o erro já diz
  // qual era, em vez do "Esperava ';'" que confundiria.
  checarPalavraErrada(t) {
    const prox = this.tokens[this.pos + 1];
    if (t.tipo !== 'IDENT' || !prox || prox.linha !== t.linha) return;
    if (!['IDENT', 'NUMERO', 'STRING', '{'].includes(prox.tipo)) return;
    this.checarNome(t);   // "return 1;": a dica da palavra do JavaScript vem primeiro
    const sugestao = palavraBaianaParecida(t.valor);
    if (sugestao) this.palavraErrada(t.valor, sugestao, t);
    if (prox.tipo !== '{') {
      throw new ErroBaiano(
        `Dois valores colados, '${t.valor}' e '${prox.valor}', sem nada entre eles. Faltou um operador, uma vírgula ou um ';'?`,
        prox.linha, prox.coluna);
    }
  }

  palavraErrada(escrito, sugestao, pos) {
    throw new ErroBaiano(`'${escrito}' não é palavra do Baianol#. Você quis dizer '${sugestao}'?`, pos.linha, pos.coluna);
  }

  // Block ::= "{" ( SourceElement )* "}"
  // Um bloco é qualquer coisa entre chaves. Se o arquivo acabar antes de fechar
  // a chave, o erro aponta pra chave que abriu.
  bloco() {
    const abre = this.exigir('{');
    const corpo = [];
    while (!this.ver('}') && !this.ver('EOF')) corpo.push(this.elemento());
    this.fechar('}', abre);
    return { tipo: 'Bloco', corpo, linha: abre.linha, coluna: abre.coluna };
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
      const nomeTok = this.nome();
      let valor = null;
      if (this.aceitar('=')) valor = this.expressao();
      else if (tipoDecl === 'const') {
        throw new ErroBaiano(`'${tipoTok.valor} ${nomeTok.valor}' precisa de um valor (mísera é constante, não dá pra preencher depois)`, nomeTok.linha, nomeTok.coluna);
      }
      decls.push({ nome: nomeTok.valor, valor, linha: nomeTok.linha, coluna: nomeTok.coluna });
    } while (this.aceitar(','));
    this.exigir(';');
    return { tipo: 'DeclVariavel', tipoDecl, palavra: tipoTok.valor, decls };
  }

  // ImportStatement ::= "traga" Identifier "de" StringLiteral ";"
  // Ex.: traga cardapio de "./cardapio.bjson";
  importacao() {
    const inicio = this.exigir('IMPORT');
    const nomeTok = this.nome();
    this.exigir('FROM', 'O traga é assim: traga nome de "arquivo";');
    const caminhoTok = this.exigir('STRING', 'O caminho do arquivo vai entre aspas');
    if (caminhoTok.valor.trim() === '') throw new ErroBaiano('O caminho do traga está vazio', caminhoTok.linha, caminhoTok.coluna);
    this.exigir(';');
    return { tipo: 'Importacao', nome: nomeTok.valor, caminho: caminhoTok.valor,
      linha: inicio.linha, coluna: inicio.coluna, linhaNome: nomeTok.linha, colunaNome: nomeTok.coluna,
      linhaCaminho: caminhoTok.linha, colunaCaminho: caminhoTok.coluna };
  }

  // IfStatement ::= "vei" "(" Expression ")" Statement
  //                 ( "opaí" "(" Expression ")" Statement )*
  //                 ( "oxente" Statement )?
  // Um "vei", zero ou mais "opaí" e, no máximo, um "oxente" no final.
  // Os ramos com teste (vei e opaí) vão numa lista; o "oxente" fica separado.
  se() {
    const inicio = this.exigir('IF');
    const ramos = [this.ramo('vei')];
    while (this.ver('ELSEIF')) {
      const t = this.avancar();
      ramos.push(this.ramo(t.valor));
    }
    let senao = null;
    if (this.aceitar('ELSE')) {
      senao = this.comando();
      // Depois do oxente não tem mais ramo: o "opaí" teria que vir antes.
      if (this.ver('ELSEIF')) {
        const t = this.atual;
        throw new ErroBaiano(`'${t.valor}' depois do 'oxente': todo 'opaí' tem que vir antes do 'oxente'`, t.linha, t.coluna);
      }
    }
    return { tipo: 'Se', ramos, senao, linha: inicio.linha, coluna: inicio.coluna };
  }

  // Um ramo é:  ( teste ) comando
  ramo(palavra) {
    const abre = this.exigir('(', `A condição do '${palavra}' vai entre parênteses, ex.: ${palavra} (x > 1)`);
    if (this.ver(')')) throw new ErroBaiano(`A condição do '${palavra}' está vazia`, this.atual.linha, this.atual.coluna);
    const teste = this.expressao();
    this.fechar(')', abre);
    this.exigirComando(palavra);
    return { teste, entao: this.comando() };
  }

  // Depois de "vei (...)" ou "arroche (...)" tem que vir um comando.
  exigirComando(palavra) {
    if (this.ver('EOF') || this.ver('}')) {
      const t = this.atual;
      throw new ErroBaiano(`Faltou o comando do '${palavra}' (o que fazer quando a condição for verdadeira)`, t.linha, t.coluna);
    }
  }

  // IterationStatement ::= "arroche" "(" Expression ")" Statement
  // O laço de repetição: roda o comando enquanto o teste for verdadeiro.
  enquanto() {
    const inicio = this.exigir('WHILE');
    const abre = this.exigir('(', 'A condição do arroche vai entre parênteses, ex.: arroche (i < 10)');
    if (this.ver(')')) throw new ErroBaiano("A condição do 'arroche' está vazia", this.atual.linha, this.atual.coluna);
    const teste = this.expressao();
    this.fechar(')', abre);
    this.exigirComando('arroche');
    return { tipo: 'Enquanto', teste, corpo: this.comando(), linha: inicio.linha, coluna: inicio.coluna };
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
        throw new ErroBaiano(`Do lado esquerdo do '${op.valor}' tem que ter uma variável, propriedade (a.b) ou índice (a[0])`, op.linha, op.coluna);
      }
      return { tipo: 'Atribuicao', op: op.valor, alvo: esq, valor: this.atribuicao(), linha: op.linha, coluna: op.coluna };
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
      esq = { tipo: 'Binaria', op: traduz[op.tipo] || op.valor, esq, dir, linha: op.linha, coluna: op.coluna };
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
    if (op) {
      const arg = this.unaria();
      if (op.tipo === '++' || op.tipo === '--') this.checarIncremento(op, arg);
      return { tipo: 'Unaria', op: op.valor, arg, linha: op.linha, coluna: op.coluna };
    }
    return this.posfixa();
  }

  // PostfixExpression ::= CallExpression ( "++" | "--" )?
  // Operadores que vêm DEPOIS do valor: i++, i--.
  posfixa() {
    const expr = this.chamada();
    const op = this.aceitar('++', '--');
    if (op) {
      this.checarIncremento(op, expr);
      return { tipo: 'Posfixa', op: op.valor, arg: expr, linha: op.linha, coluna: op.coluna };
    }
    return expr;
  }

  // ++ e -- mudam o valor guardado, então só funcionam em variável/propriedade.
  checarIncremento(op, alvo) {
    if (alvo.tipo !== 'Ident' && alvo.tipo !== 'Membro' && alvo.tipo !== 'Indice') {
      throw new ErroBaiano(`'${op.valor}' só funciona em variável, propriedade (a.b) ou índice (a[0])`, op.linha, op.coluna);
    }
  }

  // CallExpression ::= MemberExpression ( Arguments | "." Identifier | "[" Expression "]" )*
  // Começa por um valor simples (ou um "zerobala") e vai encadeando, quantas
  // vezes aparecer: chamada f(x), propriedade a.b ou índice a[0].
  // É isso que permite escrever coisas como  aluno.notas[0].toFixed(1).
  chamada() {
    let expr = this.ver('NEW') ? this.novo() : this.primaria();
    for (;;) {
      if (this.ver('(')) {
        const t = this.atual;
        expr = { tipo: 'Chamada', callee: expr, args: this.argumentos(), linha: t.linha, coluna: t.coluna };
      } else if (this.ver('.')) {
        const t = this.avancar();
        expr = { tipo: 'Membro', objeto: expr, prop: this.nomePropriedade(), linha: t.linha, coluna: t.coluna };
      } else if (this.ver('[')) {
        const abre = this.avancar();
        if (this.ver(']')) throw new ErroBaiano('Faltou o índice dentro do [ ]', this.atual.linha, this.atual.coluna);
        const indice = this.expressao();
        this.fechar(']', abre);
        expr = { tipo: 'Indice', objeto: expr, indice, linha: abre.linha, coluna: abre.coluna };
      } else return expr;
    }
  }

  // Depois do ponto, aceita QUALQUER palavra, até as reservadas.
  // Assim funciona "obj.vazio" ou "lista.de", mesmo "vazio" e "de" sendo lexemas.
  nomePropriedade() {
    const t = this.atual;
    const ehPalavra = t.tipo !== 'STRING' && t.tipo !== 'EOF' && /^[\p{L}_$][\p{L}\p{N}\p{Mn}\p{Mc}_$]*$/u.test(t.valor);
    if (ehPalavra) return this.avancar().valor;
    throw new ErroBaiano(`Esperava um nome depois do '.' mas veio ${descreverToken(t)}`, t.linha, t.coluna);
  }

  // AllocationExpression ::= "zerobala" Identifier ( "." Identifier )* Arguments
  // Ex.: zerobala Pedido("Pedro")  ->  new Pedido("Pedro")
  novo() {
    const inicio = this.exigir('NEW');
    const nomeTok = this.nome();
    let classe = { tipo: 'Ident', nome: nomeTok.valor, linha: nomeTok.linha, coluna: nomeTok.coluna };
    while (this.ver('.')) {
      const t = this.avancar();
      classe = { tipo: 'Membro', objeto: classe, prop: this.nomePropriedade(), linha: t.linha, coluna: t.coluna };
    }
    const args = this.ver('(') ? this.argumentos() : [];
    return { tipo: 'Novo', classe, args, linha: inicio.linha, coluna: inicio.coluna };
  }

  // Arguments ::= "(" ( Expression ( "," Expression )* )? ")"
  // Os valores passados numa chamada de função. Pode ser uma lista vazia.
  argumentos() {
    const abre = this.exigir('(');
    const args = [];
    if (!this.ver(')')) {
      do {
        if (this.ver(')')) throw new ErroBaiano("Vírgula sobrando antes do ')'", this.atual.linha, this.atual.coluna);
        args.push(this.expressao());
      } while (this.aceitar(','));
    }
    this.fechar(')', abre);
    return args;
  }

  // PrimaryExpression ::= "issae" | "amostre" | Identifier | Literal | ArrayLiteral
  //                     | ObjectLiteral | FunctionExpression | "(" Expression ")"
  // As peças mais básicas de uma expressão: números, textos, nomes, listas,
  // objetos, funções anônimas e expressões entre parênteses.
  primaria() {
    const t = this.atual;
    const pos = { linha: t.linha, coluna: t.coluna };
    switch (t.tipo) {
      case 'NUMERO': this.avancar(); return { tipo: 'Numero', valor: t.valor, ...pos };
      case 'STRING': this.avancar(); return { tipo: 'Texto', valor: t.valor, aspas: t.aspas, ...pos };
      case 'TRUE': this.avancar(); return { tipo: 'Literal', valor: 'true', ...pos };
      case 'FALSE': this.avancar(); return { tipo: 'Literal', valor: 'false', ...pos };
      case 'NULL': this.avancar(); return { tipo: 'Literal', valor: 'null', ...pos };
      case 'THIS': this.avancar(); return { tipo: 'Literal', valor: 'this', ...pos };
      case 'LOG': this.avancar(); return { tipo: 'Literal', valor: 'console.log', ...pos };
      case 'IDENT': this.checarNome(t); this.avancar(); return { tipo: 'Ident', nome: t.valor, ...pos };
      case '[': return this.lista();
      case '{': return this.objeto();
      case 'FUNCTION': {
        // Função como valor (expressão): o nome é opcional.
        // Ex.: issae.total = cuidha () { ... };
        this.avancar();
        const nomeTok = this.ver('IDENT') ? this.nome() : null;
        const { params, posParams } = this.parametros();
        return { tipo: 'FuncaoExpr', nome: nomeTok ? nomeTok.valor : null, params, posParams, corpo: this.bloco(), ...pos };
      }
      case '(': {
        // Parênteses só servem pra mudar a ordem das contas.
        const abre = this.avancar();
        if (this.ver(')')) throw new ErroBaiano('Parênteses vazios: faltou a expressão dentro do ( )', this.atual.linha, this.atual.coluna);
        const expr = this.expressao();
        this.fechar(')', abre);
        return { tipo: 'Grupo', expr, ...pos };
      }
      default: {
        // Palavra reservada no lugar de um valor: explica pra que ela serve.
        if (ehPalavraBaiana(t)) {
          throw new ErroBaiano(`Esperava um valor mas veio a palavra reservada '${t.valor}', que não pode ser usada aqui`, t.linha, t.coluna);
        }
        throw new ErroBaiano(`Esperava um valor (número, texto, nome...) mas veio ${descreverToken(t)}`, t.linha, t.coluna);
      }
    }
  }

  // ArrayLiteral ::= "[" ( Expression ( "," Expression )* ","? )? "]"
  // Ex.: [8, 9.5, 7]. Aceita vírgula sobrando no final, igual ao JavaScript.
  lista() {
    const abre = this.exigir('[');
    const itens = [];
    while (!this.ver(']') && !this.ver('EOF')) {
      if (this.ver(',')) throw new ErroBaiano('Vírgula sem item antes dela na lista', this.atual.linha, this.atual.coluna);
      itens.push(this.expressao());
      if (!this.aceitar(',')) break;
    }
    this.fechar(']', abre);
    return { tipo: 'Lista', itens, linha: abre.linha, coluna: abre.coluna };
  }

  // ObjectLiteral ::= "{" ( Property ( "," Property )* ","? )? "}"
  // Property ::= ( Identifier | StringLiteral ) ":" Expression
  // Ex.: { nome: "Pedro", notas: [8, 9] }. A chave pode ser nome ou texto.
  objeto() {
    const abre = this.exigir('{');
    const props = [];
    while (!this.ver('}') && !this.ver('EOF')) {
      const t = this.atual;
      // A chave pode ser um nome (até palavra reservada, como no JS) ou um texto.
      const ehNome = t.tipo !== 'STRING' && /^[\p{L}_$][\p{L}\p{N}\p{Mn}\p{Mc}_$]*$/u.test(t.valor);
      if (t.tipo !== 'STRING' && !ehNome) {
        throw new ErroBaiano(`Chave de objeto inválida: ${descreverToken(t)}. Use um nome ou um texto entre aspas`, t.linha, t.coluna);
      }
      this.avancar();
      this.exigir(':', `Depois da chave '${t.valor}' vem ':' e o valor`);
      props.push({ chave: t.valor, aspas: t.tipo === 'STRING' ? t.aspas : null, valor: this.expressao(), linha: t.linha, coluna: t.coluna });
      if (!this.aceitar(',')) break;
    }
    this.fechar('}', abre);
    return { tipo: 'Objeto', props, linha: abre.linha, coluna: abre.coluna };
  }
}

// Atalho que o resto do projeto usa: tokens entram, árvore sai.
function analisar(tokens) {
  const parser = new Parser(tokens);
  try {
    return parser.programa();
  } catch (e) {
    // Código com milhares de parênteses/blocos um dentro do outro estoura a
    // pilha de chamadas do parser recursivo. Vira um erro baiano normal.
    if (e instanceof RangeError) {
      const t = parser.atual;
      throw new ErroBaiano('Código aninhado demais (parênteses ou blocos demais um dentro do outro)', t.linha, t.coluna);
    }
    throw e;
  }
}

module.exports = { analisar, Parser, RESERVADAS_JS };
