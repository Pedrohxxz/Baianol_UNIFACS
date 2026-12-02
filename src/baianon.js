// ============================================================================
// SUBDIALETO JSON: BaiaNON (Baianol Object Notation), arquivos .bjson
// ============================================================================
// É o JSON com sotaque baiano. Em vez de true, false e null, usa as palavras
// do Baianol#. E é mais folgado que o JSON normal:
//
//   rebocado -> true        aonde -> false        vazio -> null
//   as chaves podem vir sem aspas
//   aceita comentários  (// assim  ou  /* assim */)
//   aceita vírgula sobrando no final de listas e objetos
//   strings com aspas duplas ou simples
//
// Pra não reinventar a roda, ele usa o MESMO analisador léxico do Baianol#
// (lexer.js). O que muda é só a gramática, que é bem menor:
//
//   Valor   ::= Objeto | Lista | STRING | NUMERO | "-" NUMERO | "rebocado" | "aonde" | "vazio"
//   Objeto  ::= "{" ( Par ( "," Par )* ","? )? "}"
//   Par     ::= ( Nome | STRING ) ":" Valor
//   Lista   ::= "[" ( Valor ( "," Valor )* ","? )? "]"
//
// Erros que ele pega (além dos do léxico): valor que não existe em JSON (um
// nome solto, uma conta...), chave repetida no mesmo objeto, "{" ou "[" que
// nunca fecha, vírgula sem valor e sobra depois do valor principal.

const { tokenizar, ErroBaiano } = require('./lexer');

const NOME = /^[\p{L}_$][\p{L}\p{N}\p{Mn}\p{Mc}_$]*$/u;
const descrever = (t) => (t.tipo === 'EOF' ? 'o fim do arquivo' : `'${t.valor}'`);

// O lexer guarda a string "crua", com os escapes do jeito que foram escritos
// (\n, \", é...). Aqui ela vira o texto de verdade, com as mesmas regras
// do JavaScript. (O lexer já recusou \x e \u mal escritos.)
const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
function decodificar(cru) {
  let s = '';
  for (let i = 0; i < cru.length; i++) {
    if (cru[i] !== '\\') { s += cru[i]; continue; }
    const e = cru[++i];
    if (e === 'x') { s += String.fromCharCode(parseInt(cru.substr(i + 1, 2), 16)); i += 2; }
    else if (e === 'u' && cru[i + 1] === '{') { const fim = cru.indexOf('}', i); s += String.fromCodePoint(parseInt(cru.slice(i + 2, fim), 16)); i = fim; }
    else if (e === 'u') { s += String.fromCharCode(parseInt(cru.substr(i + 1, 4), 16)); i += 4; }
    else if (e === '\r') { if (cru[i + 1] === '\n') i++; }            // barra no fim da linha: continuação
    else if (e === '\n' || e === ' ' || e === ' ') { /* continuação de linha: some */ }
    else if (Object.prototype.hasOwnProperty.call(ESCAPES, e)) s += ESCAPES[e];
    else if (e !== undefined) s += e;                                // \" \' \\ e o resto: o próprio caractere
  }
  return s;
}

// Lê um texto BaiaNON e devolve o valor JavaScript correspondente
// (objeto, lista, número, texto, booleano ou null).
function lerBaianon(fonte) {
  const tokens = tokenizar(fonte);  // 1º passo: quebra em tokens
  let pos = 0;                      // 2º passo: um parser pequeno anda por eles

  // O token em que estamos agora (nunca passa do EOF).
  const atual = () => tokens[Math.min(pos, tokens.length - 1)];
  const avancar = () => { const t = atual(); if (t.tipo !== 'EOF') pos++; return t; };

  // Lança erro apontando pra um token (o atual, se nenhum for dado).
  const erro = (msg, t = atual()) => { throw new ErroBaiano(msg, t.linha, t.coluna); };

  // Fecha "}" ou "]". Se o arquivo acabar antes, aponta pra quem abriu.
  const fechar = (tipo, abertura) => {
    if (atual().tipo === tipo) return avancar();
    if (atual().tipo === 'EOF') return erro(`O '${abertura.valor}' aberto aqui nunca foi fechado no BaiaNON (faltou o '${tipo}')`, abertura);
    return erro(`Esperava ',' ou '${tipo}' no BaiaNON mas veio ${descrever(atual())}`);
  };

  // Um valor qualquer. Olha o primeiro token pra decidir qual é.
  function valor() {
    const t = atual();
    switch (t.tipo) {
      case '{': return objeto();
      case '[': return lista();
      case 'STRING': avancar(); return decodificar(t.valor);
      case 'NUMERO': avancar(); return Number(t.valor);
      case '-': {                                     // número negativo
        avancar();
        if (atual().tipo !== 'NUMERO') return erro(`Depois do '-' tem que vir um número, mas veio ${descrever(atual())}`);
        return -Number(avancar().valor);
      }
      case 'TRUE': avancar(); return true;     // rebocado
      case 'FALSE': avancar(); return false;   // aonde
      case 'NULL': avancar(); return null;     // vazio
      case 'EOF': return erro(pos === 0 ? 'O arquivo BaiaNON está vazio: faltou o valor (ex.: { } ou [ ])' : 'O arquivo BaiaNON acabou antes do valor');
      case ',': return erro('Vírgula sem valor antes dela no BaiaNON');
      default:
        if (t.tipo === 'IDENT') return erro(`Valor inválido no BaiaNON: '${t.valor}'. Texto vai entre aspas ("${t.valor}"); verdadeiro/falso/nulo é rebocado/aonde/vazio`);
        return erro(`Valor inválido no BaiaNON: ${descrever(t)}`);
    }
  }

  // Um objeto: { chave: valor, chave: valor }
  function objeto() {
    const abre = avancar();
    const obj = {};
    const vistas = new Map();   // chave -> token, pra achar chave repetida
    while (atual().tipo !== '}' && atual().tipo !== 'EOF') {
      const t = atual();
      // A chave pode ser um texto entre aspas OU um nome sem aspas.
      // (Até palavras reservadas servem como chave, tipo "vazio: 1".)
      if (t.tipo !== 'STRING' && !NOME.test(t.valor)) {
        if (t.tipo === ',') erro('Vírgula sem par antes dela no objeto BaiaNON');
        erro(`Chave inválida no BaiaNON: ${descrever(t)}. Use um nome ou um texto entre aspas`);
      }
      avancar();
      const chave = t.tipo === 'STRING' ? decodificar(t.valor) : t.valor;
      if (vistas.has(chave)) {
        erro(`Chave '${chave}' repetida no mesmo objeto (a primeira está na linha ${vistas.get(chave).linha})`, t);
      }
      vistas.set(chave, t);
      if (atual().tipo !== ':') erro(`Depois da chave '${chave}' vem ':' e o valor, mas veio ${descrever(atual())}`);
      avancar();
      // defineProperty em vez de obj[chave] = ...: assim até uma chave chamada
      // "__proto__" vira uma chave normal, sem mexer no protótipo do objeto.
      Object.defineProperty(obj, chave, { value: valor(), enumerable: true, writable: true, configurable: true });
      // Sem vírgula depois do par? Então acabou. Com vírgula, segue (ou fecha, se for a sobrando).
      if (atual().tipo !== ',') break;
      avancar();
    }
    fechar('}', abre);
    return obj;
  }

  // Uma lista: [ valor, valor, valor ]
  function lista() {
    const abre = avancar();
    const arr = [];
    while (atual().tipo !== ']' && atual().tipo !== 'EOF') {
      arr.push(valor());
      if (atual().tipo !== ',') break;
      avancar();
    }
    fechar(']', abre);
    return arr;
  }

  // O arquivo inteiro tem que ser UM valor e, depois dele, só o fim do arquivo.
  try {
    const resultado = valor();
    if (atual().tipo !== 'EOF') erro(`Sobrou ${descrever(atual())} depois do valor principal do BaiaNON (o arquivo deve ter um valor só)`);
    return resultado;
  } catch (e) {
    if (e instanceof RangeError) erro('BaiaNON aninhado demais (listas ou objetos demais um dentro do outro)');
    throw e;
  }
}

// Atalho: BaiaNON entra, texto JSON padrão (bonitinho, com 2 espaços) sai.
// É isso que o gerador usa pra embutir o .bjson no JavaScript final.
const baianonParaJSON = (fonte) => JSON.stringify(lerBaianon(fonte), null, 2);

module.exports = { lerBaianon, baianonParaJSON };
