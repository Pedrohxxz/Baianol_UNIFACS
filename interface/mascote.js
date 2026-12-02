// ============================================================================
// A MASCOTE DA INTERFACE: uma baiana de acarajé que comenta cada execução
// ============================================================================
// Ela fica no canto da tela e reage ao que acontece: pensa enquanto o programa
// transpila, treme e explica o erro em baianês quando dá ruim (clicando no
// balão, o editor vai pra linha do erro) e comemora com fitinhas do Bonfim
// quando dá certo. As telas interativas também podem chamar ela pra comentar.
//
// O desenho é SVG feito à mão (nada de imagem externa: funciona sem internet).
// Quem tem "reduzir movimento" ligado no sistema não vê animação.
//
// O que ela FALA fica em interface/falas-mascote.js (carregado antes deste).
// Aqui fica o desenho, as poses e a lógica de quando falar.
//
// Uso (pela página):
//   Mascote.iniciar({ aoClicarLinha: (linha, coluna) => ... });
//   Mascote.reagir('erro', { erro })     -> ela escolhe a fala (veja reagir())
//   Mascote.dizer({ humor, fala, detalhe, linha, coluna, fitinhas, treme })
//     humor: 'parada' | 'pensando' | 'erro' | 'ok'
//   Mascote.sortear([...falas])  -> uma fala qualquer, sem repetir a anterior

(function () {
  const SVG = `
<svg class="masc-figura" viewBox="0 0 180 270" role="img" aria-label="Mascote: baiana de acarajé (clique pra ela falar)"><title>Clique pra ela falar</title>
  <defs>
    <pattern id="masc-listras" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="8" height="8" fill="#FFFFFF"/><rect width="3.5" height="8" fill="#378ADD"/><rect x="5" width="1.5" height="8" fill="#EF9F27"/>
    </pattern>
  </defs>
  <ellipse cx="90" cy="262" rx="66" ry="6" fill="#000" opacity=".12"/>
  <path d="M60 150 Q36 200 16 254 Q26 262 36 254 Q46 262 56 254 Q66 262 76 254 Q86 262 96 254 Q106 262 116 254 Q126 262 136 254 Q146 262 156 254 Q166 262 166 254 Q146 200 120 150 Z" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.5"/>
  <path d="M44 190 q7 7 14 0 q7 7 14 0 q7 7 14 0 q7 7 14 0 q7 7 14 0 q7 7 14 0 q7 7 14 0" fill="none" stroke="#D3D1C7" stroke-width="1.6"/>
  <path d="M30 222 q8 7 16 0 q8 7 16 0 q8 7 16 0 q8 7 16 0 q8 7 16 0 q8 7 16 0 q8 7 16 0 q8 7 16 0" fill="none" stroke="#D3D1C7" stroke-width="1.6"/>
  <g fill="#D3D1C7" data-p="renda"></g>
  <path d="M62 106 Q55 128 58 152 L122 152 Q125 128 118 106 Q90 96 62 106 Z" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.5"/>
  <path d="M60 108 L71 100 L126 144 L117 154 Z" fill="url(#masc-listras)" stroke="#185FA5" stroke-width=".8"/>
  <rect x="82" y="88" width="16" height="16" rx="4" fill="#7A4A2E"/>
  <path d="M70 104 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0" fill="none" stroke="#D3D1C7" stroke-width="1.6"/>
  <g data-p="contas"></g>
  <g data-braco="quadril-e"><path d="M64 112 Q50 128 62 144" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="62" cy="145" r="6" fill="none" stroke="#EF9F27" stroke-width="2.4"/></g>
  <g data-braco="quadril-d"><path d="M116 112 Q130 128 118 144" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="118" cy="145" r="6" fill="none" stroke="#EF9F27" stroke-width="2.4"/></g>
  <g data-braco="solto-d"><path d="M116 112 Q126 132 124 154" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="124" cy="156" r="5" fill="#7A4A2E"/><circle cx="124" cy="150" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.4"/></g>
  <g data-braco="queixo-d"><path d="M116 112 Q134 100 104 90" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="102" cy="89" r="5.5" fill="#7A4A2E"/><circle cx="110" cy="93" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.4"/></g>
  <g data-braco="testa-e"><path d="M64 112 Q42 90 74 58" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="76" cy="57" r="6" fill="#7A4A2E"/><circle cx="68" cy="66" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.4"/></g>
  <g data-braco="cima"><path d="M64 110 Q48 88 44 60" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="44" cy="57" r="6" fill="#7A4A2E"/><circle cx="45" cy="66" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.4"/><path d="M116 110 Q132 88 136 60" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/><circle cx="136" cy="57" r="6" fill="#7A4A2E"/><circle cx="135" cy="66" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.4"/></g>
  <ellipse cx="65" cy="110" rx="9" ry="7.5" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.3"/>
  <ellipse cx="115" cy="110" rx="9" ry="7.5" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.3"/>
  <circle cx="66" cy="70" r="5" fill="#6A3F26"/><circle cx="114" cy="70" r="5" fill="#6A3F26"/>
  <circle cx="66" cy="81" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.2"/><circle cx="114" cy="81" r="5.5" fill="none" stroke="#EF9F27" stroke-width="2.2"/>
  <circle cx="90" cy="68" r="24" fill="#7A4A2E"/>
  <path d="M65 64 Q60 30 90 26 Q120 30 115 64 Q104 52 90 54 Q76 52 65 64 Z" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.5"/>
  <path d="M68 36 Q84 4 116 28 Q102 20 90 23 Q78 24 68 36 Z" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.5"/>
  <path d="M70 52 Q90 38 110 52 M73 44 Q92 32 108 40" fill="none" stroke="#D3D1C7" stroke-width="1.4"/>
  <circle cx="100" cy="28" r="8" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.5"/>
  <path d="M100 23 Q105 28 100 33 Q95 28 100 25" fill="none" stroke="#B4B2A9" stroke-width="1.2"/>
  <path data-p="sob-e" d="M76 59 Q81 56 86 59" fill="none" stroke="#3A2214" stroke-width="2" stroke-linecap="round"/>
  <path data-p="sob-d" d="M94 59 Q99 56 104 59" fill="none" stroke="#3A2214" stroke-width="2" stroke-linecap="round"/>
  <g class="masc-olhos" data-p="olhos"><g data-p="pupilas">
    <ellipse cx="81" cy="67" rx="3" ry="3.6" fill="#2C2C2A"/><ellipse cx="99" cy="67" rx="3" ry="3.6" fill="#2C2C2A"/>
    <circle cx="82" cy="66" r="1" fill="#FFFFFF"/><circle cx="100" cy="66" r="1" fill="#FFFFFF"/>
  </g></g>
  <path data-p="olhos-felizes" d="M77 68 Q81 63 85 68 M95 68 Q99 63 103 68" fill="none" stroke="#2C2C2A" stroke-width="2.2" stroke-linecap="round" display="none"/>
  <ellipse cx="75" cy="76" rx="4.5" ry="2.6" fill="#ED93B1" opacity=".55"/><ellipse cx="105" cy="76" rx="4.5" ry="2.6" fill="#ED93B1" opacity=".55"/>
  <path d="M88 72 Q90 75 92 72" fill="none" stroke="#4A2A18" stroke-width="1.5" stroke-linecap="round"/>
  <path data-p="boca" d="M83 80 Q90 86 97 80" fill="none" stroke="#3A2214" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

  const CSS = `
    .masc { position: fixed; right: 14px; bottom: 10px; z-index: 50; display: flex; align-items: flex-end; gap: 10px; pointer-events: none; }
    .masc > * { pointer-events: auto; }
    .masc-figura { width: 112px; height: 168px; flex: none; cursor: pointer; outline: none; transform-origin: 50% 100%; animation: masc-balanca 4s ease-in-out infinite; filter: drop-shadow(0 4px 10px rgba(0,0,0,.18)); }
    .masc-figura.pula { animation: masc-pula .45s ease 3; }
    .masc-figura.treme { animation: masc-treme .1s linear 5; }
    .masc-olhos { transform-box: fill-box; transform-origin: center; animation: masc-pisca 4.5s infinite; }
    @keyframes masc-balanca { 0%, 100% { transform: rotate(-1.2deg); } 50% { transform: rotate(1.2deg); } }
    @keyframes masc-pula { 50% { transform: translateY(-14px); } }
    @keyframes masc-treme { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
    @keyframes masc-pisca { 0%, 93%, 100% { transform: scaleY(1); } 96% { transform: scaleY(.1); } }
    .masc-balao {
      position: relative; max-width: 300px; margin-bottom: 92px; padding: 10px 30px 10px 14px; border-radius: 16px;
      background: var(--painel); color: var(--texto); border: 1px solid var(--borda); font-size: 14px; line-height: 1.45;
      box-shadow: 0 6px 20px rgba(0,0,0,.16); transition: opacity .25s, transform .25s;
    }
    .masc-balao::after {
      content: ""; position: absolute; right: -7px; bottom: 18px; width: 12px; height: 12px; background: var(--painel);
      border-right: 1px solid var(--borda); border-top: 1px solid var(--borda); transform: rotate(45deg);
    }
    .masc-balao.erro, .masc-balao.erro::after { border-color: var(--vermelho); }
    .masc-balao.ok, .masc-balao.ok::after { border-color: var(--verde); }
    .masc-balao.escondido { opacity: 0; transform: translateY(6px); pointer-events: none; }
    .masc-balao.aparece { animation: masc-pop .22s ease-out; }
    @keyframes masc-pop { from { opacity: 0; transform: translateY(8px) scale(.94); } }
    .masc-balao small { display: block; margin-top: 4px; color: var(--suave); font-size: 12.5px; word-break: break-word; }
    .masc-pensando::after { content: ''; display: inline-block; width: 1.2em; text-align: left; animation: masc-pontinhos 1.2s steps(4) infinite; }
    @keyframes masc-pontinhos { 0% { content: ''; } 25% { content: '.'; } 50% { content: '..'; } 75% { content: '...'; } }
    .masc-rodape { display: flex; align-items: center; gap: 12px; margin-top: 6px; }
    .masc-rodape:empty { display: none; }
    .masc-balao .masc-ir { background: none; border: 0; padding: 0; color: var(--azul); text-decoration: underline; cursor: pointer; font: inherit; font-size: 13px; }
    .masc-recolher { margin-left: auto; background: none; border: 0; padding: 0; color: var(--suave); cursor: pointer; font: inherit; font-size: 11.5px; }
    .masc-recolher:hover { color: var(--texto); text-decoration: underline; }
    .masc-fechar { position: absolute; top: 4px; right: 6px; border: 0; background: none; color: var(--suave); cursor: pointer; font-size: 16px; line-height: 1; padding: 4px; border-radius: 6px; }
    .masc-fechar:hover { background: var(--fundo); }
    .masc-chamar {
      position: fixed; right: 14px; bottom: 14px; z-index: 50; border: 1px solid var(--borda); background: var(--painel); color: var(--texto);
      border-radius: 99px; padding: 8px 14px; font: inherit; font-size: 13px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.14);
    }
    .masc-fita { position: fixed; top: -40px; z-index: 49; width: 7px; height: 42px; border-radius: 2px; pointer-events: none; animation: masc-cai 2.6s ease-in forwards; }
    @keyframes masc-cai { to { transform: translateY(110vh) rotate(300deg); opacity: .3; } }
    @media (max-width: 900px) {
      .masc-figura { width: 76px; height: 114px; }
      .masc-balao { max-width: 220px; margin-bottom: 60px; font-size: 13px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .masc-figura, .masc-olhos, .masc-fita, .masc-balao.aparece, .masc-pensando::after { animation: none !important; }
      .masc-balao { transition: none; }
    }`;

  // Pose (braços) e rosto de cada humor.
  const POSES = {
    parada: ['quadril-e', 'solto-d'],
    pensando: ['quadril-e', 'queixo-d'],
    erro: ['testa-e', 'quadril-d'],
    ok: ['cima'],
  };
  const ROSTOS = {
    parada: { boca: 'M83 80 Q90 86 97 80', se: 'M76 59 Q81 56 86 59', sd: 'M94 59 Q99 56 104 59', olhar: '0 0' },
    pensando: { boca: 'M85 82 Q90 80 95 81', se: 'M76 57 Q81 53 86 57', sd: 'M94 58 Q99 56 104 58', olhar: '2 -2' },
    erro: { boca: 'M84 84 Q87 80 90 83 Q93 86 96 82', se: 'M76 61 Q81 56 86 58', sd: 'M94 58 Q99 56 104 61', olhar: '0 1' },
    ok: { boca: 'M81 78 Q90 92 99 78 Z', se: 'M76 56 Q81 52 86 56', sd: 'M94 56 Q99 52 104 56', olhar: '0 0' },
  };
  const CORES_FITAS = ['#E24B4A', '#EF9F27', '#378ADD', '#639922', '#D4537E', '#FFFFFF', '#7F77DD', '#1D9E75'];
  const CHAVE_RECOLHIDA = 'baianol.mascote.recolhida';

  let raiz, figura, balao, botaoChamar, opcoes = {}, relogioBalao = null;

  const p = (nome) => figura.querySelector(`[data-p="${nome}"]`);
  const ns = 'http://www.w3.org/2000/svg';

  // Os colares de contas e a renda da saia são muitos pontinhos: mais fácil
  // gerar com código do que escrever um por um.
  function desenharDetalhes() {
    const contas = p('contas');
    const fios = [[116, ['#E24B4A', '#FFFFFF']], [123, ['#EF9F27', '#639922']], [130, ['#378ADD', '#FFFFFF', '#E24B4A']]];
    fios.forEach(([fundo, cores], k) => {
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        // Curva de Bézier quadrática: do ombro esquerdo, descendo no peito, até o ombro direito.
        const x = (1 - t) * (1 - t) * 72 + 2 * (1 - t) * t * 90 + t * t * 108;
        const y = (1 - t) * (1 - t) * 104 + 2 * (1 - t) * t * (2 * fundo - 104) + t * t * 104;
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', k === 1 ? 2.3 : 2);
        c.setAttribute('fill', cores[i % cores.length]); c.setAttribute('stroke', '#888780'); c.setAttribute('stroke-width', '.4');
        contas.appendChild(c);
      }
    });
    const renda = p('renda');
    for (let x = 24; x <= 158; x += 9) {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', 246); c.setAttribute('r', 1.6);
      renda.appendChild(c);
    }
  }

  function lerRecolhida() { try { return localStorage.getItem(CHAVE_RECOLHIDA) === '1'; } catch (e) { return false; } }
  function salvarRecolhida(v) { try { localStorage.setItem(CHAVE_RECOLHIDA, v ? '1' : '0'); } catch (e) { /* sem armazenamento, tudo bem */ } }

  function recolher(sim) {
    raiz.hidden = sim;
    botaoChamar.hidden = !sim;
    salvarRecolhida(sim);
  }

  function posar(humor) {
    figura.querySelectorAll('[data-braco]').forEach((g) => {
      g.setAttribute('display', POSES[humor].includes(g.dataset.braco) ? 'inline' : 'none');
    });
    const r = ROSTOS[humor];
    p('boca').setAttribute('d', r.boca);
    p('boca').setAttribute('fill', humor === 'ok' ? '#4A1B0C' : 'none');
    p('sob-e').setAttribute('d', r.se);
    p('sob-d').setAttribute('d', r.sd);
    p('pupilas').setAttribute('transform', `translate(${r.olhar})`);
    p('olhos').setAttribute('display', humor === 'ok' ? 'none' : 'inline');
    p('olhos-felizes').setAttribute('display', humor === 'ok' ? 'inline' : 'none');
  }

  function fitinhas() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 36; i++) {
      const f = document.createElement('div');
      f.className = 'masc-fita';
      f.style.left = `${Math.random() * 100}vw`;
      f.style.background = CORES_FITAS[i % CORES_FITAS.length];
      f.style.outline = '1px solid rgba(0,0,0,.08)';
      f.style.animationDelay = `${Math.random() * 0.7}s`;
      document.body.appendChild(f);
      setTimeout(() => f.remove(), 3600);
    }
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // As falas moram em interface/falas-mascote.js. Se ele não carregar, ela
  // ainda funciona com o básico.
  const F = window.FalasMascote || {
    FALAS: { cutucar: ['Fala, meu rei!'], cutucarDemais: ['Ô xente!'], aba: {}, baixou: ['Baixou!'], restaurou: ['Restaurado!'], pensando: ['Pera aí...'] },
    sortear: (l) => l[0], preencher: (t) => t,
    falaDoErro: (e) => ({ fala: 'Oxe, deu erro!', detalhe: e.mensagem }), falaDoOk: () => ({ fala: 'Tá rebocado!', detalhe: '' }),
    saudacao: () => 'Ô meu rei, bora programar em baianês?', abertura: () => 'Bora!',
  };
  const sortear = (lista) => F.sortear(lista);

  // Memória curta dela (vale enquanto a página estiver aberta).
  let errosSeguidos = 0;          // pra "calma, painho" e pro "depois de N tentativas"
  const abasVistas = new Set();   // explica cada aba só na primeira vez
  let cutucoes = [];              // horários dos últimos cliques nela

  // Faz a mascote falar.
  //   humor     -> pose e rosto ('parada', 'pensando', 'erro', 'ok')
  //   fala      -> o texto principal
  //   detalhe   -> texto menor embaixo (opcional)
  //   linha     -> se tiver, aparece "ir pra linha N"
  //   fitinhas  -> solta a chuva de fitinhas do Bonfim
  //   treme     -> treme de susto (padrão: sim quando o humor é 'erro')
  //   some      -> esconde o balão sozinho (padrão: sim, menos em erro).
  //               O tempo depende do tamanho do texto.
  function dizer({ humor = 'parada', fala, detalhe = '', linha = null, coluna = 1, fitinhas: comFitinhas = false, treme, some = humor !== 'erro' }) {
    if (!raiz || !fala) return;
    posar(humor);
    balao.className = `masc-balao${humor === 'erro' ? ' erro' : humor === 'ok' ? ' ok' : ''}`;
    balao.innerHTML = `<button class="masc-fechar" type="button" aria-label="Fechar o balão" title="Fechar o balão">×</button>`
      + `<span class="masc-fala${humor === 'pensando' ? ' masc-pensando' : ''}">${esc(fala)}</span>`
      + (detalhe ? `<small>${esc(detalhe.length > 220 ? detalhe.slice(0, 217) + '...' : detalhe)}</small>` : '')
      + `<div class="masc-rodape">${linha ? `<button class="masc-ir" type="button">ir pra linha ${linha}</button>` : ''}`
      + '<button class="masc-recolher" type="button" title="Esconder a mascote">recolher</button></div>';
    if (linha) balao.querySelector('.masc-ir').onclick = () => opcoes.aoClicarLinha && opcoes.aoClicarLinha(linha, coluna);
    balao.querySelector('.masc-fechar').onclick = () => balao.classList.add('escondido');
    balao.querySelector('.masc-recolher').onclick = () => recolher(true);

    // Reinicia as animações (do balão e dela).
    balao.classList.remove('aparece');
    figura.classList.remove('pula', 'treme');
    void balao.offsetWidth;
    void figura.getBBox();
    balao.classList.add('aparece');
    if (comFitinhas) { figura.classList.add('pula'); fitinhas(); }
    if (treme !== undefined ? treme : humor === 'erro') figura.classList.add('treme');

    clearTimeout(relogioBalao);
    if (some) {
      const tempo = Math.min(12000, Math.max(5000, 2500 + (fala.length + detalhe.length) * 55));
      relogioBalao = setTimeout(() => balao.classList.add('escondido'), tempo);
    }
  }

  // A página avisa o que aconteceu e ela decide o que dizer.
  //   'inicio'                       -> cumprimenta conforme a hora
  //   'abrir'     { arquivo }        -> apresenta o programa
  //   'pensando'                     -> enquanto o programa demora
  //   'erro'      { erro }           -> erro de compilação ou execução
  //   'ok'        { origem, ... }    -> rodou sem erro
  //   'aba'       { aba }            -> explica a aba (só na primeira vez)
  //   'baixou'    { arquivo }  |  'restaurou'
  //   'criou' / 'salvou' / 'apagou' { arquivo } -> programas da pessoa (meus-programas/)
  function reagir(evento, dados = {}) {
    switch (evento) {
      case 'inicio':
        return dizer({ humor: 'parada', fala: F.saudacao() });
      case 'abrir':
        errosSeguidos = 0;
        return dizer({ humor: 'parada', fala: F.abertura(dados.arquivo) });
      case 'pensando':
        return dizer({ humor: 'pensando', fala: sortear(F.FALAS.pensando), some: false });
      case 'erro': {
        errosSeguidos++;
        const { fala, detalhe } = F.falaDoErro(dados.erro);
        // No 3º, 6º, 9º... erro seguido, ela acalma em vez de só apontar o erro.
        const acalmar = errosSeguidos >= 3 && errosSeguidos % 3 === 0 && F.FALAS.muitosErros;
        return dizer({
          humor: 'erro', fala: acalmar ? sortear(F.FALAS.muitosErros) : fala, detalhe,
          linha: dados.erro.linha, coluna: dados.erro.coluna, treme: !acalmar,
        });
      }
      case 'ok': {
        const consertou = errosSeguidos > 0;
        const tentativas = errosSeguidos;
        errosSeguidos = 0;
        // Cliques na tela não comemoram toda vez (quem comenta ali é a tela).
        if (dados.origem !== 'manual' && !consertou) return undefined;
        const { fala, detalhe } = F.falaDoOk({ ...dados, consertou, tentativas });
        return dizer({ humor: 'ok', fala, detalhe, fitinhas: !dados.saidaVazia || consertou });
      }
      case 'aba':
        if (abasVistas.has(dados.aba) || !F.FALAS.aba[dados.aba]) return undefined;
        abasVistas.add(dados.aba);
        return dizer({ humor: 'parada', fala: F.FALAS.aba[dados.aba] });
      case 'baixou':
      case 'salvou':
        return dizer({ humor: 'ok', fala: F.preencher(sortear(F.FALAS[evento]), dados) });
      case 'criou':
      case 'apagou':
        errosSeguidos = 0;
        return dizer({ humor: 'parada', fala: F.preencher(sortear(F.FALAS[evento]), dados) });
      case 'restaurou':
        errosSeguidos = 0;
        return dizer({ humor: 'parada', fala: sortear(F.FALAS.restaurou) });
      default:
        return undefined;
    }
  }

  // Clicaram nela: puxa conversa com uma dica (ou reclama se for clique demais).
  function cutucada() {
    // Balão de erro escondido? Mostra ele de novo em vez de mudar de assunto.
    if (balao.classList.contains('escondido') && balao.classList.contains('erro')) {
      balao.classList.remove('escondido');
      return;
    }
    const agora = Date.now();
    cutucoes = cutucoes.filter((t) => agora - t < 8000).concat(agora);
    if (cutucoes.length >= 5) {
      cutucoes = [];
      dizer({ humor: 'erro', fala: sortear(F.FALAS.cutucarDemais), treme: true, some: true });
      return;
    }
    dizer({ humor: 'parada', fala: sortear(F.FALAS.cutucar) });
  }

  function iniciar(o = {}) {
    if (raiz) return;
    opcoes = o;
    const estilo = document.createElement('style');
    estilo.textContent = CSS;
    document.head.appendChild(estilo);

    raiz = document.createElement('div');
    raiz.className = 'masc';
    raiz.innerHTML = `<div class="masc-balao escondido" role="status" aria-live="polite"></div>${SVG}`;
    document.body.appendChild(raiz);
    figura = raiz.querySelector('.masc-figura');
    balao = raiz.querySelector('.masc-balao');
    desenharDetalhes();
    posar('parada');
    figura.addEventListener('click', cutucada);

    botaoChamar = document.createElement('button');
    botaoChamar.className = 'masc-chamar';
    botaoChamar.type = 'button';
    botaoChamar.textContent = 'Chamar a baiana';
    botaoChamar.onclick = () => { recolher(false); dizer({ humor: 'ok', fala: 'Voltei, meu rei! Tava com saudade, foi?' }); };
    document.body.appendChild(botaoChamar);
    recolher(lerRecolhida());
  }

  window.Mascote = { iniciar, dizer, reagir, sortear };
})();
