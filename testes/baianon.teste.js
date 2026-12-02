// ============================================================================
// TESTES DO BaiaNON (o subdialeto JSON, arquivos .bjson)
// ============================================================================

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { lerBaianon, baianonParaJSON } = require('../src/baianon');
const { EXEMPLOS } = require('./ajuda');

const VALIDOS = [
  { nome: 'palavras baianas', fonte: '{ a: rebocado, b: aonde, c: vazio }', valor: { a: true, b: false, c: null } },
  { nome: 'chaves com e sem aspas, aspas simples', fonte: `{ nome: "Dinha", 'bairro': 'Rio Vermelho' }`, valor: { nome: 'Dinha', bairro: 'Rio Vermelho' } },
  { nome: 'vírgula sobrando e comentários', fonte: '// cardápio\n{ itens: [1, 2, /* três */ 3,], }', valor: { itens: [1, 2, 3] } },
  { nome: 'números negativos e decimais', fonte: '[-1, 2.5, 0]', valor: [-1, 2.5, 0] },
  { nome: 'escapes do JavaScript', fonte: '["a\\nb", "\\u00e9", "\\x41", "c:\\\\pasta", "\\"oi\\""]', valor: ['a\nb', 'é', 'A', 'c:\\pasta', '"oi"'] },
  { nome: 'tab dentro da string', fonte: '{ a: "x\ty" }', valor: { a: 'x\ty' } },
  { nome: 'palavra reservada como chave', fonte: '{ vazio: 1, de: 2 }', valor: { vazio: 1, de: 2 } },
  { nome: '__proto__ vira chave normal', fonte: '{ __proto__: { x: 1 } }', json: '{"__proto__":{"x":1}}' },
  { nome: 'valor solto (não só objeto)', fonte: '"só um texto"', valor: 'só um texto' },
];

const INVALIDOS = [
  { nome: 'arquivo vazio', fonte: '  // nada\n', contem: 'está vazio' },
  { nome: 'chave repetida', fonte: '{ a: 1,\n  a: 2 }', contem: "Chave 'a' repetida no mesmo objeto (a primeira está na linha 1)", linha: 2, coluna: 3 },
  { nome: 'objeto não fechado', fonte: '{ a: 1,', contem: "O '{' aberto aqui nunca foi fechado", linha: 1, coluna: 1 },
  { nome: 'lista não fechada', fonte: '[1, 2', contem: "O '[' aberto aqui nunca foi fechado" },
  { nome: 'faltou vírgula', fonte: '{ a: 1 b: 2 }', contem: "Esperava ',' ou '}'" },
  { nome: 'texto sem aspas', fonte: '{ a: oi }', contem: 'Texto vai entre aspas' },
  { nome: 'true do JSON comum', fonte: '{ a: true }', contem: 'rebocado/aonde/vazio' },
  { nome: 'faltou dois-pontos', fonte: '{ a 1 }', contem: "Depois da chave 'a' vem ':'" },
  { nome: 'vírgula sem valor', fonte: '[1, , 2]', contem: 'Vírgula sem valor' },
  { nome: 'menos sem número', fonte: '[-a]', contem: "Depois do '-'" },
  { nome: 'sobra depois do valor', fonte: '{ } { }', contem: 'Sobrou' },
  { nome: 'notação científica', fonte: '{ a: 1e5 }', contem: "'1e5'" },
  { nome: 'chave numérica', fonte: '{ 1: 2 }', contem: 'Chave inválida' },
  { nome: 'aninhado demais', fonte: '['.repeat(20000) + ']'.repeat(20000), contem: 'aninhado demais' },
];

module.exports = (teste) => {
  for (const c of VALIDOS) {
    teste(`lê: ${c.nome}`, () => {
      if (c.json) assert.strictEqual(JSON.stringify(lerBaianon(c.fonte)), c.json);
      else assert.deepStrictEqual(lerBaianon(c.fonte), c.valor);
    });
  }
  for (const c of INVALIDOS) {
    teste(`recusa: ${c.nome}`, () => {
      assert.throws(() => lerBaianon(c.fonte), (e) => {
        assert.strictEqual(e.name, 'ErroBaiano', e.message);
        assert.ok(e.message.includes(c.contem), `A mensagem não tem "${c.contem}":\n  ${e.message}`);
        if (c.linha !== undefined) assert.strictEqual(e.linha, c.linha, e.message);
        if (c.coluna !== undefined) assert.strictEqual(e.coluna, c.coluna, e.message);
        return true;
      });
    });
  }
  teste('bavi.bjson dos exemplos vira JSON válido', () => {
    const json = baianonParaJSON(fs.readFileSync(path.join(EXEMPLOS, 'bavi.bjson'), 'utf8'));
    const dados = JSON.parse(json);
    assert.strictEqual(dados.estadio, 'Fonte Nova');
    assert.deepStrictEqual(dados.times.map((t) => t.nome), ['Bahia', 'Vitória']);
    assert.strictEqual(dados.linhas.length, 8);
    assert.deepStrictEqual(dados.times.map((t) => t.escudo), ['bahia.svg', 'vitoria.svg']);
    assert.strictEqual(dados.ativo, true);
    assert.strictEqual(dados.campeao, null);
  });
};
