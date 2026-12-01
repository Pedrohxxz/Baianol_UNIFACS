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

const { PALAVRAS_RESERVADAS } = require('./lexemas');

// Erro com sotaque. Toda mensagem começa com "Oxe!" e diz a linha e a coluna,
// pra quem escreveu o programa saber exatamente onde o problema está.
class ErroBaiano extends Error {
  constructor(msg, linha, coluna) {
    super(`Oxe! ${msg} (linha ${linha}, coluna ${coluna})`);
    this.name = 'ErroBaiano';
    // Guarda a posição separada também, pra interface visual marcar a linha do erro.
    this.linha = linha;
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

// Uma "letra" aqui é a-z, A-Z, "_", "$" ou qualquer letra acentuada (ç, á, í...).
// Por isso dá pra escrever "disgraça" e "opaí" sem dor de cabeça.
const ehLetra = (c) => /[\p{L}_$]/u.test(c);
const ehDigito = (c) => c >= '0' && c <= '9';

// Função principal: recebe o texto inteiro do programa e devolve a lista de tokens.
function tokenizar(fonte) {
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
  // Guarda um token novo na lista, com o lugar onde ele nasceu.
  const add = (tipo, valor, l, c) => tokens.push({ tipo, valor, linha: l, coluna: c });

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
      if (i >= fonte.length) throw new ErroBaiano('Comentário aberto e nunca fechado', l, col);
      avancar(); avancar();
      continue;
    }

    // 3) Números: inteiros (42) e com casas decimais (3.14).
    //    Só aceita o ponto se tiver dígito depois dele, senão "lista.length"
    //    e coisas parecidas se confundiriam.
    if (ehDigito(c)) {
      let num = '';
      while (i < fonte.length && ehDigito(olhar())) num += avancar();
      if (olhar() === '.' && ehDigito(olhar(1))) {
        num += avancar();
        while (i < fonte.length && ehDigito(olhar())) num += avancar();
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
      while (i < fonte.length && (ehLetra(olhar()) || ehDigito(olhar()))) palavra += avancar();
      const tipo = PALAVRAS_RESERVADAS[palavra];
      add(tipo || 'IDENT', palavra, l, col);
      continue;
    }

    // 5) Strings: texto entre aspas duplas ou simples.
    //    Lê até achar a aspa que fecha, e dá erro se a linha acabar antes.
    if (c === '"' || c === "'") {
      const aspas = avancar();
      let s = '';
      while (i < fonte.length && olhar() !== aspas) {
        if (olhar() === '\n') throw new ErroBaiano('String quebrou a linha sem fechar as aspas', l, col);
        if (olhar() === '\\') s += avancar(); // barra invertida: guarda ela e o próximo caractere (\n, \")
        s += avancar();
      }
      if (i >= fonte.length) throw new ErroBaiano('String aberta e nunca fechada', l, col);
      avancar(); // consome a aspa que fecha
      add('STRING', s, l, col);
      // Lembra qual aspa foi usada, pra o gerador devolver igualzinho.
      tokens[tokens.length - 1].aspas = aspas;
      continue;
    }

    // 6) Operadores e pontuação: procura na lista de símbolos o primeiro que
    //    casa com o texto a partir daqui (lembra que os maiores vêm antes).
    const simbolo = SIMBOLOS.find((s) => fonte.startsWith(s, i));
    if (simbolo) {
      for (let k = 0; k < simbolo.length; k++) avancar();
      add(simbolo, simbolo, l, col);
      continue;
    }

    // Se chegou aqui, o caractere não é de lugar nenhum. Reclama.
    throw new ErroBaiano(`Que isso assim? Caractere desconhecido '${c}'`, l, col);
  }

  // Token especial que marca o fim do arquivo, pro parser saber quando parar.
  add('EOF', '', linha, coluna);
  return tokens;
}

module.exports = { tokenizar, ErroBaiano };
