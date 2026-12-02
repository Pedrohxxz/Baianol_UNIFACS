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
  '03-acaraje.bnl': [
    'Barraca: Acarajé da Dinha - Rio Vermelho',
    'Cardápio | Acarajé | R$ 12 | apimentado',
    'Cardápio | Abará | R$ 10 | apimentado',
    'Cardápio | Cocada | R$ 5 | sem pimenta',
    'Cardápio | Guaraná | R$ 6 | sem pimenta',
    'Oxe! Não tem Moqueca no cardápio.',
    'Pedido de Pedro:',
    '  2x Acarajé = R$ 24',
    '  1x Guaraná = R$ 6',
    'Total: R$ 30',
    'Sem telefone, tem que ir na paleta mesmo.',
    '[{"nome":"Acarajé","qtd":2,"subtotal":24},{"nome":"Guaraná","qtd":1,"subtotal":6}]',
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
  teste('03-acaraje com pedido da tela (nome em minúsculas)', () => {
    const entrada = { cliente: 'Ana', itens: [{ nome: 'cocada', qtd: 3 }] };
    const saida = rodarBaianol(ler('03-acaraje.bnl'), { entrada });
    assert.ok(saida.includes('3x Cocada = R$ 15'), saida);
    assert.ok(saida.includes('Total: R$ 15'), saida);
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
