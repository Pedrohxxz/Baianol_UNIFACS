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

const fs = require('fs');
const path = require('path');
const Module = require('module');
const { transpilar, tokenizar, analisar } = require('../src');
const { baianonParaJSON } = require('../src/baianon');

// O que veio no terminal: [node, script, COMANDO, ARQUIVO, SAIDA]
// Os dois primeiros a gente ignora (por isso as duas vírgulas vazias).
const [, , comando, arquivo, saida] = process.argv;

// A interface visual é o único comando que não precisa de arquivo: ela sobe um
// servidor local e abre a página no navegador (veja interface/servidor.js).
// O "return" aqui encerra este script; quem continua rodando é o servidor.
if (comando === 'interface') {
  require('../interface/servidor').iniciar();
  return;
}

// Faltou comando ou arquivo? Mostra o manual rapidinho e sai com erro.
if (!comando || !arquivo) {
  console.log(`Baianol# — transpilador de baianês pra JavaScript

Uso:
  baianol rodar      <arquivo.bnl>
  baianol transpilar <arquivo.bnl> [saida.js]
  baianol tokens     <arquivo.bnl>
  baianol arvore     <arquivo.bnl>
  baianol json       <arquivo.bjson>
  baianol interface`);
  process.exit(1);
}

try {
  // Descobre o caminho completo do arquivo e lê o conteúdo.
  const caminho = path.resolve(arquivo);
  const fonte = fs.readFileSync(caminho, 'utf8');
  // A pasta do programa serve pra achar arquivos .bjson importados com "traga".
  const opcoes = { pastaBase: path.dirname(caminho) };

  switch (comando) {
    // Transpila e executa na hora, sem criar arquivo nenhum.
    case 'rodar': {
      const js = transpilar(fonte, opcoes);
      // Cria um "módulo" do Node na memória e compila o JavaScript gerado nele.
      // Fazer assim (e não com eval) mantém o require() funcionando direitinho
      // a partir da pasta do programa.
      const m = new Module(caminho, null);
      m.filename = caminho;
      m.paths = Module._nodeModulePaths(path.dirname(caminho));
      m._compile(js, caminho);
      break;
    }

    // Transpila e salva. Sem nome de saída, troca ".bnl" por ".js" no mesmo lugar.
    case 'transpilar': {
      const js = transpilar(fonte, opcoes);
      const destino = saida || caminho.replace(/\.bnl$/, '') + '.js';
      fs.writeFileSync(destino, js);
      console.log(`Tá rebocado! ${path.basename(caminho)} -> ${destino}`);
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
      console.error(`Oxe! Não conheço o comando '${comando}'`);
      process.exit(1);
  }
} catch (e) {
  // Erros de sintaxe do nosso transpilador saem limpinhos, só com a mensagem.
  // Qualquer outro erro (bug de verdade) é relançado pra aparecer completo.
  if (e.name === 'ErroBaiano') { console.error(e.message); process.exit(1); }
  throw e;
}
