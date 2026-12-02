// Funções de apoio usadas pelos arquivos de teste.

const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { tokenizar, analisar, verificar, gerarComMapa } = require('../src');

const RAIZ = path.join(__dirname, '..');
const EXEMPLOS = path.join(RAIZ, 'exemplos');

// Passa o código pelas fases, uma por uma, e diz em qual delas ele parou.
// Devolve { fase, erro } ou, se deu tudo certo, { fase: null, js, mapa }.
function compilarPorFase(fonte, opcoes = { pastaBase: EXEMPLOS }) {
  let tokens, ast;
  try { tokens = tokenizar(fonte); } catch (erro) { return { fase: 'lexico', erro }; }
  try { ast = analisar(tokens); } catch (erro) { return { fase: 'sintatico', erro }; }
  try { verificar(ast); } catch (erro) { return { fase: 'semantico', erro }; }
  try { return { fase: null, ...gerarComMapa(ast, opcoes) }; } catch (erro) { return { fase: 'gerador', erro }; }
}

// Confere que o código dá ErroBaiano na fase certa, com a mensagem e a posição certas.
function esperarErro(fonte, { fase, contem, linha, coluna }) {
  const r = compilarPorFase(fonte);
  assert.ok(r.erro, `Devia dar erro na fase ${fase}, mas compilou:\n${r.js}`);
  assert.strictEqual(r.erro.name, 'ErroBaiano', `Devia ser ErroBaiano, mas foi ${r.erro.name}: ${r.erro.message}`);
  assert.strictEqual(r.fase, fase, `Fase errada: ${r.erro.message}`);
  assert.ok(r.erro.message.startsWith('Oxe! '), `Mensagem sem "Oxe!": ${r.erro.message}`);
  if (contem) assert.ok(r.erro.message.includes(contem), `A mensagem não tem "${contem}":\n  ${r.erro.message}`);
  if (linha !== undefined) assert.strictEqual(r.erro.linha, linha, `Linha errada: ${r.erro.message}`);
  if (coluna !== undefined) assert.strictEqual(r.erro.coluna, coluna, `Coluna errada: ${r.erro.message}`);
  return r.erro;
}

// Roda um JavaScript no Node (processo separado) e devolve { saida, erros, codigo }.
function rodarJs(js, { entrada, cwd = EXEMPLOS } = {}) {
  const env = { ...process.env };
  delete env.BAIANOL_ENTRADA;
  if (entrada !== undefined) env.BAIANOL_ENTRADA = JSON.stringify(entrada);
  const r = spawnSync(process.execPath, ['-'], { input: js, cwd, env, encoding: 'utf8' });
  return { saida: r.stdout, erros: r.stderr, codigo: r.status };
}

// Compila (tem que dar certo) e roda. Devolve a saída do programa.
function rodarBaianol(fonte, opcoes = {}) {
  const r = compilarPorFase(fonte);
  assert.ok(!r.erro, `Devia compilar, mas deu erro na fase ${r.fase}: ${r.erro && r.erro.message}`);
  const exec = rodarJs(r.js, opcoes);
  assert.strictEqual(exec.codigo, 0, `O programa quebrou rodando:\n${exec.erros}\nJS gerado:\n${r.js}`);
  return exec.saida;
}

// Roda a linha de comando do Baianol# e devolve { saida, erros, codigo }.
function rodarCli(args, opcoes = {}) {
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'bin', 'baianol.js'), ...args], { cwd: RAIZ, encoding: 'utf8', ...opcoes });
  return { saida: r.stdout, erros: r.stderr, codigo: r.status };
}

module.exports = { RAIZ, EXEMPLOS, compilarPorFase, esperarErro, rodarJs, rodarBaianol, rodarCli };
