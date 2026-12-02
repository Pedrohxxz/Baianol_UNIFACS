// ============================================================================
// TESTES DOS 3 PROGRAMAS DE EXEMPLO (os que vão no relatório)
// ============================================================================
// Confere a saída exata de cada um, a saída com dados vindos da tela
// interativa e se os .js de exemplos/ estão em dia com os .bnl (npm run build).

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { transpilar } = require('../src');
const { EXEMPLOS, rodarBaianol } = require('./ajuda');

const ler = (nome) => fs.readFileSync(path.join(EXEMPLOS, nome), 'utf8');

const ESPERADO = {
  '01-notas.bnl': [
    'Pedro: média 8.2 -> Aprovado, brocou sacana!',
    'Mainha: média 5.2 -> Pegou recu, se ligue',
    'Felipe: média 2.0 -> Reprovado, barreou aí viu',
  ],
  '02-salvadorcard.bnl': [
    'SalvadorCard de Pedro | saldo inicial R$ 12,00',
    '06:50 | metrô | Pirajá -> Campo da Pólvora | pagou R$ 5,60 | saldo R$ 6,40',
    '07:25 | ônibus | Campo da Pólvora -> Paralela | integração, de graça | saldo R$ 6,40',
    '12:10 | ônibus | Paralela -> Barra | pagou R$ 5,60 | saldo R$ 0,80',
    '13:00 | recarga | Posto da Barra | colocou R$ 10,00 | saldo R$ 10,80',
    '17:30 | ônibus | Barra -> Rio Vermelho | pagou R$ 5,60 | saldo R$ 5,20',
    '18:10 | ônibus | Rio Vermelho -> Pituba | integração, de graça | saldo R$ 5,20',
    '22:40 | ônibus | Pituba -> Pirajá | saldo não deu, foi na paleta | saldo R$ 5,20',
    'Resumo | 3 pagas | 2 integrações | gastou R$ 16,80 | sobrou R$ 5,20',
    'Oxe, véi! Recarrega esse cartão antes de amanhã.',
  ],
  '03-bavi.bnl': [
    'Time | Bahia | X | #1f5fbf | Esquadrão de Aço | bahia.svg',
    'Time | Vitória | O | #c8102e | Leão da Barra | vitoria.svg',
    'Ba-Vi | modo ia | nível dificil | humano Bahia | Fonte Nova',
    'Jogada | Bahia | 0 | jogador',
    'Jogada | Vitória | 4 | IA pegou o meio',
    'Jogada | Bahia | 8 | jogador',
    'Jogada | Vitória | 2 | IA pegou um canto',
    'Jogada | Bahia | 6 | jogador',
    'Jogada | Vitória | 7 | IA bloqueou',
    'Jogada | Bahia | 3 | jogador',
    'Tabuleiro | X.OXO.XOX',
    '   X | . | O',
    '  ---+---+---',
    '   X | O | .',
    '  ---+---+---',
    '   X | O | X',
    'Resultado | vitoria | Bahia | 0,3,6',
    'Bora, Bahêa! Deu Esquadrão!',
  ],
};

module.exports = (teste) => {
  for (const [arquivo, linhas] of Object.entries(ESPERADO)) {
    teste(`${arquivo} imprime a saída esperada`, () => {
      assert.strictEqual(rodarBaianol(ler(arquivo)).replace(/\r\n/g, '\n'), linhas.join('\n') + '\n');
    });
    teste(`${arquivo.replace('.bnl', '.js')} está em dia (npm run build)`, () => {
      const gerado = transpilar(ler(arquivo), { pastaBase: EXEMPLOS });
      const salvo = ler(arquivo.replace('.bnl', '.js')).replace(/\r\n/g, '\n');
      assert.strictEqual(salvo, gerado, 'O .js de exemplos/ está desatualizado: rode npm run build');
    });
  }

  // Com dados vindos da tela interativa (exemplos/entrada.js).
  teste('01-notas com alunos da tela', () => {
    const saida = rodarBaianol(ler('01-notas.bnl'), { entrada: [{ nome: 'Painho', notas: [10, 9, 9.5] }] });
    assert.strictEqual(saida.trim(), 'Painho: média 9.5 -> Aprovado, brocou sacana!');
  });
  teste('02-salvadorcard com o dia da tela', () => {
    const entrada = { dono: 'Ana', saldoInicial: 5, dia: [{ hora: '08:00', tipo: 'ônibus', trecho: 'Lapa -> Barra' }] };
    const saida = rodarBaianol(ler('02-salvadorcard.bnl'), { entrada });
    assert.ok(saida.includes('SalvadorCard de Ana | saldo inicial R$ 5,00'), saida);
    assert.ok(saida.includes('saldo não deu, foi na paleta'), saida);
  });
  teste('03-bavi no modo local: o Vitória fecha a diagonal', () => {
    const saida = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'local', jogadas: [0, 4, 1, 2, 8, 6] } });
    assert.ok(saida.includes('Resultado | vitoria | Vitória | 2,4,6'), saida);
    assert.ok(saida.includes('Rugiu o Leão da Barra!'), saida);
  });
  teste('03-bavi contra a IA: ela bloqueia e ganha quando o humano vacila', () => {
    const saida = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'ia', jogadas: [1, 2, 7] } });
    assert.ok(saida.includes('Jogada | Vitória | 0 | IA bloqueou'), saida);
    assert.ok(saida.includes('Jogada | Vitória | 8 | IA ganhou'), saida);
    assert.ok(saida.includes('Resultado | vitoria | Vitória | 0,4,8'), saida);
  });
  teste('03-bavi: escolhendo o Vitória, a IA (de Bahia) abre o jogo', () => {
    const saida = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'ia', nivel: 'dificil', time: 1, semente: 5, jogadas: [] } });
    assert.ok(saida.includes('humano Vitória'), saida);
    assert.ok(saida.includes('Jogada | Bahia | 4 | IA pegou o meio'), saida);
    assert.ok(saida.includes('Resultado | andamento | Vitória'), saida);
  });
  teste('03-bavi: a mesma semente repete os lances da IA (o programa roda de novo a cada clique)', () => {
    const entrada = { modo: 'ia', nivel: 'facil', time: 0, semente: 3, jogadas: [4, 0, 8] };
    const lances = (s) => s.split('\n').filter((l) => l.startsWith('Jogada')).join('\n');
    const a = rodarBaianol(ler('03-bavi.bnl'), { entrada });
    assert.strictEqual(lances(rodarBaianol(ler('03-bavi.bnl'), { entrada })), lances(a));
    assert.ok(a.includes('IA jogou solta'), a);
    // e uma semente diferente muda o jogo dela (pelo menos em alguma de várias tentativas)
    const outras = [11, 22, 33, 44].map((s) => lances(rodarBaianol(ler('03-bavi.bnl'), { entrada: { ...entrada, semente: s } })));
    assert.ok(outras.some((o) => o !== lances(a)), 'a semente não mudou nada');
  });
  teste('03-bavi: no fácil a IA nunca bloqueia; no difícil sempre bloqueia', () => {
    for (let s = 1; s <= 8; s++) {
      const facil = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'ia', nivel: 'facil', time: 0, semente: s, jogadas: [0, 1] } });
      assert.ok(!facil.includes('IA bloqueou') && !facil.includes('IA pegou'), facil);
      const dificil = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'ia', nivel: 'dificil', time: 0, semente: s, jogadas: [0, 1] } });
      assert.ok(dificil.includes('Jogada | Vitória | 2 | IA bloqueou'), dificil);
    }
  });
  teste('03-bavi: no médio a IA bloqueia às vezes, mas não sempre', () => {
    let bloqueou = 0;
    for (let s = 1; s <= 20; s++) {
      const saida = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'ia', nivel: 'medio', time: 0, semente: s, jogadas: [0, 1] } });
      if (saida.includes('IA bloqueou')) bloqueou++;
    }
    assert.ok(bloqueou > 0 && bloqueou < 20, `bloqueou ${bloqueou} de 20`);
  });
  teste('03-bavi: semente inválida não quebra o jogo', () => {
    const saida = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'ia', nivel: 'medio', time: 0, semente: 'abc', jogadas: [4] } });
    assert.ok(saida.includes('Jogada | Bahia | 4 | jogador'), saida);
  });
  teste('03-bavi: empate e casa ocupada', () => {
    const empate = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'local', jogadas: [0, 1, 2, 4, 3, 5, 7, 6, 8] } });
    assert.ok(empate.includes('Resultado | empate'), empate);
    const ocupada = rodarBaianol(ler('03-bavi.bnl'), { entrada: { modo: 'local', jogadas: [4, 4] } });
    assert.ok(ocupada.includes('Oxe! A casa 4 não existe ou já tá ocupada.'), ocupada);
    assert.ok(ocupada.includes('Resultado | andamento | Vitória'), ocupada);
  });
  teste('entrada inválida cai nos dados de exemplo, com aviso', () => {
    const { compilarPorFase, rodarJs } = require('./ajuda');
    const { js } = compilarPorFase(ler('01-notas.bnl'));
    const env = { ...process.env, BAIANOL_ENTRADA: '{quebrado' };
    const r = require('child_process').spawnSync(process.execPath, ['-'], { input: js, cwd: EXEMPLOS, env, encoding: 'utf8' });
    assert.ok(r.stdout.includes('Pedro: média 8.2'), r.stdout);
    assert.ok(r.stderr.includes('não é um JSON válido'), r.stderr);
    assert.ok(rodarJs);
  });
};
