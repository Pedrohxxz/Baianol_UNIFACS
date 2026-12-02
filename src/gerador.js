// ============================================================================
// GERADOR DE CÓDIGO (a quarta e última fase do transpilador)
// ============================================================================
// O que ele faz: caminha pela árvore (AST) que o parser montou e escreve, nó
// por nó, o código JavaScript equivalente, já com indentação bonitinha.
//
// Cada tipo de nó da árvore tem um jeito de ser escrito:
//   nó "Se"      -> "if (...) { ... }"
//   nó "Enquanto" -> "while (...) { ... }"
//   nó "Literal" com valor "console.log" -> o próprio "console.log"
// E assim por diante. As funções "cmd" (comandos) e "expr" (expressões) abaixo
// se chamam de forma recursiva até a árvore inteira virar texto.
//
// Além do código, ele monta um MAPA de linhas: pra cada linha do JavaScript
// gerado, de qual linha do .bnl ela veio. Quando o programa quebra rodando,
// é esse mapa que permite dizer "deu erro na linha 12 do seu .bnl" em vez de
// apontar pra uma linha do JS que a pessoa nunca escreveu.

const fs = require('fs');
const path = require('path');
const { ErroBaiano } = require('./lexer');
const { baianonParaJSON } = require('./baianon');

// Marcas invisíveis que o gerador coloca no começo de cada comando com o número
// da linha do .bnl. No fim elas são retiradas e viram o mapa de linhas.
const MARCA = '', FIM_MARCA = '';
const RE_MARCA = /(\d+)/g;
const tirarMarcaDoInicio = (s) => s.replace(/^\d+/, '');

// Recebe a árvore e devolve { js, mapa }.
// opcoes.pastaBase = pasta do programa .bnl, usada pra achar arquivos .bjson.
function gerarComMapa(ast, opcoes = {}) {
  if (!ast || ast.tipo !== 'Programa') throw new TypeError('gerar() espera a árvore (AST) que o analisar() devolve');
  const pastaBase = opcoes.pastaBase || process.cwd();
  const IND = '  ';  // um nível de indentação = 2 espaços

  // ---------- comandos ----------
  // "nivel" diz quantos níveis de indentação o comando tem (0 = encostado na margem).
  function cmd(no, nivel) {
    const texto = cmdSemMarca(no, nivel);
    return no.linha ? `${MARCA}${no.linha}${FIM_MARCA}${texto}` : texto;
  }

  function cmdSemMarca(no, nivel) {
    const pad = IND.repeat(nivel);  // os espaços do começo da linha
    switch (no.tipo) {
      // cuidha nome(a, b) { ... }  ->  function nome(a, b) { ... }
      case 'DeclFuncao':
        return `${pad}function ${no.nome}(${no.params.join(', ')}) ${bloco(no.corpo, nivel)}`;

      // Um bloco solto { ... }
      case 'Bloco':
        return pad + bloco(no, nivel);

      // mísera / disgraça  ->  const / let (com ou sem valor inicial)
      case 'DeclVariavel': {
        const partes = no.decls.map((d) => (d.valor ? `${d.nome} = ${expr(d.valor, nivel)}` : d.nome));
        return `${pad}${no.tipoDecl} ${partes.join(', ')};`;
      }

      // traga nome de "arquivo";
      case 'Importacao': {
        // Se o arquivo termina em .bjson (o nosso JSON baiano), a gente lê o
        // arquivo AGORA, converte pra JSON normal e embute o resultado no código
        // gerado. Assim o .js final não depende do .bjson pra funcionar.
        if (no.caminho.endsWith('.bjson')) {
          const json = lerBjson(no);
          const recuado = json.split('\n').join('\n' + pad);  // alinha o JSON com a indentação atual
          return `${pad}const ${no.nome} = ${recuado}; // veio de ${no.caminho}`;
        }
        // Qualquer outro arquivo vira um require() normal do Node.
        return `${pad}const ${no.nome} = require(${JSON.stringify(no.caminho)});`;
      }

      // Um ";" sozinho
      case 'Vazio': return `${pad};`;

      // vei / opaí / oxente  ->  if / else if / else
      case 'Se': {
        let s = '';
        // O primeiro ramo é o "if"; os seguintes são "else if".
        no.ramos.forEach((r, i) => {
          s += `${i === 0 ? pad + 'if' : ' else if'} (${expr(r.teste, nivel)}) ${corpoAninhado(r.entao, nivel)}`;
        });
        // O "oxente" (else), se existir. Se ele já for outro "Se", encaixa direto.
        if (no.senao) {
          s += no.senao.tipo === 'Se'
            ? ` else ${tirarMarcaDoInicio(cmd(no.senao, nivel)).trimStart()}`
            : ` else ${corpoAninhado(no.senao, nivel)}`;
        }
        return s;
      }

      // arroche (...) ...  ->  while (...) ...
      case 'Enquanto':
        return `${pad}while (${expr(no.teste, nivel)}) ${corpoAninhado(no.corpo, nivel)}`;

      // arrudeia valor;  ->  return valor;
      case 'Retorno':
        return `${pad}return${no.valor ? ' ' + expr(no.valor, nivel) : ''};`;

      case 'Pare': return `${pad}break;`;         // morreuai
      case 'Continue': return `${pad}continue;`;  // sigacerto

      // Uma expressão usada como comando (chamada de função, atribuição...).
      // Se ela começar com "function", o JavaScript acharia que é uma declaração
      // de função (e daria erro): os parênteses em volta resolvem.
      case 'ComandoExpr': {
        const texto = expr(no.expr, nivel);
        return `${pad}${/^function\b/.test(texto) ? `(${texto})` : texto};`;
      }

      // Se cair aqui, o parser criou um nó que o gerador não conhece (bug nosso).
      default: throw new Error(`Erro interno: o gerador não conhece o comando ${no.tipo}`);
    }
  }

  // Lê o .bjson do traga. Qualquer problema vira um erro baiano apontando pra
  // linha do traga (e, se o erro for dentro do .bjson, dizendo onde lá dentro).
  function lerBjson(no) {
    const arquivo = path.resolve(pastaBase, no.caminho);
    const onde = [no.linhaCaminho || no.linha, no.colunaCaminho || no.coluna];
    let texto;
    try {
      texto = fs.readFileSync(arquivo, 'utf8');
    } catch (e) {
      const motivo = e.code === 'ENOENT' ? 'não existe'
        : e.code === 'EISDIR' ? 'é uma pasta, não um arquivo'
        : `não pôde ser lido (${e.code || e.message})`;
      throw new ErroBaiano(`O arquivo '${no.caminho}' do traga ${motivo} (procurei em ${arquivo})`, ...onde);
    }
    try {
      return baianonParaJSON(texto);
    } catch (e) {
      if (e.name !== 'ErroBaiano') throw e;
      throw new ErroBaiano(`Erro dentro de '${no.caminho}' (linha ${e.linha}, coluna ${e.coluna} de lá): ${e.detalhe}`, ...onde);
    }
  }

  // Escreve um bloco { ... }, cada comando de dentro um nível mais pra direita.
  // Bloco vazio sai como {} numa linha só.
  function bloco(no, nivel) {
    if (no.corpo.length === 0) return '{}';
    const dentro = no.corpo.map((c) => cmd(c, nivel + 1)).join('\n');
    return `{\n${dentro}\n${IND.repeat(nivel)}}`;
  }

  // Corpo de um if/while. Se o programador não usou chaves (vei (x) amostre(1);),
  // a gente coloca as chaves por ele, pro JavaScript gerado ficar mais legível
  // e mais seguro.
  function corpoAninhado(no, nivel) {
    if (no.tipo === 'Bloco') return bloco(no, nivel);
    return bloco({ corpo: [no] }, nivel);
  }

  // ---------- expressões ----------
  // Aqui NÃO tem indentação do começo da linha, porque a expressão faz parte
  // de uma linha que já foi começada por quem chamou. O "nivel" só importa pra
  // objetos e funções, que ocupam várias linhas.
  function expr(no, nivel) {
    switch (no.tipo) {
      // Número e literais (true, false, null, this, console.log) saem como vieram.
      case 'Numero': case 'Literal': return no.valor;

      // Texto: devolve com as mesmas aspas que o programador usou.
      case 'Texto': return texto(no.valor, no.aspas);

      case 'Ident': return no.nome;
      case 'Grupo': return `(${expr(no.expr, nivel)})`;

      // a + b, a && b ...  (o "mais" do baianês já chegou aqui como "&&")
      case 'Binaria': return `${expr(no.esq, nivel)} ${no.op} ${expr(no.dir, nivel)}`;

      // !x, -x, ++x  (operador antes). Cuidado: "- -x" não pode virar "--x",
      // que no JavaScript é o decremento! Nesse caso sai com espaço: "- -x".
      case 'Unaria': {
        const arg = expr(no.arg, nivel);
        const espaco = no.op === '-' && arg.startsWith('-') ? ' ' : '';
        return `${no.op}${espaco}${arg}`;
      }
      // i++, i--  (operador depois)
      case 'Posfixa': return `${expr(no.arg, nivel)}${no.op}`;

      // x = 1, x += 2 ...
      case 'Atribuicao': return `${expr(no.alvo, nivel)} ${no.op} ${expr(no.valor, nivel)}`;

      // f(a, b)   |   obj.prop   |   lista[i]
      case 'Chamada': return `${expr(no.callee, nivel)}(${no.args.map((a) => expr(a, nivel)).join(', ')})`;
      case 'Membro': {
        // "5.toFixed(2)" é erro no JavaScript (o ponto vira casa decimal).
        // Com parênteses funciona: "(5).toFixed(2)".
        const objeto = expr(no.objeto, nivel);
        return `${no.objeto.tipo === 'Numero' ? `(${objeto})` : objeto}.${no.prop}`;
      }
      case 'Indice': return `${expr(no.objeto, nivel)}[${expr(no.indice, nivel)}]`;

      // zerobala Pedido("Pedro")  ->  new Pedido("Pedro")
      case 'Novo': return `new ${expr(no.classe, nivel)}(${no.args.map((a) => expr(a, nivel)).join(', ')})`;

      // [1, 2, 3]
      case 'Lista': return `[${no.itens.map((i) => expr(i, nivel)).join(', ')}]`;

      // { chave: valor, ... }  em várias linhas, uma propriedade por linha.
      case 'Objeto': {
        if (no.props.length === 0) return '{}';
        const pad = IND.repeat(nivel + 1);
        const linhas = no.props.map((p) => {
          // Chave que veio entre aspas sai com as mesmas aspas (e os mesmos
          // escapes); chave que veio como nome sai como nome.
          const chave = p.aspas ? texto(p.chave, p.aspas) : p.chave;
          return `${pad}${chave}: ${expr(p.valor, nivel + 1)}`;
        });
        return `{\n${linhas.join(',\n')}\n${IND.repeat(nivel)}}`;
      }

      // Função usada como valor: cuidha (a) { ... }  ->  function(a) { ... }
      case 'FuncaoExpr':
        return `function${no.nome ? ' ' + no.nome : ''}(${no.params.join(', ')}) ${bloco(no.corpo, nivel)}`;

      default: throw new Error(`Erro interno: o gerador não conhece a expressão ${no.tipo}`);
    }
  }

  // Uma string com as aspas originais. Se por acaso ela tiver os caracteres
  // usados nas marcas de linha, eles saem como escape () pra não se perder.
  function texto(valor, aspas) {
    return `${aspas}${valor.replace(//g, '\\uE000').replace(//g, '\\uE001')}${aspas}`;
  }

  // Gera cada comando do programa, um por linha, e fecha com uma quebra de linha.
  let comMarcas;
  try {
    comMarcas = ast.corpo.map((c) => cmd(c, 0)).join('\n') + '\n';
  } catch (e) {
    if (e instanceof RangeError) throw new ErroBaiano('Código aninhado demais pra gerar o JavaScript', 1, 1);
    throw e;
  }

  // Tira as marcas e monta o mapa: mapa[n - 1] = linha do .bnl da linha n do JS.
  // Linha sem marca (continuação de um objeto, de um JSON embutido...) herda a
  // linha do comando de cima.
  const mapa = [];
  let linhaBnl = 1;
  const js = comMarcas.split('\n').map((l) => {
    const marcas = [...l.matchAll(RE_MARCA)];
    if (marcas.length) linhaBnl = Number(marcas[0][1]);
    mapa.push(linhaBnl);
    return l.replace(RE_MARCA, '');
  }).join('\n');
  return { js, mapa };
}

// Versão simples, só com o código (é a que a linha de comando sempre usou).
const gerar = (ast, opcoes) => gerarComMapa(ast, opcoes).js;

module.exports = { gerar, gerarComMapa };
