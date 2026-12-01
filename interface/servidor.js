// ============================================================================
// INTERFACE VISUAL DO BAIANOL# (servidor)
// ============================================================================
// Um servidorzinho HTTP feito só com o módulo "http" do Node (sem Express, sem
// dependência nenhuma). Ele faz duas coisas:
//   1. entrega a página interface/index.html pro navegador;
//   2. responde a uma pequena API que a página usa pra transpilar e rodar código.
//
// Por que o código roda aqui no servidor e não no navegador? Porque a ementa
// pede que o programa Baianol# execute no Node.js. A página só mostra os
// resultados; quem transpila e executa é o Node, igualzinho à linha de comando.
//
// Rotas:
//   GET  /               -> a página
//   GET  /telas/<nome>.js -> a "tela" visual de um exemplo (pasta interface/telas/)
//   GET  /api/exemplos   -> os arquivos .bnl e .bjson da pasta exemplos/
//   GET  /api/lexemas    -> a tabela de palavras reservadas (src/lexemas.js)
//   POST /api/rodar      -> { fonte, entrada? } => tokens, árvore, JavaScript e saída da execução
//                           ("entrada" são os dados da tela interativa; veja exemplos/entrada.js)
//   POST /api/baianon    -> { fonte } => tokens e o JSON convertido

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { tokenizar, analisar, gerar } = require('../src');
const { baianonParaJSON } = require('../src/baianon');
const { PALAVRAS_RESERVADAS } = require('../src/lexemas');

const PORTA = Number(process.env.PORTA) || 3030;
const PASTA_EXEMPLOS = path.join(__dirname, '..', 'exemplos');
const PAGINA = path.join(__dirname, 'index.html');
const PASTA_TELAS = path.join(__dirname, 'telas');
const TEMPO_LIMITE_MS = 5000;      // programa com laço infinito é parado depois disso
const SAIDA_MAXIMA = 200 * 1024;   // e programa que imprime sem parar também

// Transforma qualquer erro num objeto simples, pra mandar pro navegador.
// O ErroBaiano já traz linha e coluna; outros erros (ex.: .bjson que não existe) não.
function descreverErro(fase, e) {
  return { fase, mensagem: e.message, linha: e.linha ?? null, coluna: e.coluna ?? null };
}

// Roda as três fases separadas (e não com transpilar()) pra poder mostrar o
// resultado parcial: se o parser falhar, a página ainda mostra os tokens.
function compilar(fonte) {
  const r = { tokens: null, arvore: null, js: null, erro: null };
  try { r.tokens = tokenizar(fonte); } catch (e) { r.erro = descreverErro('lexico', e); return r; }
  try { r.arvore = analisar(r.tokens); } catch (e) { r.erro = descreverErro('sintatico', e); return r; }
  try { r.js = gerar(r.arvore, { pastaBase: PASTA_EXEMPLOS }); } catch (e) { r.erro = descreverErro('gerador', e); }
  return r;
}

// Tira do erro de execução as linhas internas do Node, que só confundem.
function limparErros(texto) {
  return texto.split('\n').filter((l) => !/^\s+at .*(node:|\[stdin\]-wrapper)/.test(l) && !/^Node\.js v/.test(l)).join('\n').trim();
}

// Executa o JavaScript gerado num processo Node separado. Assim, se o programa
// travar (laço infinito) ou quebrar, quem cai é o processo filho, não o servidor.
function executar(js, entrada) {
  return new Promise((resolve) => {
    const inicio = Date.now();
    // Os dados da tela vão em JSON numa variável de ambiente, que o
    // exemplos/entrada.js lê. Sem dados, o programa usa os de exemplo dele.
    const env = { ...process.env };
    delete env.BAIANOL_ENTRADA;
    if (entrada !== undefined && entrada !== null) env.BAIANOL_ENTRADA = JSON.stringify(entrada);
    // "node -" lê o programa da entrada padrão. Rodar com a pasta exemplos/ como
    // diretório atual faz um require("./algo") funcionar igual na linha de comando.
    const filho = spawn(process.execPath, ['-'], { cwd: PASTA_EXEMPLOS, env });
    let saida = '', erros = '', motivo = null;
    const parar = (m) => { if (!motivo) { motivo = m; filho.kill(); } };
    const relogio = setTimeout(() => parar('tempo'), TEMPO_LIMITE_MS);

    filho.stdout.setEncoding('utf8');
    filho.stderr.setEncoding('utf8');
    filho.stdout.on('data', (d) => { saida += d; if (saida.length > SAIDA_MAXIMA) parar('saida'); });
    filho.stderr.on('data', (d) => { erros += d; if (erros.length > SAIDA_MAXIMA) parar('saida'); });
    filho.stdin.on('error', () => {});  // o filho pode morrer antes de ler tudo; tudo bem
    filho.on('error', (e) => { erros += e.message; });
    filho.on('close', (codigo) => {
      clearTimeout(relogio);
      resolve({
        saida: saida.slice(0, SAIDA_MAXIMA),
        erros: limparErros(erros.slice(0, SAIDA_MAXIMA)),
        codigo,
        parado: motivo,        // null, 'tempo' ou 'saida'
        ms: Date.now() - inicio,
      });
    });
    filho.stdin.end(js);
  });
}

function listarExemplos() {
  return fs.readdirSync(PASTA_EXEMPLOS)
    .filter((nome) => /\.(bnl|bjson)$/.test(nome))
    .sort()
    .map((nome) => ({
      nome,
      conteudo: fs.readFileSync(path.join(PASTA_EXEMPLOS, nome), 'utf8'),
      // Um exemplo "01-notas.bnl" tem tela se existir interface/telas/01-notas.js
      tela: fs.existsSync(path.join(PASTA_TELAS, nome.replace(/\.\w+$/, '') + '.js')),
    }));
}

function responder(res, status, corpo, tipo = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store' });
  res.end(tipo.startsWith('application/json') ? JSON.stringify(corpo) : corpo);
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let dados = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { dados += c; if (dados.length > 1e6) { reject(new Error('Oxe! Programa grande demais.')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(dados || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

// Proteções, porque esta API executa código na máquina:
//  - o Host tem que ser localhost, senão um site malicioso poderia usar um
//    domínio apontando pra 127.0.0.1 ("DNS rebinding") e chamar a API;
//  - o POST tem que ser JSON, o que obriga o navegador a pedir permissão (CORS)
//    antes de deixar outro site mandar a requisição. Como a gente nunca dá essa
//    permissão, só a nossa própria página consegue chamar /api/rodar.
function requisicaoConfiavel(req) {
  const host = (req.headers.host || '').replace(/:\d+$/, '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return false;
  if (req.method === 'POST' && !(req.headers['content-type'] || '').startsWith('application/json')) return false;
  return true;
}

async function tratar(req, res) {
  if (!requisicaoConfiavel(req)) return responder(res, 403, { erro: 'Oxe! Requisição recusada.' });
  const caminho = new URL(req.url, 'http://localhost').pathname;
  const rota = `${req.method} ${caminho}`;

  // As telas: só aceita nomes simples (letras, números e hífen), pra ninguém
  // conseguir pedir "../../algum-arquivo" e ler coisa de fora da pasta.
  const tela = req.method === 'GET' && caminho.match(/^\/telas\/([\w-]+)\.js$/);
  if (tela) {
    const arquivo = path.join(PASTA_TELAS, tela[1] + '.js');
    if (!fs.existsSync(arquivo)) return responder(res, 404, { erro: 'Oxe! Essa tela não existe.' });
    return responder(res, 200, fs.readFileSync(arquivo, 'utf8'), 'text/javascript; charset=utf-8');
  }

  switch (rota) {
    case 'GET /':
      return responder(res, 200, fs.readFileSync(PAGINA, 'utf8'), 'text/html; charset=utf-8');

    case 'GET /api/exemplos':
      return responder(res, 200, listarExemplos());

    case 'GET /api/lexemas':
      return responder(res, 200, PALAVRAS_RESERVADAS);

    case 'POST /api/rodar': {
      const { fonte = '', entrada } = await lerCorpo(req);
      const r = compilar(String(fonte));
      r.execucao = r.js === null ? null : await executar(r.js, entrada);
      return responder(res, 200, r);
    }

    case 'POST /api/baianon': {
      const { fonte = '' } = await lerCorpo(req);
      const r = { tokens: null, json: null, erro: null };
      try {
        r.tokens = tokenizar(String(fonte));
        r.json = baianonParaJSON(String(fonte));
      } catch (e) {
        r.erro = descreverErro(r.tokens ? 'baianon' : 'lexico', e);
      }
      return responder(res, 200, r);
    }

    default:
      return responder(res, 404, { erro: 'Oxe! Essa rota não existe.' });
  }
}

// Abre o navegador padrão no endereço da interface (Windows, Mac ou Linux).
function abrirNavegador(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]]
    : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* sem navegador, sem problema */ }
}

function iniciar() {
  const servidor = http.createServer((req, res) => {
    tratar(req, res).catch((e) => responder(res, 500, { erro: e.message }));
  });

  servidor.on('error', (e) => {
    if (e.code === 'EADDRINUSE') console.error(`Oxe! A porta ${PORTA} já está ocupada. Feche o outro programa ou escolha outra porta na variável de ambiente PORTA.`);
    else console.error(e);
    process.exit(1);
  });

  // Só escuta em 127.0.0.1: como a página executa código, ela não deve ficar
  // acessível pra outras máquinas da rede.
  servidor.listen(PORTA, '127.0.0.1', () => {
    const url = `http://localhost:${PORTA}`;
    console.log(`Tá rebocado! Interface do Baianol# em ${url}  (Ctrl+C pra parar)`);
    if (!process.argv.includes('--sem-navegador')) abrirNavegador(url);
  });
}

module.exports = { iniciar };

// Também dá pra rodar direto: node interface/servidor.js
if (require.main === module) iniciar();
