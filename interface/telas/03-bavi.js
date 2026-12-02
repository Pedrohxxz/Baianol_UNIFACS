// ============================================================================
// TELA DO PROGRAMA 3: Ba-Vi, o jogo da velha do clássico baiano
// ============================================================================
// Dois modos:
//   contra a IA -> a pessoa escolhe o time (Bahia ou Vitória) e o nível
//                  (fácil, médio ou difícil); quem joga com o outro time é a
//                  BAIANA (a mascote), que vai comentando cada lance dela
//   dois jogadores -> duas pessoas se revezando no mesmo computador
//
// A cada clique, a tela manda { modo, nivel, time, semente, jogadas } e o
// 03-bavi.bnl roda de novo no Node.js: é ele que aplica as jogadas, escolhe o
// lance da IA (e diz o motivo), confere quem fechou uma linha e imprime o
// resultado. A "semente" muda a cada partida, pra IA não jogar sempre igual.
// A tela só lê:
//   Time | Bahia | X | #1f5fbf | Esquadrão de Aço | bahia.svg
//   Jogada | Vitória | 4 | IA pegou o meio
//   Tabuleiro | X.OXO.XOX
//   Resultado | vitoria | Bahia | 0,3,6
// (Veja o combinado das telas no começo de 01-notas.js.)

(function () {
  // O que a baiana fala quando ela mesma joga (a chave é o motivo que o programa imprime).
  const FALA_DA_IA = {
    'pegou o meio': ['Vou ficar com o meio, que é o melhor lugar da Fonte Nova.', 'O meio é meu, meu rei! Quem manda no meio manda no jogo.'],
    'pegou um canto': ['Vou de canto, quietinha...', 'Esse canto aqui tava dando sopa. É meu!'],
    'pegou um lado': ['Fico com esse lado aqui, visse?', 'Vou pela lateral, igual ponta veloz.'],
    'jogou solta': ['Vou aqui, ó... sem pensar muito.', 'Essa aqui tá boa, eu acho!', 'Fui no olhômetro, visse?'],
    bloqueou: ['Achou que ia passar, foi? Bloqueei!', 'Ó paí, ó! Fechei tua linha, véi.', 'Aqui não, painho! Zagueira de respeito.'],
  };
  // {time} = o time de quem joga; {ia} = o time da baiana.
  const FALAS = {
    comecaIA: ['Contra mim, é? Escolhe teu time e o nível ali em cima.', 'Bora jogar! Escolhe o time e o nível, que eu fico com o outro.'],
    comecaLocal: ['Modo dois jogadores! O Bahia começa, depois vocês revezam.', 'Ba-Vi de dois! Passa a vez pro parceiro a cada jogada.'],
    novaIA: ['Bora de novo! Tu de {time}, eu de {ia}.', 'Revanche! {time} contra {ia}, valendo!'],
    novaLocal: ['Nova partida! Bahia começa.', 'Zerou o tabuleiro! Bola rolando de novo.'],
    time: ['Tu é {time}? Então eu fico com o {ia}!', 'Fechado: tu de {time}, eu de {ia}. Bora!'],
    euComeco: ['Eu sou o Bahia, então eu começo, visse?', 'O Bahia sai na frente: minha vez primeiro!'],
    nivel: {
      facil: ['Fácil? Vou jogar de chinelo, então.', 'Modo fácil: tô só me divertindo, visse?'],
      medio: ['Médio: vou prestar atenção... às vezes.', 'Nível médio! Às vezes eu cochilo na zaga.'],
      dificil: ['Difícil? Aí tu vai ver a baiana arretada!', 'Modo difícil: aqui ninguém passa fácil não, painho.'],
    },
    euGanhei: ['Ganhei, meu rei! Bora de novo?', 'Deu {ia}! Não fica triste não, a revanche tá aí.', 'Peguei tu! Quer tentar um nível mais fácil?'],
    tuGanhou: ['Ganhou de mim, meu rei! Brocou!', 'Deu {time}! Jogou bonito, painho!'],
    tuGanhouDificil: ['Ganhou de mim no difícil?! Tu é craque, meu rei!', 'No difícil? Me pegou com duas ameaças, foi? Respeito!'],
    empateIA: ['Empate! Ninguém passa por mim fácil, visse?', 'Deu velha! Ba-Vi é assim, meu rei.'],
    acabou: ['A partida acabou, meu rei! Clica em "Nova partida".'],
    naoEhTua: ['Calma, é a minha vez! Deixa eu pensar...'],
  };
  const NIVEIS = [['facil', 'Fácil'], ['medio', 'Médio'], ['dificil', 'Difícil']];

  function lerSaida(saida) {
    const r = { times: [], modo: null, jogadas: [], casas: null, resultado: null, recados: [] };
    for (const linha of saida.split('\n').map((l) => l.trim()).filter(Boolean)) {
      const p = linha.split(' | ');
      if (p[0] === 'Time' && p.length >= 5) r.times.push({ nome: p[1], simbolo: p[2], cor: p[3], apelido: p[4], escudo: p[5] || '' });
      else if (p[0] === 'Ba-Vi') r.modo = (p[1] || '').replace('modo ', '');
      else if (p[0] === 'Jogada' && p.length >= 4) r.jogadas.push({ time: p[1], casa: Number(p[2]), motivo: p[3] });
      else if (p[0] === 'Tabuleiro' && p[1] && p[1].length === 9) r.casas = p[1].split('');
      else if (p[0] === 'Resultado') {
        r.resultado = { tipo: p[1], time: p[2] || null, linha: p[3] ? p[3].split(',').map(Number) : [] };
        if (p[1] === 'andamento') r.resultado.vez = p[2];
      } else if (!/^[\sX.O|+-]+$/.test(linha)) r.recados.push(linha);   // as linhas do desenho do terminal ficam de fora
    }
    return r;
  }

  // O escudo de um time: a imagem que veio do bavi.bjson ou, se não tiver
  // (ou não carregar), a ficha redonda com o símbolo X ou O.
  function escudoHtml(t, classe, esc) {
    if (!t.escudo) return `<span class="${classe} sem-imagem" style="--cor: ${esc(t.cor)}">${esc(t.simbolo)}</span>`;
    return `<span class="${classe}" style="--cor: ${esc(t.cor)}" data-simbolo="${esc(t.simbolo)}">`
      + `<img src="/escudos/${encodeURIComponent(t.escudo)}" alt="${esc(t.nome)}" draggable="false"></span>`;
  }
  // Se a imagem falhar, troca pela ficha com o símbolo (o jogo não quebra).
  function fichaSeFalhar(raiz) {
    raiz.querySelectorAll('img').forEach((img) => {
      img.onerror = () => {
        const lugar = img.parentElement;
        lugar.classList.add('sem-imagem');
        lugar.textContent = lugar.dataset.simbolo || '?';
      };
    });
  }

  window.TELAS = window.TELAS || {};
  window.TELAS['03-bavi'] = {
    estilo: `
      .t-bavi { max-width: 520px; margin: 0 auto; }
      .t-bavi .topo { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
      .t-bavi .modos { display: inline-flex; border: 1px solid var(--borda); border-radius: 10px; overflow: hidden; }
      .t-bavi .modos button { border: 0; background: var(--editor); color: var(--suave); padding: 8px 14px; font: inherit; font-size: 13.5px; cursor: pointer; }
      .t-bavi .modos button[aria-pressed="true"] { background: var(--dende); color: #fff; font-weight: 600; }
      .t-bavi .placar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; padding: 10px 14px; margin-bottom: 12px;
        border: 1px solid var(--borda); border-radius: 12px; background: var(--editor); }
      .t-bavi .lado { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .t-bavi .lado.dir { flex-direction: row-reverse; text-align: right; }
      .t-bavi .escudo { flex: none; width: 38px; height: 38px; display: grid; place-items: center; }
      .t-bavi .escudo img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
      .t-bavi .escudo.sem-imagem { border-radius: 50%; color: #fff; font-weight: 800; background: var(--cor); box-shadow: inset 0 0 0 3px rgba(255,255,255,.35); }
      .t-bavi .lado b { display: block; font-size: 14px; }
      .t-bavi .lado small { color: var(--suave); font-size: 12px; }
      .t-bavi .gols { font: 700 22px var(--mono); font-variant-numeric: tabular-nums; text-align: center; white-space: nowrap; }
      .t-bavi .gols small { display: block; font: 400 11.5px system-ui; color: var(--suave); }
      .t-bavi .status { text-align: center; font-weight: 600; margin: 0 0 10px; min-height: 1.4em; }
      .t-bavi .campo {
        position: relative; padding: 14px; border-radius: 16px; border: 3px solid rgba(255,255,255,.25);
        background: repeating-linear-gradient(90deg, #2e7d32 0 44px, #2a722e 44px 88px);
      }
      .t-bavi .campo::before { content: ""; position: absolute; left: 50%; top: 50%; width: 38%; aspect-ratio: 1; transform: translate(-50%, -50%);
        border: 2px solid rgba(255,255,255,.18); border-radius: 50%; pointer-events: none; }
      .t-bavi .grade { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; aspect-ratio: 1; }
      .t-bavi .casa {
        border: 2px solid rgba(255,255,255,.55); border-radius: 12px; background: rgba(255,255,255,.07);
        display: grid; place-items: center; cursor: pointer; padding: 0; transition: background .15s, transform .1s;
      }
      .t-bavi .casa:hover:not(.travada) { background: rgba(255,255,255,.2); }
      .t-bavi .casa:active:not(.travada) { transform: scale(.97); }
      .t-bavi .casa.travada { cursor: default; }
      .t-bavi .peca { width: 78%; aspect-ratio: 1; display: grid; place-items: center; animation: t-bavi-entra .25s ease-out; }
      .t-bavi .peca img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 4px 6px rgba(0,0,0,.45)); }
      /* Sem a imagem do escudo, volta a ficha redonda com o X ou o O. */
      .t-bavi .peca.sem-imagem { width: 68%; border-radius: 50%; background: var(--cor); color: #fff; font: 800 clamp(22px, 7vw, 40px)/1 system-ui;
        box-shadow: 0 3px 8px rgba(0,0,0,.3), inset 0 0 0 4px rgba(255,255,255,.3); }
      @keyframes t-bavi-entra { from { transform: scale(.4); opacity: 0; } }
      .t-bavi .casa.ultima { border-color: #ffd54a; }
      .t-bavi .casa.vence { background: rgba(255, 213, 74, .35); border-color: #ffd54a; }
      .t-bavi .casa.vence .peca { animation: t-bavi-brilha .7s ease-in-out infinite alternate; }
      @keyframes t-bavi-brilha { to { transform: scale(1.08); box-shadow: 0 0 18px #ffd54a, inset 0 0 0 4px rgba(255,255,255,.5); } }
      .t-bavi .num { color: rgba(255,255,255,.35); font: 600 13px var(--mono); }
      .t-bavi .baixo { display: flex; justify-content: center; margin: 12px 0; }
      .t-bavi h3 { margin: 4px 0 6px; font-size: 14px; }
      .t-bavi .lances { margin: 0; padding-left: 22px; font-size: 13.5px; color: var(--suave); }
      .t-bavi .lances b { color: var(--texto); font-weight: 600; }
      .t-bavi .opcoes { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: center; margin-bottom: 12px; font-size: 13px; color: var(--suave); }
      .t-bavi .opcoes[hidden] { display: none; }
      .t-bavi .grupo { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .t-bavi .grupo button { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--borda); background: var(--editor); color: var(--texto);
        border-radius: 8px; padding: 5px 10px; font: inherit; font-size: 13px; cursor: pointer; }
      .t-bavi .grupo button[aria-pressed="true"] { border-color: var(--dende); background: color-mix(in srgb, var(--dende) 16%, var(--editor)); font-weight: 600; }
      .t-bavi .mini { width: 20px; height: 20px; display: inline-grid; place-items: center; }
      .t-bavi .mini img { width: 100%; height: 100%; object-fit: contain; }
      .t-bavi .mini.sem-imagem { border-radius: 50%; background: var(--cor); color: #fff; font-size: 11px; font-weight: 800; }
      @media (prefers-reduced-motion: reduce) { .t-bavi .peca, .t-bavi .casa.vence .peca { animation: none; } }
    `,

    montar(elemento, { esc, rodar, comentar = () => {}, sortear = (l) => l[0] }) {
      let modo = 'ia';
      let meuTime = 0;            // 0 = Bahia, 1 = Vitória (no modo contra a baiana)
      let nivel = 'medio';
      let semente = novaSemente();
      let jogadas = [];
      let ultimo = null;          // a última leitura da saída
      let lancesVistos = 0;       // pra baiana comentar só o lance novo
      let contabilizada = false;  // o resultado já entrou no placar?
      const placar = { ia: { voce: 0, baiana: 0, empates: 0 }, local: { Bahia: 0, 'Vitória': 0, empates: 0 } };

      // Semente nova a cada partida: a IA "sorteia" diferente, mas o programa,
      // rodando de novo a cada clique, repete os lances antigos dela.
      function novaSemente() { return 1 + Math.floor(Math.random() * 2147483645); }

      // Nomes dos times (do programa, depois da primeira execução).
      const nomes = () => (ultimo ? ultimo.times.map((x) => x.nome) : ['Bahia', 'Vitória']);
      const vars = () => ({ time: nomes()[meuTime], ia: nomes()[1 - meuTime] });
      const falar = (humor, lista, extra = {}) => {
        const v = vars();
        comentar({ humor, fala: sortear(lista).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''), ...extra });
      };

      elemento.innerHTML = `
        <div class="t-bavi">
          <div class="topo">
            <div class="modos" role="group" aria-label="Modo de jogo">
              <button type="button" data-modo="ia" aria-pressed="true">Contra a baiana</button>
              <button type="button" data-modo="local" aria-pressed="false">Dois jogadores</button>
            </div>
            <button type="button" class="btn" data-acao="nova">Nova partida</button>
          </div>
          <div class="opcoes" data-opcoes></div>
          <div class="placar" data-placar></div>
          <p class="status" data-status aria-live="polite"></p>
          <div class="campo"><div class="grade" data-grade></div></div>
          <h3>Lances</h3>
          <ol class="lances" data-lances></ol>
        </div>`;
      const $ = (s) => elemento.querySelector(s);

      const enviar = () => rodar({ modo, nivel, time: meuTime, semente, jogadas });

      function novaPartida() {
        jogadas = [];
        lancesVistos = 0;
        contabilizada = false;
        semente = novaSemente();
        enviar();
      }

      elemento.addEventListener('click', (e) => {
        const botaoModo = e.target.closest('[data-modo]');
        if (botaoModo && botaoModo.dataset.modo !== modo) {
          modo = botaoModo.dataset.modo;
          elemento.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
          falar('parada', modo === 'ia' ? FALAS.comecaIA : FALAS.comecaLocal);
          novaPartida();
          return;
        }
        const botaoTime = e.target.closest('[data-time]');
        if (botaoTime) {
          if (Number(botaoTime.dataset.time) === meuTime) return;
          meuTime = Number(botaoTime.dataset.time);
          falar('ok', meuTime === 1 ? [sortear(FALAS.time) + ' ' + sortear(FALAS.euComeco)] : FALAS.time);
          novaPartida();
          return;
        }
        const botaoNivel = e.target.closest('[data-nivel]');
        if (botaoNivel) {
          if (botaoNivel.dataset.nivel === nivel) return;
          nivel = botaoNivel.dataset.nivel;
          falar(nivel === 'dificil' ? 'ok' : 'parada', FALAS.nivel[nivel]);
          novaPartida();
          return;
        }
        if (e.target.closest('[data-acao="nova"]')) {
          falar('parada', modo === 'ia' ? FALAS.novaIA : FALAS.novaLocal);
          novaPartida();
          return;
        }
        const casa = e.target.closest('[data-casa]');
        if (!casa || !ultimo) return;
        if (ultimo.resultado && ultimo.resultado.tipo !== 'andamento') { falar('pensando', FALAS.acabou); return; }
        if (casa.classList.contains('ocupada')) return;   // casa já tem escudo: não faz nada
        if (modo === 'ia' && ultimo.resultado && ultimo.resultado.vez !== nomes()[meuTime]) { falar('pensando', FALAS.naoEhTua); return; }
        jogadas.push(Number(casa.dataset.casa));
        enviar();
      });

      enviar();

      return {
        mostrar(saida) {
          const r = lerSaida(saida);
          if (!r.casas || r.times.length < 2) {
            $('[data-grade]').innerHTML = '';
            $('[data-status]').textContent = 'Não reconheci a saída do programa (o texto está na aba Saída).';
            return;
          }
          ultimo = r;
          const time = Object.fromEntries(r.times.map((x) => [x.nome, x]));
          const doSimbolo = Object.fromEntries(r.times.map((x) => [x.simbolo, x]));
          const [bahia, vitoria] = r.times;
          const contraIA = modo === 'ia';
          const eu = r.times[meuTime];
          const quem = (x) => (contraIA ? (x === eu ? 'Você' : 'A baiana') : x.nome);
          const res = r.resultado || { tipo: 'andamento', vez: bahia.nome };

          // ---- a baiana comenta o lance novo dela e o fim da partida ----
          const novos = r.jogadas.slice(lancesVistos);
          lancesVistos = r.jogadas.length;
          const lanceDaIA = novos.filter((j) => j.motivo.startsWith('IA ')).pop();
          const acabou = res.tipo !== 'andamento';
          if (acabou && !contabilizada) {
            contabilizada = true;
            if (contraIA) {
              if (res.tipo === 'empate') { placar.ia.empates++; falar('pensando', FALAS.empateIA); }
              else if (res.time === eu.nome) {
                placar.ia.voce++;
                falar('ok', nivel === 'dificil' ? FALAS.tuGanhouDificil : FALAS.tuGanhou, { fitinhas: true });
              } else { placar.ia.baiana++; falar('ok', FALAS.euGanhei, { fitinhas: true, treme: false }); }
            } else if (res.tipo === 'vitoria') {
              placar.local[res.time]++;
              comentar({ humor: 'ok', fala: r.recados[r.recados.length - 1] || `Deu ${res.time}!`, fitinhas: true });
            } else {
              placar.local.empates++;
              comentar({ humor: 'pensando', fala: r.recados[r.recados.length - 1] || 'Deu empate!' });
            }
          } else if (lanceDaIA && jogadas.length > 0 && FALA_DA_IA[lanceDaIA.motivo.slice(3)]) {
            // (o primeiro lance dela, quando ela abre de Bahia, já foi anunciado na troca de time)
            falar(lanceDaIA.motivo === 'IA bloqueou' ? 'ok' : 'parada', FALA_DA_IA[lanceDaIA.motivo.slice(3)]);
          }

          // ---- time e nível (só contra a baiana) ----
          $('[data-opcoes]').hidden = !contraIA;
          if (contraIA) {
            $('[data-opcoes]').innerHTML = `
              <div class="grupo" role="group" aria-label="Teu time"><span>Teu time:</span>
                ${r.times.map((x, i) => `<button type="button" data-time="${i}" aria-pressed="${i === meuTime}">${escudoHtml(x, 'mini', esc)}${esc(x.nome)}</button>`).join('')}
              </div>
              <div class="grupo" role="group" aria-label="Nível da baiana"><span>Nível:</span>
                ${NIVEIS.map(([n, rotulo]) => `<button type="button" data-nivel="${n}" aria-pressed="${n === nivel}">${rotulo}</button>`).join('')}
              </div>`;
            fichaSeFalhar($('[data-opcoes]'));
          }

          // ---- placar ----
          const contagem = (x) => (contraIA ? (x === eu ? placar.ia.voce : placar.ia.baiana) : placar.local[x.nome]);
          const empates = contraIA ? placar.ia.empates : placar.local.empates;
          const ladoHtml = (x, dir) => `
            <div class="lado${dir ? ' dir' : ''}" style="--cor: ${esc(x.cor)}">
              ${escudoHtml(x, 'escudo', esc)}
              <div><b>${esc(quem(x))}</b><small>${esc(contraIA ? x.nome : x.apelido)}</small></div>
            </div>`;
          $('[data-placar]').innerHTML = ladoHtml(bahia, false)
            + `<div class="gols">${contagem(bahia)} x ${contagem(vitoria)}<small>${empates} empate${empates === 1 ? '' : 's'}</small></div>`
            + ladoHtml(vitoria, true);
          fichaSeFalhar($('[data-placar]'));

          // ---- status ----
          let status;
          if (res.tipo === 'vitoria') status = contraIA ? (res.time === eu.nome ? 'Tu ganhou da baiana, arretado!' : 'A baiana ganhou dessa vez.') : `Deu ${res.time}!`;
          else if (res.tipo === 'empate') status = 'Deu velha: empate!';
          else if (contraIA) status = res.vez === eu.nome ? 'Tua vez: clica numa casa' : 'Vez da baiana...';
          else status = `Vez do ${res.vez}`;
          $('[data-status]').textContent = status;

          // ---- tabuleiro ----
          const ultimaCasa = r.jogadas.length ? r.jogadas[r.jogadas.length - 1].casa : null;
          const linha = res.tipo === 'vitoria' ? res.linha : [];
          $('[data-grade]').innerHTML = r.casas.map((s, i) => {
            const x = doSimbolo[s];
            // Casa ocupada ou partida acabada fica "travada" (sem efeito de clique),
            // mas não desativada: assim o clique ainda chega e a baiana pode avisar.
            const classes = ['casa', x ? 'ocupada' : '', x || acabou ? 'travada' : '', i === ultimaCasa ? 'ultima' : '', linha.includes(i) ? 'vence' : '']
              .filter(Boolean).join(' ');
            const rotulo = x ? `Casa ${i}: ${x.nome}` : `Casa ${i}, livre`;
            return `<button type="button" class="${classes}" data-casa="${i}" aria-label="${esc(rotulo)}"${x || acabou ? ' aria-disabled="true"' : ''}>`
              + (x ? escudoHtml(x, 'peca', esc) : `<span class="num">${i}</span>`)
              + '</button>';
          }).join('');
          fichaSeFalhar($('[data-grade]'));

          // ---- lances ----
          const quemComeca = contraIA ? (meuTime === 0 ? 'Tu começa de Bahia!' : 'A baiana começa de Bahia.') : 'O Bahia começa!';
          $('[data-lances]').innerHTML = r.jogadas.length
            ? r.jogadas.map((j) => {
              const x = time[j.time] || bahia;
              const motivo = j.motivo.startsWith('IA ') ? ` (${esc(j.motivo.slice(3))})` : '';
              return `<li><b>${esc(quem(x))}</b> na casa ${j.casa}${motivo}</li>`;
            }).join('')
            : `<li>Nenhum lance ainda. ${quemComeca}</li>`;
        },
      };
    },
  };
})();
