#!/usr/bin/env node
// ============================================================================
// LINHA DE COMANDO DO BAIANOL#
// ============================================================================
// É o programa que a pessoa executa no terminal. Ele lê o arquivo, chama o
// transpilador (src/) e faz o que o comando pediu.
//
// Como usar:
//   node bin/baianol.js rodar      programa.bnl          -> transpila e já executa no Node
//   node bin/baianol.js transpilar programa.bnl [saida]  -> só gera o arquivo .js
//   node bin/baianol.js tokens     programa.bnl          -> mostra os tokens (pra depurar o léxico)
//   node bin/baianol.js arvore     programa.bnl          -> mostra a AST (pra depurar o parser)
//   node bin/baianol.js json       dados.bjson           -> converte BaiaNON em JSON normal
//   node bin/baianol.js interface                        -> abre a interface visual no navegador
//
// Os erros são separados em três tipos, cada um com sua mensagem:
//   1. erro no PROGRAMA (ErroBaiano): mostra a mensagem e o trecho do código
//      com uma setinha embaixo da coluna;
//   2. erro ao RODAR o programa (o JavaScript gerado quebrou): mostra o erro e
//      a linha do .bnl onde aconteceu (graças ao mapa de linhas do gerador);
//   3. erro de USO (arquivo que não existe, comando errado): mensagem curta.
// Em todos eles o processo termina com código 1. Se for um bug do próprio
// transpilador, mostra o erro completo e termina com código 2.

const fs = require('fs');
const path = require('path');
const Module = require('module');
const { transpilarComMapa, tokenizar, analisar } = require('../src');
const { baianonParaJSON } = require('../src/baianon');

const USO = `Baianol# — transpilador de baianês pra JavaScript

Uso:
  baianol rodar      <arquivo.bnl>
  baianol transpilar <arquivo.bnl> [saida.js]
  baianol tokens     <arquivo.bnl>
  baianol arvore     <arquivo.bnl>
  baianol json       <arquivo.bjson>
  baianol interface`;
const COMANDOS = ['rodar', 'transpilar', 'tokens', 'arvore', 'json', 'interface'];

// O que veio no terminal: [node, script, COMANDO, ARQUIVO, SAIDA]
// Os dois primeiros a gente ignora (por isso as duas vírgulas vazias).
const [, , comando, arquivo, saida] = process.argv;

// Erro de uso: mensagem curta, sem stack trace, e sai com código 1.
function falhar(msg) {
  console.error(`Oxe! ${msg}`);
  process.exit(1);
}

// Mostra a linha do código com uma setinha embaixo da coluna do erro:
//    12 | amostre(nmoe);
//       |         ^
function mostrarTrecho(fonte, linha, coluna) {
  const linhas = fonte.split(/\r?\n/);
  const texto = linhas[linha - 1];
  if (texto === undefined) return;
  const num = String(linha);
  console.error(`  ${num} | ${texto}`);
  if (coluna) {
    // Mantém os tabs da linha original, pra setinha ficar no lugar certo.
    const recuo = texto.slice(0, coluna - 1).replace(/[^\t]/g, ' ');
    console.error(`  ${' '.repeat(num.length)} | ${recuo}^`);
  }
}

// Sem comando, ou pedindo ajuda: mostra o manual.
if (!comando || ['ajuda', '--help', '-h'].includes(comando)) {
  console.log(USO);
  process.exit(comando ? 0 : 1);
}
if (!COMANDOS.includes(comando)) falhar(`Não conheço o comando '${comando}'.\n\n${USO}`);

// A interface visual é o único comando que não precisa de arquivo: ela sobe um
// servidor local e abre a página no navegador (veja interface/servidor.js).
// O "return" aqui encerra este script; quem continua rodando é o servidor.
if (comando === 'interface') {
  require('../interface/servidor').iniciar();
  return;
}

if (!arquivo) falhar(`O comando '${comando}' precisa de um arquivo. Ex.: baianol ${comando} ${comando === 'json' ? 'dados.bjson' : 'programa.bnl'}`);

// Descobre o caminho completo do arquivo e lê o conteúdo.
const caminho = path.resolve(arquivo);
const nomeArquivo = path.basename(caminho);
const extensao = path.extname(caminho).toLowerCase();
if (comando === 'json' && extensao === '.bnl') falhar(`'${nomeArquivo}' é um programa Baianol#. Pra rodar use: baianol rodar ${arquivo}`);
if (comando !== 'json' && extensao === '.bjson') falhar(`'${nomeArquivo}' é BaiaNON (JSON baiano). Pra converter use: baianol json ${arquivo}`);

let fonte;
try {
  fonte = fs.readFileSync(caminho, 'utf8');
} catch (e) {
  if (e.code === 'ENOENT') falhar(`Não achei o arquivo '${arquivo}' (procurei em ${caminho})`);
  if (e.code === 'EISDIR') falhar(`'${arquivo}' é uma pasta, não um arquivo`);
  if (e.code === 'EACCES' || e.code === 'EPERM') falhar(`Sem permissão pra ler '${arquivo}'`);
  falhar(`Não consegui ler '${arquivo}': ${e.message}`);
}

// A pasta do programa serve pra achar arquivos .bjson importados com "traga".
const opcoes = { pastaBase: path.dirname(caminho) };

// Acha, no stack trace de um erro, a linha do JavaScript gerado onde ele aconteceu.
function linhaDoJs(e) {
  const pilha = (e && e.stack) || '';
  const i = pilha.indexOf(caminho + ':');
  if (i < 0) return null;
  const m = /^:(\d+)/.exec(pilha.slice(i + caminho.length));
  return m ? Number(m[1]) : null;
}

// Executa o JavaScript gerado e, se ele quebrar, explica o erro em termos do .bnl.
function executar(js, mapa) {
  const relatar = (e) => {
    const linhaJs = linhaDoJs(e);
    const linhaBnl = linhaJs ? mapa[linhaJs - 1] : null;
    const descricao = e instanceof Error ? `${e.name}: ${e.message}` : `o programa lançou ${JSON.stringify(e)}`;
    const onde = linhaBnl ? ` na linha ${linhaBnl} de ${nomeArquivo}` : '';
    console.error(`Oxe! O programa quebrou rodando${onde}: ${descricao}`);
    if (linhaBnl) mostrarTrecho(fonte, linhaBnl);
    process.exit(1);
  };
  // Erros que acontecem depois (dentro de um setTimeout, numa Promise...).
  process.on('uncaughtException', relatar);
  process.on('unhandledRejection', relatar);

  // Cria um "módulo" do Node na memória e compila o JavaScript gerado nele.
  // Fazer assim (e não com eval) mantém o require() funcionando direitinho
  // a partir da pasta do programa.
  const m = new Module(caminho, null);
  m.filename = caminho;
  m.paths = Module._nodeModulePaths(path.dirname(caminho));
  try {
    m._compile(js, caminho);
  } catch (e) {
    relatar(e);
  }
}

try {
  switch (comando) {
    // Transpila e executa na hora, sem criar arquivo nenhum.
    case 'rodar': {
      const { js, mapa } = transpilarComMapa(fonte, opcoes);
      executar(js, mapa);
      break;
    }

    // Transpila e salva. Sem nome de saída, troca ".bnl" por ".js" no mesmo lugar.
    case 'transpilar': {
      const { js } = transpilarComMapa(fonte, opcoes);
      const destino = saida ? path.resolve(saida) : caminho.replace(/\.bnl$/i, '') + '.js';
      if (destino === caminho) falhar('O arquivo de saída é o próprio programa: isso apagaria o seu .bnl. Escolha outro nome');
      try {
        fs.writeFileSync(destino, js);
      } catch (e) {
        falhar(`Não consegui salvar '${destino}': ${e.code === 'ENOENT' ? 'a pasta não existe' : e.message}`);
      }
      console.log(`Tá rebocado! ${nomeArquivo} -> ${destino}`);
      break;
    }

    // Só a fase 1: lista os tokens, um por linha (linha:coluna  TIPO  valor).
    case 'tokens':
      for (const t of tokenizar(fonte)) console.log(`${String(t.linha).padStart(3)}:${String(t.coluna).padEnd(3)} ${t.tipo.padEnd(9)} ${t.valor}`);
      break;

    // Fases 1 e 2: imprime a árvore sintática em formato JSON.
    case 'arvore':
      console.log(JSON.stringify(analisar(tokenizar(fonte)), null, 2));
      break;

    // Converte um arquivo BaiaNON em JSON padrão e imprime.
    case 'json':
      console.log(baianonParaJSON(fonte));
      break;

    default:
      falhar(`Não conheço o comando '${comando}'`);
  }
} catch (e) {
  // Erro no programa do usuário: a mensagem baiana + o trecho com a setinha.
  if (e.name === 'ErroBaiano') {
    console.error(e.message);
    console.error(`  em ${arquivo}`);
    mostrarTrecho(fonte, e.linha, e.coluna);
    process.exit(1);
  }
  // Qualquer outra coisa é bug do transpilador: mostra tudo pra dar pra consertar.
  console.error('Oxe! Erro interno do transpilador (isso é bug do Baianol#, não do seu programa):');
  console.error(e);
  process.exit(2);
}
