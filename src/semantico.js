// ============================================================================
// ANÁLISE SEMÂNTICA (a terceira fase do transpilador)
// ============================================================================
// O parser só confere se o programa está BEM ESCRITO (a ordem dos tokens).
// Esta fase confere se ele FAZ SENTIDO, olhando os nomes e onde cada coisa está:
//
//   - nome usado sem ter sido declarado (pega erro de digitação: "nmoe")
//   - nome declarado duas vezes no mesmo bloco
//   - variável usada antes da linha onde foi declarada
//   - "mísera" (constante) ou "traga" recebendo valor novo
//   - parâmetro repetido na mesma função
//   - "morreuai" / "sigacerto" fora de um "arroche"
//   - "arrudeia" fora de uma "cuidha"
//   - "=" sozinho na condição do vei/arroche (quase sempre a pessoa queria "===")
//
// Sem esta fase, esses erros só apareceriam quando o JavaScript gerado
// rodasse (ou nem apareceriam: o JS deixaria passar um nome digitado errado
// e criaria uma variável global sem ninguém perceber). Com ela, aparecem na
// hora de transpilar, apontando a linha certa do .bnl.
//
// Como funciona: anda pela árvore guardando uma pilha de ESCOPOS. Cada bloco
// { } e cada função abre um escopo novo, com os nomes declarados nele. Pra
// achar um nome, procura do escopo atual pra fora, até chegar no global.

const { ErroBaiano } = require('./lexer');

// Nomes que todo programa Node.js já tem sem declarar nada.
const DO_MODULO = new Set(['require', 'module', 'exports', '__dirname', '__filename']);
const ehGlobal = (nome) => DO_MODULO.has(nome) || nome in globalThis;
// Globais que um programa Baianol# costuma usar: candidatos pro "você quis dizer".
const GLOBAIS_COMUNS = ['Math', 'JSON', 'Number', 'String', 'Object', 'Array', 'Date', 'console',
  'parseInt', 'parseFloat', 'isNaN', 'setTimeout', 'setInterval', 'require', 'process'];

// Como cada tipo de declaração se escreve em Baianol# (pras mensagens).
const PALAVRA = { const: 'mísera', let: 'disgraça', funcao: 'cuidha', import: 'traga', param: 'parâmetro' };

// Distância de edição: quantas letras trocar, pôr, tirar ou inverter de lugar
// pra ir de uma palavra na outra ("nmoe" -> "nome" é 1). Serve pro
// "você quis dizer...?". (Algoritmo de Damerau-Levenshtein, versão simples.)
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

function verificar(ast) {
  let escopo = null;
  let lacos = 0;     // quantos "arroche" estão abertos em volta (dentro da função atual)
  let funcoes = 0;   // quantas "cuidha" estão abertas em volta
  let ultimo = { linha: 1, coluna: 1 };  // último nó visitado (pra erro de recursão)

  const abrir = (ehFuncao) => { escopo = { pai: escopo, ehFuncao, nomes: new Map() }; };
  const fechar = () => { escopo = escopo.pai; };

  // Registra um nome no escopo atual. "pronto" diz se ele já pode ser usado
  // (funções e parâmetros sim; mísera/disgraça só depois da linha delas).
  function declarar(nome, tipo, pos, pronto) {
    const existente = escopo.nomes.get(nome);
    if (existente) {
      throw new ErroBaiano(
        `'${nome}' já foi declarado neste mesmo bloco (${PALAVRA[existente.tipo]}, linha ${existente.linha}). Use outro nome`,
        pos.linha, pos.coluna);
    }
    escopo.nomes.set(nome, { tipo, linha: pos.linha, coluna: pos.coluna, pronto });
  }

  // Antes de andar pelos comandos de um bloco, registra tudo o que ele declara.
  // É assim no JavaScript: os nomes de um bloco "existem" desde o começo dele.
  // Por isso uma cuidha pode ser chamada antes da linha onde foi escrita, e
  // uma variável usada antes da declaração dá erro (em vez de achar outra de fora).
  function registrar(comandos) {
    for (const c of comandos) {
      if (c.tipo === 'DeclFuncao') declarar(c.nome, 'funcao', { linha: c.linhaNome, coluna: c.colunaNome }, true);
      else if (c.tipo === 'DeclVariavel') for (const d of c.decls) declarar(d.nome, c.tipoDecl, d, false);
      else if (c.tipo === 'Importacao') declarar(c.nome, 'import', { linha: c.linhaNome, coluna: c.colunaNome }, false);
    }
  }

  // Procura um nome do escopo atual pra fora.
  function buscar(nome) {
    let cruzouFuncao = false;
    for (let e = escopo; e; e = e.pai) {
      if (e.nomes.has(nome)) return { info: e.nomes.get(nome), cruzouFuncao };
      if (e.ehFuncao) cruzouFuncao = true;
    }
    return null;
  }

  // O nome visível mais parecido com o que foi digitado (ou null). Além dos
  // nomes do programa, entram os globais mais usados ("Mat" -> "Math").
  function parecido(nome) {
    const vistos = new Set(GLOBAIS_COMUNS);
    for (let e = escopo; e; e = e.pai) for (const n of e.nomes.keys()) vistos.add(n);
    const limite = Math.max(1, Math.floor(nome.length / 3));
    let melhor = null;
    for (const n of vistos) {
      const d = distancia(n.toLowerCase(), nome.toLowerCase());
      if (d <= limite && (!melhor || d < melhor.d)) melhor = { n, d };
    }
    return melhor && melhor.n;
  }

  // Um nome sendo USADO (lido ou escrito). Devolve como ele foi declarado.
  function usar(nome, pos) {
    const achou = buscar(nome);
    if (achou) {
      // Usado antes da própria declaração, no mesmo trecho de código. (Dentro de
      // uma função declarada antes, tudo bem: ela só roda depois.)
      if (!achou.info.pronto && !achou.cruzouFuncao) {
        throw new ErroBaiano(`'${nome}' foi usado antes de ser declarado (a declaração está na linha ${achou.info.linha})`, pos.linha, pos.coluna);
      }
      return achou.info;
    }
    if (nome === 'arguments' && funcoes > 0) return null;
    if (ehGlobal(nome)) return null;   // console, Math, JSON, Number, require...
    const sugestao = parecido(nome);
    const dica = sugestao ? ` Você quis dizer '${sugestao}'?` : " Faltou declarar com 'disgraça' ou 'mísera'?";
    throw new ErroBaiano(`'${nome}' não foi declarado.${dica}`, pos.linha, pos.coluna);
  }

  // Um alvo recebendo valor (=, +=, ++...). Constante não pode.
  function mudar(alvo, op) {
    if (alvo.tipo !== 'Ident') return expressao(alvo);   // a.b = 1 ou a[0] = 1: só confere os nomes
    const info = usar(alvo.nome, alvo);
    if (info && (info.tipo === 'const' || info.tipo === 'import')) {
      throw new ErroBaiano(
        `Não dá pra mudar o valor de '${alvo.nome}': ele foi declarado com '${PALAVRA[info.tipo]}' (linha ${info.linha}) e é constante. Se precisa mudar, declare com 'disgraça'`,
        op.linha, op.coluna);
    }
    return undefined;
  }

  // Condição de vei/opaí/arroche com "=" solto: quase sempre é um "===" errado.
  function condicao(teste, palavra) {
    if (teste.tipo === 'Atribuicao' && teste.op === '=') {
      throw new ErroBaiano(
        `Na condição do '${palavra}' tem um '=', que GUARDA valor. Pra comparar use '==='. Se a atribuição for de propósito, coloque ela entre parênteses`,
        teste.linha, teste.coluna);
    }
    expressao(teste);
  }

  function visitarComandos(comandos) {
    registrar(comandos);
    for (const c of comandos) comando(c);
  }

  // Corpo de vei/arroche sem chaves: no JavaScript gerado ele ganha chaves,
  // então aqui também vira um escopo próprio.
  function corpoSolto(c) {
    if (c.tipo === 'Bloco') return comando(c);
    abrir(false);
    visitarComandos([c]);
    fechar();
    return undefined;
  }

  function comando(c) {
    if (c.linha) ultimo = c;
    switch (c.tipo) {
      case 'Bloco':
        abrir(false);
        visitarComandos(c.corpo);
        fechar();
        break;
      case 'DeclVariavel':
        // O valor é conferido ANTES do nome ficar pronto: "disgraça x = x + 1;" é erro.
        for (const d of c.decls) {
          if (d.valor) expressao(d.valor);
          escopo.nomes.get(d.nome).pronto = true;
        }
        break;
      case 'Importacao':
        escopo.nomes.get(c.nome).pronto = true;
        break;
      case 'DeclFuncao':
        funcao(c);
        break;
      case 'Vazio':
        break;
      case 'Se':
        c.ramos.forEach((r, i) => { condicao(r.teste, i === 0 ? 'vei' : 'opaí'); corpoSolto(r.entao); });
        if (c.senao) corpoSolto(c.senao);
        break;
      case 'Enquanto':
        condicao(c.teste, 'arroche');
        lacos++;
        corpoSolto(c.corpo);
        lacos--;
        break;
      case 'Retorno':
        if (funcoes === 0) throw new ErroBaiano("'arrudeia' só pode ser usado dentro de uma 'cuidha' (função)", c.linha, c.coluna);
        if (c.valor) expressao(c.valor);
        break;
      case 'Pare': case 'Continue': {
        const palavra = c.tipo === 'Pare' ? 'morreuai' : 'sigacerto';
        if (lacos === 0) throw new ErroBaiano(`'${palavra}' só pode ser usado dentro de um 'arroche' (laço)`, c.linha, c.coluna);
        break;
      }
      case 'ComandoExpr':
        expressao(c.expr);
        break;
      default:
        throw new Error(`Análise semântica não conhece o comando ${c.tipo}`);
    }
  }

  // Declaração ou expressão de função: escopo novo com os parâmetros, e o
  // corpo divide esse escopo com eles (no JS, "cuidha f(a) { disgraça a; }" é erro).
  function funcao(f) {
    const lacosDeFora = lacos;
    lacos = 0;          // um arroche lá fora não vale aqui dentro
    funcoes++;
    const comNome = f.tipo === 'FuncaoExpr' && f.nome;
    if (comNome) { abrir(true); declarar(f.nome, 'funcao', f, true); }  // nome visível só dentro dela
    abrir(true);
    f.params.forEach((p, i) => {
      const pos = f.posParams[i];
      if (escopo.nomes.has(p)) throw new ErroBaiano(`Parâmetro '${p}' repetido na mesma função`, pos.linha, pos.coluna);
      declarar(p, 'param', pos, true);
    });
    visitarComandos(f.corpo.corpo);
    fechar();
    if (comNome) fechar();
    funcoes--;
    lacos = lacosDeFora;
  }

  function expressao(e) {
    if (e.linha) ultimo = e;
    switch (e.tipo) {
      case 'Numero': case 'Texto': case 'Literal': break;
      case 'Ident': usar(e.nome, e); break;
      case 'Grupo': expressao(e.expr); break;
      case 'Binaria': expressao(e.esq); expressao(e.dir); break;
      case 'Unaria':
        if (e.op === '++' || e.op === '--') mudar(e.arg, e);
        else expressao(e.arg);
        break;
      case 'Posfixa': mudar(e.arg, e); break;
      case 'Atribuicao': mudar(e.alvo, e); expressao(e.valor); break;
      case 'Chamada': expressao(e.callee); e.args.forEach(expressao); break;
      case 'Membro': expressao(e.objeto); break;          // a propriedade (.prop) não é variável
      case 'Indice': expressao(e.objeto); expressao(e.indice); break;
      case 'Novo': expressao(e.classe); e.args.forEach(expressao); break;
      case 'Lista': e.itens.forEach(expressao); break;
      case 'Objeto': e.props.forEach((p) => expressao(p.valor)); break;  // a chave também não
      case 'FuncaoExpr': funcao(e); break;
      default: throw new Error(`Análise semântica não conhece a expressão ${e.tipo}`);
    }
  }

  try {
    abrir(false);   // o escopo do programa inteiro
    visitarComandos(ast.corpo);
    fechar();
  } catch (e) {
    if (e instanceof RangeError) {
      throw new ErroBaiano('Código aninhado demais (parênteses ou blocos demais um dentro do outro)', ultimo.linha, ultimo.coluna);
    }
    throw e;
  }
  return ast;
}

module.exports = { verificar };
