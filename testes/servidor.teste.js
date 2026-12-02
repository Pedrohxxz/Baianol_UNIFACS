// ============================================================================
// TESTES DO SERVIDOR DA INTERFACE VISUAL (interface/servidor.js)
// ============================================================================
// Sobe o servidor numa porta livre e confere as respostas da API, inclusive
// os pedidos malformados e as proteções.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

// Tempo limite curto pros testes de laço infinito não demorarem 5 segundos.
process.env.BAIANOL_TEMPO_LIMITE = '1000';
// Os programas criados nos testes vão pra uma pasta temporária, não pra meus-programas/.
const PASTA_PROGRAMAS = fs.mkdtempSync(path.join(os.tmpdir(), 'baianol-programas-'));
process.env.BAIANOL_PROGRAMAS = PASTA_PROGRAMAS;
const { iniciar } = require('../interface/servidor');

let servidor = null;
async function porta() {
  if (!servidor) servidor = await iniciar({ porta: 0, abrir: false, silencioso: true });
  return servidor.address().port;
}

// Faz um pedido HTTP e devolve { status, corpo } (corpo já em JSON, se der).
async function pedir(metodo, caminho, corpo, cabecalhos = {}) {
  const p = await porta();
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: p, path: caminho, method: metodo,
      headers: { 'Content-Type': 'application/json', ...cabecalhos },
    }, (res) => {
      let dados = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { dados += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(dados); } catch (e) { /* não era JSON */ }
        resolve({ status: res.statusCode, corpo: json, texto: dados });
      });
    });
    req.on('error', reject);
    if (corpo !== undefined) req.write(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    req.end();
  });
}

module.exports = (teste) => {
  teste('entrega a página e a lista de exemplos', async () => {
    const pagina = await pedir('GET', '/');
    assert.strictEqual(pagina.status, 200);
    assert.ok(pagina.texto.includes('<title>Baianol#'));
    const mascote = await pedir('GET', '/mascote.js');
    assert.strictEqual(mascote.status, 200);
    assert.ok(mascote.texto.includes('window.Mascote'));
    const falas = await pedir('GET', '/falas-mascote.js');
    assert.strictEqual(falas.status, 200);
    assert.ok(falas.texto.includes('FalasMascote'));
    const ex = await pedir('GET', '/api/exemplos');
    assert.deepStrictEqual(ex.corpo.map((a) => a.nome), ['01-notas.bnl', '02-salvadorcard.bnl', '03-bavi.bnl', 'bavi.bjson']);
    assert.ok(ex.corpo[0].tela);
  });

  teste('entrega os escudos do Ba-Vi (e só imagens da pasta deles)', async () => {
    const bahia = await pedir('GET', '/escudos/bahia.svg');
    assert.strictEqual(bahia.status, 200);
    assert.ok(bahia.texto.startsWith('<svg'));
    assert.strictEqual((await pedir('GET', '/escudos/vitoria.svg')).status, 200);
    assert.strictEqual((await pedir('GET', '/escudos/nao-existe.svg')).status, 404);
    assert.strictEqual((await pedir('GET', '/escudos/../servidor.js')).status, 404);
    assert.strictEqual((await pedir('GET', '/escudos/bahia.js')).status, 404);
  });

  teste('rodar um programa certo', async () => {
    const r = await pedir('POST', '/api/rodar', { fonte: 'amostre(1 + 1);' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.corpo.erro, null);
    assert.strictEqual(r.corpo.execucao.saida, '2\n');
    assert.strictEqual(r.corpo.execucao.erro, null);
  });

  teste('erro de compilação vem com a fase e a posição', async () => {
    const r = await pedir('POST', '/api/rodar', { fonte: 'amostre(nmoe);' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.corpo.erro.fase, 'semantico');
    assert.strictEqual(r.corpo.erro.linha, 1);
    assert.strictEqual(r.corpo.erro.coluna, 9);
    assert.ok(r.corpo.tokens && r.corpo.arvore, 'devia mandar os tokens e a árvore mesmo com o erro');
    assert.strictEqual(r.corpo.execucao, null);
  });

  teste('erro de execução vem com a linha do .bnl', async () => {
    const r = await pedir('POST', '/api/rodar', { fonte: 'mísera x = vazio;\namostre("a");\namostre(x.y);' });
    assert.strictEqual(r.corpo.execucao.saida, 'a\n');
    assert.strictEqual(r.corpo.execucao.erro.linha, 3);
    assert.ok(r.corpo.execucao.erro.mensagem.startsWith('TypeError'), r.corpo.execucao.erro.mensagem);
  });

  teste('laço infinito é parado', async () => {
    const r = await pedir('POST', '/api/rodar', { fonte: 'arroche (rebocado) {}' });
    assert.strictEqual(r.corpo.execucao.parado, 'tempo');
    assert.ok(r.corpo.execucao.erro.mensagem.includes('laço infinito'));
  });

  teste('programa que imprime sem parar é parado', async () => {
    const r = await pedir('POST', '/api/rodar', { fonte: 'arroche (rebocado) amostre("baianol baianol baianol");' });
    assert.strictEqual(r.corpo.execucao.parado, 'saida');
  });

  teste('dados da tela chegam no programa', async () => {
    const fonte = 'traga entrada de "./entrada.js";\namostre(entrada("padrão"));';
    assert.strictEqual((await pedir('POST', '/api/rodar', { fonte })).corpo.execucao.saida, 'padrão\n');
    assert.strictEqual((await pedir('POST', '/api/rodar', { fonte, entrada: 'da tela' })).corpo.execucao.saida, 'da tela\n');
  });

  teste('BaiaNON certo e com erro', async () => {
    const ok = await pedir('POST', '/api/baianon', { fonte: '{ a: rebocado }' });
    assert.strictEqual(JSON.parse(ok.corpo.json).a, true);
    const ruim = await pedir('POST', '/api/baianon', { fonte: '{ a: 1, a: 2 }' });
    assert.strictEqual(ruim.corpo.erro.fase, 'baianon');
    assert.ok(ruim.corpo.erro.mensagem.includes('repetida'));
  });

  teste('pedidos malformados: 400, 404, 405 e 413 com mensagem', async () => {
    const casos = [
      [await pedir('POST', '/api/rodar', '{quebrado'), 400, 'JSON válido'],
      [await pedir('POST', '/api/rodar', {}), 400, "campo 'fonte'"],
      [await pedir('POST', '/api/rodar', { fonte: 123 }), 400, "campo 'fonte'"],
      [await pedir('POST', '/api/rodar', [1]), 400, 'objeto JSON'],
      [await pedir('GET', '/nada'), 404, 'não existe'],
      [await pedir('GET', '/telas/../servidor.js'), 404, 'não existe'],
      [await pedir('GET', '/api/rodar'), 405, 'só aceita POST'],
      [await pedir('POST', '/api/rodar', { fonte: 'x'.repeat(1100000) }), 413, 'grande demais'],
      [await pedir('POST', '/api/rodar', { fonte: 'amostre(1);', entrada: 'x'.repeat(30000) }), 413, 'limite'],
    ];
    for (const [r, status, trecho] of casos) {
      assert.strictEqual(r.status, status, r.texto);
      assert.ok(r.corpo.erro.startsWith('Oxe!') && r.corpo.erro.includes(trecho), r.texto);
    }
  });

  teste('proteções: Host estranho e POST que não é JSON são recusados', async () => {
    assert.strictEqual((await pedir('GET', '/api/exemplos', undefined, { Host: 'malvado.com' })).status, 403);
    assert.strictEqual((await pedir('POST', '/api/rodar', '{"fonte":"amostre(1);"}', { 'Content-Type': 'text/plain' })).status, 403);
  });

  teste('cria, lista, salva e apaga programa da pessoa', async () => {
    assert.deepStrictEqual((await pedir('GET', '/api/programas')).corpo, []);
    const criado = await pedir('POST', '/api/programas/salvar', { nome: 'olá-mundo.bnl', fonte: 'amostre(1);', novo: true });
    assert.strictEqual(criado.status, 200, criado.texto);
    assert.strictEqual(fs.readFileSync(path.join(PASTA_PROGRAMAS, 'olá-mundo.bnl'), 'utf8'), 'amostre(1);');
    // Criar de novo com o mesmo nome é recusado; salvar por cima (sem "novo") pode.
    assert.strictEqual((await pedir('POST', '/api/programas/salvar', { nome: 'olá-mundo.bnl', fonte: '', novo: true })).status, 409);
    assert.strictEqual((await pedir('POST', '/api/programas/salvar', { nome: 'olá-mundo.bnl', fonte: 'amostre(2);' })).status, 200);
    const lista = (await pedir('GET', '/api/programas')).corpo;
    assert.deepStrictEqual(lista, [{ nome: 'olá-mundo.bnl', conteudo: 'amostre(2);' }]);
    assert.strictEqual((await pedir('POST', '/api/programas/apagar', { nome: 'olá-mundo.bnl' })).status, 200);
    assert.deepStrictEqual((await pedir('GET', '/api/programas')).corpo, []);
    assert.strictEqual((await pedir('POST', '/api/programas/apagar', { nome: 'olá-mundo.bnl' })).status, 404);
  });

  teste('nome de programa perigoso ou fora do padrão é recusado', async () => {
    for (const nome of ['../fuga.bnl', '..\\fuga.bnl', 'sub/pasta.bnl', 'com espaço.bnl', 'sem-extensao', 'x.js', '.bnl', 'a'.repeat(41) + '.bnl', 42]) {
      const r = await pedir('POST', '/api/programas/salvar', { nome, fonte: 'amostre(1);', novo: true });
      assert.strictEqual(r.status, 400, `${nome}: ${r.texto}`);
      assert.ok(r.corpo.erro.startsWith('Oxe!'));
    }
    assert.deepStrictEqual(fs.readdirSync(PASTA_PROGRAMAS), []);
    assert.ok(!fs.existsSync(path.join(PASTA_PROGRAMAS, '..', 'fuga.bnl')));
  });

  teste('desliga o servidor', async () => {
    if (servidor) await new Promise((ok) => servidor.close(ok));
    fs.rmSync(PASTA_PROGRAMAS, { recursive: true, force: true });
  });
};
