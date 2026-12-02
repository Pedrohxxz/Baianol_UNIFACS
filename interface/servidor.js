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
//   GET  /                -> a página
//   GET  /mascote.js      -> a mascote da página (a baiana que comenta os resultados)
//   GET  /falas-mascote.js -> o que ela fala
//   GET  /telas/<nome>.js -> a tela interativa de um exemplo (pasta interface/telas/)
//   GET  /escudos/<nome>  -> os escudos do Ba-Vi (.svg, .png ou .webp da pasta interface/escudos/)
//   GET  /api/exemplos    -> os arquivos .bnl e .bjson da pasta exemplos/
//   GET  /api/programas   -> os programas que a pessoa criou (pasta meus-programas/)
//   POST /api/programas/salvar -> { nome, fonte, novo? } => grava o .bnl na pasta
//   POST /api/programas/apagar -> { nome } => apaga o .bnl da pasta
//   GET  /api/lexemas     -> a tabela de palavras reservadas (src/lexemas.js)
//   POST /api/rodar       -> { fonte, entrada? } => tokens, árvore, JavaScript e saída da execução
//                            ("entrada" são os dados da tela interativa; veja exemplos/entrada.js)
//   POST /api/baianon     -> { fonte } => tokens e o JSON convertido
//
// Erros da API: sempre JSON { erro: "Oxe! ..." }, com o código HTTP certo
// (400 pedido mal feito, 403 recusado, 404 rota não existe, 405 método errado,
// 409 nome repetido, 413 grande demais, 500 bug do servidor). Erro no PROGRAMA do usuário não é
// erro HTTP: volta 200 com o campo "erro" (compilação) ou "execucao.erro".

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { tokenizar, analisar, verificar, gerarComMapa } = require('../src');
const { baianonParaJSON } = require('../src/baianon');
const { PALAVRAS_RESERVADAS } = require('../src/lexemas');

const PASTA_EXEMPLOS = path.join(__dirname, '..', 'exemplos');
const PAGINA = path.join(__dirname, 'index.html');
const PASTA_TELAS = path.join(__dirname, 'telas');
const PASTA_ESCUDOS = path.join(__dirname, 'escudos');
// Onde ficam os programas criados pela interface ("+ Novo programa").
// Os testes trocam por uma pasta temporária com a variável BAIANOL_PROGRAMAS.
const PASTA_PROGRAMAS = process.env.BAIANOL_PROGRAMAS || path.join(__dirname, '..', 'meus-programas');
const TEMPO_LIMITE_MS = Number(process.env.BAIANOL_TEMPO_LIMITE) || 5000;  // laço infinito é parado depois disso
const SAIDA_MAXIMA = 200 * 1024;   // programa que imprime sem parar também
const CORPO_MAXIMO = 1024 * 1024;  // tamanho máximo de um pedido (1 MB)
const ENTRADA_MAXIMA = 20 * 1024;  // dados da tela (vão numa variável de ambiente, que tem limite)

// Erro com código HTTP: é o que a API devolve quando o PEDIDO está errado.
class ErroHttp extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

// Transforma o erro de uma fase num objeto simples, pra mandar pro navegador.
// O ErroBaiano traz linha e coluna. Um erro de outro tipo aqui é bug do
// transpilador, e a mensagem deixa isso claro.
function descreverErro(fase, e) {
  if (e.name === 'ErroBaiano') return { fase, mensagem: e.message, linha: e.linha, coluna: e.coluna };
  console.error(`Erro interno na fase ${fase}:`, e);
  return { fase, mensagem: `Oxe! Erro interno do transpilador (bug do Baianol#, não do seu programa): ${e.message}`, linha: null, coluna: null };
}

// Roda as quatro fases separadas (e não com transpilar()) pra poder mostrar o
// resultado parcial: se o parser falhar, a página ainda mostra os tokens.
function compilar(fonte) {
  const r = { tokens: null, arvore: null, js: null, mapa: null, erro: null };
  try { r.tokens = tokenizar(fonte); } catch (e) { r.erro = descreverErro('lexico', e); return r; }
  try { r.arvore = analisar(r.tokens); } catch (e) { r.erro = descreverErro('sintatico', e); return r; }
  try { verificar(r.arvore); } catch (e) { r.erro = descreverErro('semantico', e); return r; }
  try {
    const g = gerarComMapa(r.arvore, { pastaBase: PASTA_EXEMPLOS });
    r.js = g.js;
    r.mapa = g.mapa;
  } catch (e) { r.erro = descreverErro('gerador', e); }
  return r;
}

// Tira do erro de execução as linhas internas do Node, que só confundem.
function limparErros(texto) {
  return texto.split('\n').filter((l) => !/^\s+at .*(node:|\[stdin\]-wrapper)/.test(l) && !/^Node\.js v/.test(l)).join('\n').trim();
}

// Do texto de erro do Node, tira a mensagem principal e a linha do .bnl.
// O Node começa o relatório de erro com "[stdin]:LINHA" (a linha do JS gerado);
// o mapa do gerador traduz pra linha do programa Baianol#.
function erroDeExecucao(stderr, mapa) {
  const linhas = stderr.split('\n').map((l) => l.trim());
  const m = /\[stdin\]:(\d+)/.exec(stderr);
  const linhaJs = m ? Number(m[1]) : null;
  const linha = linhaJs && mapa && mapa[linhaJs - 1] ? mapa[linhaJs - 1] : null;
  const mensagem = linhas.find((l) => /^[A-Za-z]*Error\b/.test(l)) || linhas.find((l) => l && !l.startsWith('[stdin]')) || 'o programa terminou com erro';
  return { mensagem, linha };
}

// Executa o JavaScript gerado num processo Node separado. Assim, se o programa
// travar (laço infinito) ou quebrar, quem cai é o processo filho, não o servidor.
const filhosRodando = new Set();
function executar(js, entrada, mapa) {
  return new Promise((resolve) => {
    const inicio = Date.now();
    let saida = '', erros = '', motivo = null, terminou = false;

    // Junta tudo numa resposta só, uma vez (mesmo que "error" e "close" cheguem os dois).
    const terminar = (codigo) => {
      if (terminou) return;
      terminou = true;
      clearTimeout(relogio);
      filhosRodando.delete(filho);
      const r = {
        saida: saida.slice(0, SAIDA_MAXIMA),
        erros: limparErros(erros.slice(0, SAIDA_MAXIMA)),
        codigo,
        parado: motivo,        // null, 'tempo' ou 'saida'
        ms: Date.now() - inicio,
        erro: null,            // { mensagem, linha } quando o programa quebra
      };
      if (motivo === 'tempo') r.erro = { mensagem: `Passou de ${TEMPO_LIMITE_MS / 1000} segundos rodando e foi parado (laço infinito?)`, linha: null };
      else if (motivo === 'saida') r.erro = { mensagem: 'Imprimiu texto demais e foi parado', linha: null };
      else if (codigo !== 0) r.erro = erroDeExecucao(erros, mapa);
      resolve(r);
    };

    // Os dados da tela vão em JSON numa variável de ambiente, que o
    // exemplos/entrada.js lê. Sem dados, o programa usa os de exemplo dele.
    const env = { ...process.env };
    delete env.BAIANOL_ENTRADA;
    if (entrada !== undefined && entrada !== null) env.BAIANOL_ENTRADA = JSON.stringify(entrada);

    // "node -" lê o programa da entrada padrão. Rodar com a pasta exemplos/ como
    // diretório atual faz um require("./algo") funcionar igual na linha de comando.
    let filho;
    try {
      filho = spawn(process.execPath, ['-'], { cwd: PASTA_EXEMPLOS, env, windowsHide: true });
    } catch (e) {
      erros = `Não consegui iniciar o Node.js: ${e.message}`;
      resolve({ saida: '', erros, codigo: null, parado: null, ms: 0, erro: { mensagem: erros, linha: null } });
      return;
    }
    filhosRodando.add(filho);
    const parar = (m) => { if (!motivo) { motivo = m; filho.kill(); } };
    const relogio = setTimeout(() => parar('tempo'), TEMPO_LIMITE_MS);

    filho.stdout.setEncoding('utf8');
    filho.stderr.setEncoding('utf8');
    filho.stdout.on('data', (d) => { saida += d; if (saida.length > SAIDA_MAXIMA) parar('saida'); });
    filho.stderr.on('data', (d) => { erros += d; if (erros.length > SAIDA_MAXIMA) parar('saida'); });
    filho.stdin.on('error', () => {});  // o filho pode morrer antes de ler tudo; tudo bem
    filho.on('error', (e) => { erros += `Não consegui rodar o Node.js: ${e.message}\n`; terminar(null); });
    filho.on('close', (codigo) => terminar(codigo));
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

// ---------------------------------------------------------------------------
// Programas da pessoa (pasta meus-programas/)
// ---------------------------------------------------------------------------
// O nome vira nome de arquivo, então só aceita letras (com acento), números,
// hífen e sublinhado, sem barra nem ponto. Assim ninguém consegue mandar
// "../../algum-arquivo" e escrever fora da pasta.
const NOME_PROGRAMA = /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,39}\.bnl$/u;

function caminhoDoPrograma(nome) {
  if (typeof nome !== 'string') throw new ErroHttp(400, "Oxe! Faltou o campo 'nome' (o nome do programa).");
  nome = nome.normalize('NFC');
  if (!NOME_PROGRAMA.test(nome)) {
    throw new ErroHttp(400, 'Oxe! Nome inválido. Use letras, números, - ou _ (até 40), terminando em .bnl.');
  }
  return path.join(PASTA_PROGRAMAS, nome);
}

function listarProgramas() {
  if (!fs.existsSync(PASTA_PROGRAMAS)) return [];
  return fs.readdirSync(PASTA_PROGRAMAS)
    .filter((nome) => NOME_PROGRAMA.test(nome.normalize('NFC')))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .map((nome) => ({ nome: nome.normalize('NFC'), conteudo: fs.readFileSync(path.join(PASTA_PROGRAMAS, nome), 'utf8') }));
}

function responder(res, status, corpo, tipo = 'application/json; charset=utf-8') {
  if (res.headersSent || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(tipo.startsWith('application/json') ? JSON.stringify(corpo) : corpo);
}

// Lê o corpo do pedido (JSON) com limite de tamanho.
function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let dados = '', grande = false;
    req.setEncoding('utf8');
    req.on('data', (c) => {
      if (grande) return;
      dados += c;
      if (dados.length > CORPO_MAXIMO) { grande = true; dados = ''; }
    });
    req.on('end', () => {
      if (grande) return reject(new ErroHttp(413, 'Oxe! Pedido grande demais (máximo 1 MB).'));
      let corpo;
      try { corpo = JSON.parse(dados || '{}'); } catch (e) { return reject(new ErroHttp(400, 'Oxe! O pedido não é um JSON válido.')); }
      if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return reject(new ErroHttp(400, 'Oxe! O pedido tem que ser um objeto JSON.'));
      return resolve(corpo);
    });
    req.on('error', reject);
  });
}

// Confere o campo "fonte" do pedido.
function lerFonte(corpo) {
  if (typeof corpo.fonte !== 'string') throw new ErroHttp(400, "Oxe! Faltou o campo 'fonte' (o código, como texto).");
  return corpo.fonte;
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

// Qual método cada rota aceita (pra responder 405 em vez de 404 quando a rota existe).
const ROTAS = { '/': 'GET', '/mascote.js': 'GET', '/falas-mascote.js': 'GET', '/api/exemplos': 'GET', '/api/lexemas': 'GET',
  '/api/programas': 'GET', '/api/programas/salvar': 'POST', '/api/programas/apagar': 'POST', '/api/rodar': 'POST', '/api/baianon': 'POST' };

async function tratar(req, res) {
  if (!requisicaoConfiavel(req)) throw new ErroHttp(403, 'Oxe! Requisição recusada.');
  const caminho = new URL(req.url, 'http://localhost').pathname;

  // As telas: só aceita nomes simples (letras, números e hífen), pra ninguém
  // conseguir pedir "../../algum-arquivo" e ler coisa de fora da pasta.
  const tela = req.method === 'GET' && caminho.match(/^\/telas\/([\w-]+)\.js$/);
  if (tela) {
    const arquivo = path.join(PASTA_TELAS, tela[1] + '.js');
    if (!fs.existsSync(arquivo)) throw new ErroHttp(404, 'Oxe! Essa tela não existe.');
    return responder(res, 200, fs.readFileSync(arquivo, 'utf8'), 'text/javascript; charset=utf-8');
  }

  // Os escudos do Ba-Vi (pasta interface/escudos/): mesma regra de nome
  // simples, e só formatos de imagem.
  const escudo = req.method === 'GET' && caminho.match(/^\/escudos\/([\w-]+)\.(svg|png|webp)$/);
  if (escudo) {
    const arquivo = path.join(PASTA_ESCUDOS, `${escudo[1]}.${escudo[2]}`);
    if (!fs.existsSync(arquivo)) throw new ErroHttp(404, 'Oxe! Esse escudo não existe.');
    const tipo = { svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp' }[escudo[2]];
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");  // SVG não roda script
    return responder(res, 200, fs.readFileSync(arquivo), tipo);
  }

  if (!ROTAS[caminho]) throw new ErroHttp(404, 'Oxe! Essa rota não existe.');
  if (ROTAS[caminho] !== req.method) throw new ErroHttp(405, `Oxe! Essa rota só aceita ${ROTAS[caminho]}.`);

  switch (caminho) {
    case '/':
      return responder(res, 200, fs.readFileSync(PAGINA, 'utf8'), 'text/html; charset=utf-8');

    case '/mascote.js':
    case '/falas-mascote.js':
      return responder(res, 200, fs.readFileSync(path.join(__dirname, caminho.slice(1)), 'utf8'), 'text/javascript; charset=utf-8');

    case '/api/exemplos':
      return responder(res, 200, listarExemplos());

    case '/api/programas':
      return responder(res, 200, listarProgramas());

    // Grava o programa. Com "novo: true" é a criação: recusa se o nome já existe,
    // pra não apagar um programa sem querer.
    case '/api/programas/salvar': {
      const corpo = await lerCorpo(req);
      const arquivo = caminhoDoPrograma(corpo.nome);
      const fonte = lerFonte(corpo);
      if (corpo.novo && fs.existsSync(arquivo)) throw new ErroHttp(409, 'Oxe! Já tem um programa com esse nome.');
      fs.mkdirSync(PASTA_PROGRAMAS, { recursive: true });
      fs.writeFileSync(arquivo, fonte, 'utf8');
      return responder(res, 200, { nome: path.basename(arquivo) });
    }

    case '/api/programas/apagar': {
      const arquivo = caminhoDoPrograma((await lerCorpo(req)).nome);
      if (!fs.existsSync(arquivo)) throw new ErroHttp(404, 'Oxe! Esse programa não existe.');
      fs.unlinkSync(arquivo);
      return responder(res, 200, { nome: path.basename(arquivo) });
    }

    case '/api/lexemas':
      return responder(res, 200, PALAVRAS_RESERVADAS);

    case '/api/rodar': {
      const corpo = await lerCorpo(req);
      const fonte = lerFonte(corpo);
      if (corpo.entrada !== undefined && JSON.stringify(corpo.entrada).length > ENTRADA_MAXIMA) {
        throw new ErroHttp(413, 'Oxe! Os dados da tela passaram do limite (20 KB).');
      }
      const r = compilar(fonte);
      r.execucao = r.js === null ? null : await executar(r.js, corpo.entrada, r.mapa);
      return responder(res, 200, r);
    }

    case '/api/baianon': {
      const fonte = lerFonte(await lerCorpo(req));
      const r = { tokens: null, json: null, erro: null };
      try {
        r.tokens = tokenizar(fonte);
        r.json = baianonParaJSON(fonte);
      } catch (e) {
        r.erro = descreverErro(r.tokens ? 'baianon' : 'lexico', e);
      }
      return responder(res, 200, r);
    }

    default:
      throw new ErroHttp(404, 'Oxe! Essa rota não existe.');
  }
}

// Abre o navegador padrão no endereço da interface (Windows, Mac ou Linux).
function abrirNavegador(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]]
    : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* sem navegador, sem problema */ }
}

// Sobe o servidor. Opções (usadas pelos testes):
//   porta       -> 0 escolhe uma porta livre qualquer
//   abrir       -> abre o navegador? (padrão: sim, a não ser com --sem-navegador)
//   silencioso  -> não imprime nada no terminal
// Devolve uma Promise com o servidor já escutando.
function iniciar(opcoes = {}) {
  const textoPorta = opcoes.porta !== undefined ? String(opcoes.porta) : (process.env.PORTA || '3030');
  const porta = Number(textoPorta);
  if (!/^\d+$/.test(textoPorta) || porta > 65535) {
    console.error(`Oxe! Porta inválida: '${textoPorta}'. Use um número de 1 a 65535 na variável PORTA.`);
    process.exit(1);
  }
  const abrir = opcoes.abrir !== undefined ? opcoes.abrir : !process.argv.includes('--sem-navegador');
  const log = opcoes.silencioso ? () => {} : console.log;

  const servidor = http.createServer((req, res) => {
    tratar(req, res).catch((e) => {
      if (e instanceof ErroHttp) return responder(res, e.status, { erro: e.message });
      console.error('Erro interno no servidor:', e);
      return responder(res, 500, { erro: `Oxe! Erro interno no servidor: ${e.message}` });
    });
  });

  // Ctrl+C: para os programas que ainda estiverem rodando e fecha tudo direitinho.
  const encerrar = () => {
    for (const f of filhosRodando) f.kill();
    servidor.close();
    log('\nTá certo, interface encerrada.');
    process.exit(0);
  };

  return new Promise((pronto) => {
    servidor.on('error', (e) => {
      if (e.code === 'EADDRINUSE') console.error(`Oxe! A porta ${porta} já está ocupada. Feche o outro programa ou escolha outra porta na variável de ambiente PORTA.`);
      else if (e.code === 'EACCES') console.error(`Oxe! Sem permissão pra usar a porta ${porta}. Escolha outra na variável de ambiente PORTA.`);
      else console.error('Oxe! O servidor não conseguiu subir:', e.message);
      process.exit(1);
    });

    // Só escuta em 127.0.0.1: como a página executa código, ela não deve ficar
    // acessível pra outras máquinas da rede.
    servidor.listen(porta, '127.0.0.1', () => {
      const url = `http://localhost:${servidor.address().port}`;
      log(`Tá rebocado! Interface do Baianol# em ${url}  (Ctrl+C pra parar)`);
      if (opcoes.porta === undefined) {
        process.once('SIGINT', encerrar);
        process.once('SIGTERM', encerrar);
      }
      if (abrir) abrirNavegador(url);
      pronto(servidor);
    });
  });
}

module.exports = { iniciar, compilar, erroDeExecucao };

// Também dá pra rodar direto: node interface/servidor.js
if (require.main === module) iniciar();
