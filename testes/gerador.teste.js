// ============================================================================
// TESTES DE GERAÇÃO: programas CERTOS têm que compilar, virar JavaScript
// válido e rodar com a saída esperada. Também confere os casos em que o JS
// precisa de um cuidado especial (que antes saíam quebrados) e o mapa de
// linhas usado pra explicar erros de execução.
// ============================================================================

const assert = require('assert');
const { compilarPorFase, rodarBaianol, rodarJs } = require('./ajuda');

const PROGRAMAS = [
  { nome: 'recursão', fonte: 'cuidha fat(n) { vei (n < 2) arrudeia 1; arrudeia n * fat(n - 1); }\namostre(fat(5));', saida: '120' },
  { nome: 'chamar função antes de declarar', fonte: 'amostre(dobro(2));\ncuidha dobro(x) { arrudeia x * 2; }', saida: '4' },
  { nome: 'função usa variável declarada depois', fonte: 'cuidha f() { arrudeia z; }\ndisgraça z = 3;\namostre(f());', saida: '3' },
  { nome: 'bloco interno com o mesmo nome', fonte: 'disgraça a = 1;\n{ disgraça a = 2; amostre(a); }\namostre(a);', saida: '2\n1' },
  { nome: 'declaração no corpo sem chaves', fonte: 'vei (rebocado) disgraça y = 1;\namostre("ok");', saida: 'ok' },
  { nome: 'função nomeada como valor', fonte: 'mísera f = cuidha g(n) { vei (n > 0) arrudeia g(n - 1); arrudeia "fim"; };\namostre(f(3));', saida: 'fim' },
  { nome: 'arguments dentro de função', fonte: 'cuidha f() { arrudeia arguments.length; }\namostre(f(1, 2));', saida: '2' },
  { nome: 'atribuição de propósito na condição (com parênteses)', fonte: 'disgraça x = 0;\nvei ((x = 5)) amostre(x);', saida: '5' },
  { nome: 'palavras reservadas como chave e propriedade', fonte: 'mísera o = { de: 1, vazio: 2, "a b": 3 };\namostre(o.de + o.vazio + o["a b"]);', saida: '6' },
  { nome: 'oxente vei', fonte: 'disgraça x = 2;\nvei (x === 1) amostre(1);\noxente vei (x === 2) amostre(2);\noxente amostre(3);', saida: '2' },
  { nome: 'opaí em sequência', fonte: 'disgraça n = 5;\nvei (n < 0) amostre("neg"); opaí (n < 3) amostre("pouco"); opaí (n < 10) amostre("médio"); oxe amostre("muito");', saida: 'médio' },
  { nome: 'laço com morreuai e sigacerto', fonte: 'disgraça i = 0, s = "";\narroche (rebocado) { i++; vei (i > 5) morreuai; vei (i % 2 === 0) sigacerto; s += i; }\namostre(s);', saida: '135' },
  { nome: 'closure dentro do laço', fonte: 'disgraça i = 0;\narroche (i < 2) { mísera f = cuidha () { arrudeia i; }; amostre(f()); i++; }', saida: '0\n1' },
  { nome: 'zerobala e issae', fonte: 'cuidha Ponto(x) { issae.x = x; }\nmísera p = zerobala Ponto(7);\namostre(p.x);', saida: '7' },
  { nome: 'globais do Node (Math, JSON, Number)', fonte: 'amostre(Math.max(1, 2), JSON.stringify([1]), Number("3"));', saida: '2 [1] 3' },
  { nome: 'escapes em strings', fonte: 'amostre("a\\tb\\u00e9\\x41", \'d\\\'e\');', saida: 'a\tbéA d\'e' },
  { nome: 'acento separado (NFD) vira palavra reservada', fonte: 'mísera x = 1;\namostre(x);', saida: '1' },
  { nome: 'nome parecido com palavra reservada não dá alarme falso', fonte: 'disgraça vez = 1, trago = 2, veia = 3;\nvez = vez + trago;\namostre(vez, veia);', saida: '3 3' },
  { nome: 'arquivo com CRLF e BOM', fonte: '﻿disgraça x = 1;\r\namostre(x);\r\n', saida: '1' },
];

module.exports = (teste) => {
  for (const p of PROGRAMAS) {
    teste(`roda: ${p.nome}`, () => assert.strictEqual(rodarBaianol(p.fonte).trim(), p.saida));
  }

  // Casos em que o JavaScript gerado antes saía errado ou inválido.
  teste('"- -x" não vira "--x" (que seria decremento)', () => {
    const { js } = compilarPorFase('disgraça x = 3;\namostre(- -x, x);');
    assert.ok(js.includes('- -x'), js);
    assert.strictEqual(rodarJs(js).saida.trim(), '3 3');
  });
  teste('método de número ganha parênteses: (5).toFixed', () => {
    const { js } = compilarPorFase('amostre(5.toFixed(1));');
    assert.ok(js.includes('(5).toFixed(1)'), js);
    assert.strictEqual(rodarJs(js).saida.trim(), '5.0');
  });
  teste('função anônima chamada como comando ganha parênteses', () => {
    const { js } = compilarPorFase('cuidha () { amostre("rodou"); }();');
    assert.ok(js.startsWith('(function'), js);
    assert.strictEqual(rodarJs(js).saida.trim(), 'rodou');
  });
  teste('chave de objeto entre aspas mantém os escapes', () => {
    const { js } = compilarPorFase('mísera o = { "a\\"b": 1 };\namostre(Object.keys(o)[0]);');
    assert.strictEqual(rodarJs(js).saida.trim(), 'a"b');
  });
  teste('palavra que existe no Object.prototype não vira palavra reservada', () => {
    assert.strictEqual(rodarBaianol('mísera constructor = 1;\namostre(constructor);').trim(), '1');
  });

  // O mapa de linhas: linha do JS gerado -> linha do .bnl.
  teste('mapa de linhas aponta a linha certa do .bnl', () => {
    const fonte = 'mísera o = {\n  a: 1,\n  b: 2\n};\n\n// comentário\ncuidha f() {\n  arrudeia o.c.d;\n}\nf();';
    const { js, mapa } = compilarPorFase(fonte);
    assert.strictEqual(mapa.length, js.split('\n').length);
    const linhaJs = js.split('\n').findIndex((l) => l.includes('return o.c.d')) + 1;
    assert.strictEqual(mapa[linhaJs - 1], 8);
    const exec = rodarJs(js);
    assert.notStrictEqual(exec.codigo, 0);
    const m = /\[stdin\]:(\d+)/.exec(exec.erros);
    assert.strictEqual(mapa[Number(m[1]) - 1], 8, exec.erros);
  });

  teste('JavaScript gerado não tem as marcas internas de linha', () => {
    const { js } = compilarPorFase('vei (rebocado) amostre(1);\noxente vei (aonde) amostre(2);');
    assert.ok(!/[]/.test(js), js);
    assert.ok(js.includes('} else if (false)'), js);
  });
};
