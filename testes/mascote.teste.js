// ============================================================================
// TESTES DAS FALAS DA MASCOTE (interface/falas-mascote.js)
// ============================================================================
// Confere que a baiana tem uma fala própria pra cada erro do catálogo de
// testes/erros.teste.js, que nenhuma fala sai com {marcador} sobrando, que
// ela não repete a mesma frase duas vezes seguidas e que cada situação
// (cumprimento, abertura, acerto, conserto...) tem o texto certo.

const assert = require('assert');
const F = require('../interface/falas-mascote');
const { CASOS } = require('./erros.teste');
const { compilarPorFase } = require('./ajuda');

const TAMANHO_MAXIMO = 120;   // fala maior que isso não cabe direito no balão

// Todas as falas do arquivo, achatadas numa lista só.
function todasAsFalas() {
  const lista = [];
  const juntar = (v) => {
    if (typeof v === 'string') lista.push(v);
    else if (Array.isArray(v)) v.forEach(juntar);
    else if (v && typeof v === 'object') Object.values(v).forEach(juntar);
  };
  juntar(F.FALAS);
  F.ERROS.forEach((e) => juntar(e.falas));
  F.ERROS_EXECUCAO.forEach((e) => juntar(e.falas));
  [F.ERRO_GENERICO, F.EXECUCAO_GENERICA, F.PAROU_TEMPO, F.PAROU_SAIDA].forEach(juntar);
  return lista;
}

const conferirFala = (fala, contexto) => {
  assert.ok(fala && fala.trim(), `Fala vazia (${contexto})`);
  assert.ok(!/\{\w+\}/.test(fala), `Sobrou marcador na fala (${contexto}): ${fala}`);
  assert.ok(fala.length <= TAMANHO_MAXIMO, `Fala comprida demais (${fala.length} letras, ${contexto}): ${fala}`);
};

module.exports = (teste) => {
  // ---- cada erro do catálogo tem uma fala específica ----
  for (const c of CASOS) {
    teste(`fala própria pro erro: ${c.nome}`, () => {
      const r = compilarPorFase(c.fonte);
      const { fala, detalhe } = F.falaDoErro({ fase: r.fase, mensagem: r.erro.message, linha: r.erro.linha, coluna: r.erro.coluna });
      conferirFala(fala, c.nome);
      assert.ok(!F.ERRO_GENERICO.includes(fala), `Caiu na fala genérica: "${r.erro.message}"`);
      assert.ok(detalhe.includes(r.erro.detalhe), 'O detalhe tem que trazer a mensagem técnica');
    });
  }

  teste('erro de digitação: a fala traz o nome errado e a sugestão', () => {
    const { fala } = F.falaDoErro({ fase: 'semantico', mensagem: "Oxe! 'nmoe' não foi declarado. Você quis dizer 'nome'? (linha 2, coluna 9)", linha: 2 });
    assert.ok(fala.includes("'nmoe'") && fala.includes("'nome'"), fala);
  });

  teste('palavra do JavaScript: a fala ensina a palavra baiana', () => {
    const { fala } = F.falaDoErro({ fase: 'sintatico', mensagem: "Oxe! 'return' é palavra reservada do JavaScript e não pode ser usada aqui. Em Baianol# o 'return' do JavaScript se escreve 'arrudeia' (linha 1, coluna 14)" });
    assert.ok(fala.includes("'return'") && fala.includes("'arrudeia'"), fala);
  });

  // ---- erros de execução ----
  const EXECUCAO = [
    ["TypeError: Cannot read properties of null (reading 'nome')", "'nome'"],
    ['TypeError: Cannot read properties of undefined (reading \'0\')', "'0'"],
    ['TypeError: Cannot set properties of null (setting \'x\')', 'vazio'],
    ['TypeError: dobro is not a function', "'dobro'"],
    ['TypeError: Pedido is not a constructor', 'Zerobala'],
    ['RangeError: Maximum call stack size exceeded', 'pilha'],
    ["Error: Cannot find module './nada.js'", 'módulo'],
  ];
  for (const [mensagem, trecho] of EXECUCAO) {
    teste(`fala de execução: ${mensagem.slice(0, 48)}`, () => {
      const { fala, detalhe } = F.falaDoErro({ fase: 'execucao', mensagem, linha: 7 });
      conferirFala(fala, mensagem);
      assert.ok(fala.includes(trecho), fala);
      assert.ok(fala.endsWith('Foi na linha 7.'), fala);
      assert.strictEqual(detalhe, mensagem);
    });
  }
  teste('erro de execução desconhecido cai na fala genérica, com a linha', () => {
    const { fala } = F.falaDoErro({ fase: 'execucao', mensagem: 'Error: algo estranho', linha: 3 });
    assert.ok(F.EXECUCAO_GENERICA.some((g) => fala.startsWith(g)), fala);
    assert.ok(fala.includes('linha 3'), fala);
  });
  teste('laço infinito e saída demais têm fala própria', () => {
    assert.ok(F.PAROU_TEMPO.includes(F.falaDoErro({ fase: 'execucao', parado: 'tempo', mensagem: 'x' }).fala));
    assert.ok(F.PAROU_SAIDA.includes(F.falaDoErro({ fase: 'execucao', parado: 'saida', mensagem: 'x' }).fala));
  });
  teste('servidor fora do ar', () => {
    assert.ok(F.FALAS.servidor.includes(F.falaDoErro({ fase: 'servidor', mensagem: 'Oxe! Não consegui falar com o servidor' }).fala));
  });

  // ---- situações de acerto ----
  teste('acerto, acerto sem saída, BaiaNON, conserto e conserto sofrido', () => {
    assert.ok(F.FALAS.ok.includes(F.falaDoOk({ ms: 40 }).fala));
    assert.ok(F.falaDoOk({ ms: 40 }).detalhe.includes('40 ms'));
    assert.ok(F.FALAS.okSemSaida.includes(F.falaDoOk({ saidaVazia: true }).fala));
    assert.ok(F.FALAS.okBaianon.includes(F.falaDoOk({ baianon: true }).fala));
    assert.ok(F.FALAS.consertou.includes(F.falaDoOk({ consertou: true, tentativas: 1 }).fala));
    const sofrido = F.falaDoOk({ consertou: true, tentativas: 4 }).fala;
    assert.ok(sofrido.includes('4'), sofrido);
  });

  teste('cumprimento muda com a hora do dia', () => {
    assert.ok(F.FALAS.saudacao.manha.includes(F.saudacao(8)));
    assert.ok(F.FALAS.saudacao.tarde.includes(F.saudacao(14)));
    assert.ok(F.FALAS.saudacao.noite.includes(F.saudacao(21)));
    assert.ok(F.FALAS.saudacao.noite.includes(F.saudacao(2)));
  });

  teste('abertura de cada exemplo (e de arquivo desconhecido)', () => {
    for (const arquivo of ['01-notas.bnl', '02-salvadorcard.bnl', '03-bavi.bnl', 'bavi.bjson']) {
      assert.ok(F.FALAS.abrir[arquivo].includes(F.abertura(arquivo)), arquivo);
    }
    assert.strictEqual(F.abertura('meu.bnl'), 'Abriu meu.bnl, meu rei. Bora ver o que ele faz.');
  });

  teste('criar, salvar e apagar programa citam o nome do arquivo', () => {
    for (const evento of ['criou', 'salvou', 'apagou']) {
      for (const fala of F.FALAS[evento]) {
        assert.ok(fala.includes('{arquivo}'), `${evento}: ${fala}`);
        assert.ok(F.preencher(fala, { arquivo: 'teste.bnl' }).includes('teste.bnl'), evento);
      }
    }
  });

  // ---- regras gerais ----
  teste('nenhuma fala passa do tamanho do balão', () => {
    for (const f of todasAsFalas()) assert.ok(f.length <= TAMANHO_MAXIMO, `${f.length} letras: ${f}`);
  });
  teste('marcadores conhecidos só ({nome}, {sugestao}, {arquivo}, {prop}, {n})', () => {
    for (const f of todasAsFalas()) {
      for (const [, m] of f.matchAll(/\{(\w+)\}/g)) assert.ok(['nome', 'sugestao', 'arquivo', 'prop', 'n'].includes(m), `{${m}} em: ${f}`);
    }
  });
  teste('nunca repete a mesma fala duas vezes seguidas', () => {
    let anterior = null;
    for (let i = 0; i < 200; i++) {
      const f = F.sortear(F.FALAS.ok);
      assert.notStrictEqual(f, anterior);
      anterior = f;
    }
  });
  teste('marcador sem valor some sem deixar rastro', () => {
    assert.strictEqual(F.preencher('Oi, {nome}!', {}), 'Oi, !');
    assert.strictEqual(F.preencher('Oi, {nome}!', { nome: 'Dinha' }), 'Oi, Dinha!');
  });
};
