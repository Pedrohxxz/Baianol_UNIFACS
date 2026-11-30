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
//
// Pra não reinventar a roda, ele usa o MESMO analisador léxico do Baianol#
// (lexer.js). O que muda é só a gramática, que é bem menor:
//
//   Valor   ::= Objeto | Lista | STRING | NUMERO | "-" NUMERO | "rebocado" | "aonde" | "vazio"
//   Objeto  ::= "{" ( Par ( "," Par )* ","? )? "}"
//   Par     ::= ( IDENT | STRING ) ":" Valor
//   Lista   ::= "[" ( Valor ( "," Valor )* ","? )? "]"

const { tokenizar, ErroBaiano } = require('./lexer');

// Lê um texto BaiaNON e devolve o valor JavaScript correspondente
// (objeto, lista, número, texto, booleano ou null).
function lerBaianon(fonte) {
  const tokens = tokenizar(fonte);  // 1º passo: quebra em tokens
  let pos = 0;                      // 2º passo: um parser pequeno anda por eles

  // O token em que estamos agora.
  const atual = () => tokens[pos];

  // Lança erro apontando pro token atual.
  const erro = (msg) => { const t = atual(); throw new ErroBaiano(msg, t.linha, t.coluna); };

  // "Aqui TEM que ter esse tipo de token." Se tiver, consome; se não, dá erro.
  const exigir = (tipo) => (atual().tipo === tipo ? tokens[pos++] : erro(`Esperava '${tipo}' no BaiaNON mas veio '${atual().valor}'`));

  // Um valor qualquer. Olha o primeiro token pra decidir qual é.
  function valor() {
    const t = atual();
    switch (t.tipo) {
      case '{': return objeto();
      case '[': return lista();
      case 'STRING':
        // O lexer guarda o texto cru (com os escapes). Aqui a gente passa pelo
        // JSON.parse pra transformar "\n" em quebra de linha de verdade, etc.
        // Também ajeita aspas simples escapadas.
        pos++;
        return JSON.parse('"' + t.valor.replace(/"/g, '\\"').replace(/\\'/g, "'") + '"');
      case 'NUMERO': pos++; return Number(t.valor);
      case '-': pos++; return -Number(exigir('NUMERO').valor);  // número negativo
      case 'TRUE': pos++; return true;     // rebocado
      case 'FALSE': pos++; return false;   // aonde
      case 'NULL': pos++; return null;     // vazio
      default: return erro(`Valor inválido no BaiaNON: '${t.valor}'`);
    }
  }

  // Um objeto: { chave: valor, chave: valor }
  function objeto() {
    exigir('{');
    const obj = {};
    while (atual().tipo !== '}') {
      const t = tokens[pos++];
      // A chave pode ser um texto entre aspas OU um nome sem aspas.
      // (Até palavras reservadas servem como chave, tipo "vazio: 1".)
      if (t.tipo === 'STRING' || /^[\p{L}_$][\p{L}\d_$]*$/u.test(t.valor)) {
        exigir(':');
        obj[t.valor] = valor();
      } else { pos--; erro(`Chave inválida no BaiaNON: '${t.valor}'`); }
      // Sem vírgula depois do par? Então acabou. Com vírgula, segue (ou fecha, se for a sobrando).
      if (atual().tipo !== ',') break;
      pos++;
    }
    exigir('}');
    return obj;
  }

  // Uma lista: [ valor, valor, valor ]
  function lista() {
    exigir('[');
    const arr = [];
    while (atual().tipo !== ']') {
      arr.push(valor());
      if (atual().tipo !== ',') break;
      pos++;
    }
    exigir(']');
    return arr;
  }

  // O arquivo inteiro tem que ser UM valor e, depois dele, só o fim do arquivo.
  const resultado = valor();
  exigir('EOF');
  return resultado;
}

// Atalho: BaiaNON entra, texto JSON padrão (bonitinho, com 2 espaços) sai.
// É isso que o gerador usa pra embutir o .bjson no JavaScript final.
const baianonParaJSON = (fonte) => JSON.stringify(lerBaianon(fonte), null, 2);

module.exports = { lerBaianon, baianonParaJSON };
