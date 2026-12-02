// ============================================================================
// ANALISADOR LÉXICO (a primeira fase do transpilador)
// ============================================================================
// O que ele faz: pega o texto do programa .bnl e quebra em pedacinhos chamados
// TOKENS. Um token é a menor peça com significado: um número, uma palavra, uma
// string, um operador...
//
// Exemplo: a linha   mísera x = 10;
// vira estes tokens:  CONST("mísera")  IDENT("x")  "="  NUMERO("10")  ";"
//
// Como ele pensa: lê o código caractere por caractere. O primeiro caractere de
// cada pedaço decide o que vem pela frente (dígito = número, letra = palavra,
// aspas = string...) e ele vai "comendo" caracteres enquanto eles combinarem
// com aquele tipo. Isso é o que a teoria chama de autômato finito.
//
// Erros que esta fase pega: caractere que não existe na linguagem, string ou
// comentário que nunca fecha, escape inválido dentro de string e número mal
// escrito (colado em letra ou com zero à esquerda).

const { PALAVRAS_RESERVADAS } = require('./lexemas');

// Erro com sotaque. Toda mensagem começa com "Oxe!" e diz a linha e a coluna,
// pra quem escreveu o programa saber exatamente onde o problema está.
// É o mesmo erro pra todas as fases (léxica, sintática, semântica, geração).
class ErroBaiano extends Error {
  constructor(msg, linha, coluna) {
    super(`Oxe! ${msg} (linha ${linha}, coluna ${coluna})`);
    this.name = 'ErroBaiano';
    this.detalhe = msg;   // só a explicação, sem o "Oxe!" e sem a posição
    this.linha = linha;   // a posição separada, pra interface visual marcar a linha
    this.coluna = coluna;
  }
}

// Lista de operadores e pontuação.
// A ordem importa: os maiores vêm primeiro. Assim "===" é reconhecido inteiro
// antes de alguém achar que são um "==" e um "=" soltos.
const SIMBOLOS = [
  '===', '!==',
  '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=',
  '+', '-', '*', '/', '%', '<', '>', '=', '!',
  '(', ')', '{', '}', '[', ']', ',', ';', '.', ':',
];

// Coisas do JavaScript que o Baianol# não tem. Em vez de um "caractere
// desconhecido" seco, o erro já explica o que fazer.
const NAO_SUPORTADO = [
  ['=>', 'O Baianol# não tem arrow function (=>). Use cuidha (a, b) { arrudeia ...; }'],
  ['**', "O Baianol# não tem o operador '**'. Use Math.pow(base, expoente)"],
  ['%=', "O Baianol# não tem o operador '%='. Escreva x = x % y"],
];
const DICAS = {
  '?': 'O Baianol# não tem o operador ternário (a ? b : c). Use vei / oxente',
  '`': 'O Baianol# não tem template string (crase). Use aspas e junte os pedaços com +',
  '&': "Pro 'e' lógico use 'mais' ou '&&'",
  '|': "Pro 'ou' lógico use '||'",
  '“': 'Essa é a aspa curva de editor de texto (Word). Use aspas retas: " ou \'',
  '”': 'Essa é a aspa curva de editor de texto (Word). Use aspas retas: " ou \'',
  '‘': 'Essa é a aspa curva de editor de texto (Word). Use aspas retas: " ou \'',
  '’': 'Essa é a aspa curva de editor de texto (Word). Use aspas retas: " ou \'',
  '#': 'O # não é usado no Baianol#, só no nome dele. Comentário é com //',
};

// Uma "letra" aqui é a-z, A-Z, "_", "$" ou qualquer letra acentuada (ç, á, í...).
// Por isso dá pra escrever "disgraça" e "opaí" sem dor de cabeça.
const ehLetra = (c) => c !== undefined && /^[\p{L}_$]$/u.test(c);
const ehDigito = (c) => c !== undefined && c >= '0' && c <= '9';
// No meio de um nome também valem dígitos e acentos "soltos" (marcas combinantes).
const continuaNome = (c) => ehLetra(c) || ehDigito(c) || (c !== undefined && /^[\p{Mn}\p{Mc}]$/u.test(c));

// Função principal: recebe o texto inteiro do programa e devolve a lista de tokens.
function tokenizar(texto) {
  if (typeof texto !== 'string') throw new TypeError('tokenizar() espera o código-fonte como texto');
  // NFC junta letra + acento num caractere só. Assim "mísera" digitado com o
  // acento separado (comum em arquivo vindo de Mac) continua sendo a palavra reservada.
  const fonte = texto.normalize('NFC');
  const tokens = [];
  let i = 0;                  // posição atual no texto
  let linha = 1, coluna = 1;  // onde estamos (só pra mensagens de erro bonitas)

  // Anda um caractere pra frente, mantendo a contagem de linha e coluna em dia.
  const avancar = () => {
    const c = fonte[i++];
    if (c === '\n') { linha++; coluna = 1; } else { coluna++; }
    return c;
  };
  // Espia o caractere k posições à frente, sem andar.
  const olhar = (k = 0) => fonte[i + k];
  // Guarda um token novo na lista, com o lugar onde ele nasceu e onde terminou
  // (o fim serve pra apontar "faltou ';' depois daqui").
  const add = (tipo, valor, l, c) => tokens.push({ tipo, valor, linha: l, coluna: c, linhaFim: linha, colunaFim: coluna });

  while (i < fonte.length) {
    const c = olhar();
    // Guardamos o ponto onde o token começa, porque é ali que um erro deve apontar.
    const l = linha, col = coluna;

    // 1) Espaços, tabs e quebras de linha: não significam nada, só pula.
    if (/\s/.test(c)) { avancar(); continue; }

    // 2) Comentários: o transpilador joga tudo fora.
    //    "// assim"  vai até o fim da linha;  "/* assim */"  vai até fechar.
    if (c === '/' && olhar(1) === '/') {
      while (i < fonte.length && olhar() !== '\n') avancar();
      continue;
    }
    if (c === '/' && olhar(1) === '*') {
      avancar(); avancar();
      while (i < fonte.length && !(olhar() === '*' && olhar(1) === '/')) avancar();
      if (i >= fonte.length) throw new ErroBaiano('Comentário /* aberto aqui e nunca fechado com */', l, col);
      avancar(); avancar();
      continue;
    }

    // 3) Números: inteiros (42) e com casas decimais (3.14).
    //    Só aceita o ponto se tiver dígito depois dele, senão "lista.length"
    //    e coisas parecidas se confundiriam.
    if (ehDigito(c)) {
      let num = '';
      while (ehDigito(olhar())) num += avancar();
      if (olhar() === '.' && ehDigito(olhar(1))) {
        num += avancar();
        while (ehDigito(olhar())) num += avancar();
      }
      // "2x" ou "1e5": número grudado em letra não é número nem nome.
      if (continuaNome(olhar())) {
        let resto = '';
        for (let j = i; continuaNome(fonte[j]); j++) resto += fonte[j];
        throw new ErroBaiano(`Número mal escrito: '${num}${resto}'. Número não pode ter letra grudada, e nome de variável não pode começar com número`, l, col);
      }
      // "0123" no JavaScript antigo vira número octal (83!). Melhor proibir.
      if (/^0\d/.test(num)) {
        throw new ErroBaiano(`Número '${num}' com zero à esquerda: o JavaScript leria como octal. Escreva sem o zero`, l, col);
      }
      add('NUMERO', num, l, col);
      continue;
    }

    // 4) Palavras: começam com letra e seguem com letras ou dígitos.
    //    Depois de ler a palavra inteira, a gente consulta a tabela de lexemas:
    //    se for reservada (vei, arroche...), vira o token dela; se não, é um
    //    IDENT, ou seja, um nome inventado pelo programador (variável, função...).
    if (ehLetra(c)) {
      let palavra = '';
      while (continuaNome(olhar())) palavra += avancar();
      const tipo = Object.prototype.hasOwnProperty.call(PALAVRAS_RESERVADAS, palavra) ? PALAVRAS_RESERVADAS[palavra] : 'IDENT';
      add(tipo, palavra, l, col);
      continue;
    }

    // 5) Strings: texto entre aspas duplas ou simples.
    //    Lê até achar a aspa que fecha, e dá erro se a linha acabar antes.
    //    O texto é guardado "cru", com os escapes (\n, \") do jeito que vieram,
    //    porque o JavaScript gerado vai usar a mesma string.
    if (c === '"' || c === "'") {
      const aspas = avancar();
      let s = '';
      while (i < fonte.length && olhar() !== aspas) {
        if (olhar() === '\n' || olhar() === '\r') {
          throw new ErroBaiano('String quebrou a linha sem fechar as aspas', l, col);
        }
        if (olhar() === '\\') {
          const lb = linha, cb = coluna;
          s += avancar();                  // a barra
          const e = olhar();
          if (e === undefined) break;      // arquivo acabou: cai no erro de string aberta
          // \x precisa de 2 dígitos hexadecimais e \u de 4 (ou {1 a 6}).
          if (e === 'x' && !/^[0-9a-fA-F]{2}/.test(fonte.slice(i + 1))) {
            throw new ErroBaiano('Escape \\x inválido: precisa de 2 dígitos hexadecimais (ex.: \\x41)', lb, cb);
          }
          if (e === 'u') {
            const m = /^(?:[0-9a-fA-F]{4}|\{([0-9a-fA-F]{1,6})\})/.exec(fonte.slice(i + 1));
            if (!m || (m[1] && parseInt(m[1], 16) > 0x10ffff)) {
              throw new ErroBaiano('Escape \\u inválido: use 4 dígitos hexadecimais (ex.: \\u00e9)', lb, cb);
            }
          }
          // Barra no fim da linha = continuação de linha (vale até com \r\n).
          if (e === '\r' && olhar(1) === '\n') s += avancar();
          s += avancar();
          continue;
        }
        s += avancar();
      }
      if (i >= fonte.length) throw new ErroBaiano(`String aberta aqui e nunca fechada (faltou a ${aspas} do fim)`, l, col);
      avancar(); // consome a aspa que fecha
      add('STRING', s, l, col);
      // Lembra qual aspa foi usada, pra o gerador devolver igualzinho.
      tokens[tokens.length - 1].aspas = aspas;
      continue;
    }

    // 6) Coisas do JavaScript que não existem aqui (=>, **, %=): erro explicado.
    const naoTem = NAO_SUPORTADO.find(([s]) => fonte.startsWith(s, i));
    if (naoTem) throw new ErroBaiano(naoTem[1], l, col);

    // 7) Operadores e pontuação: procura na lista de símbolos o primeiro que
    //    casa com o texto a partir daqui (lembra que os maiores vêm antes).
    const simbolo = SIMBOLOS.find((s) => fonte.startsWith(s, i));
    if (simbolo) {
      for (let k = 0; k < simbolo.length; k++) avancar();
      add(simbolo, simbolo, l, col);
      continue;
    }

    // Se chegou aqui, o caractere não é de lugar nenhum. Reclama, mostrando o
    // código dele (U+...) porque às vezes é um caractere invisível.
    const ponto = fonte.codePointAt(i);
    const caractere = String.fromCodePoint(ponto);
    const codigo = 'U+' + ponto.toString(16).toUpperCase().padStart(4, '0');
    const dica = DICAS[caractere] ? `. ${DICAS[caractere]}` : '';
    throw new ErroBaiano(`Que isso assim? Caractere desconhecido '${caractere}' (${codigo})${dica}`, l, col);
  }

  // Token especial que marca o fim do arquivo, pro parser saber quando parar.
  add('EOF', '', linha, coluna);
  return tokens;
}

module.exports = { tokenizar, ErroBaiano };
