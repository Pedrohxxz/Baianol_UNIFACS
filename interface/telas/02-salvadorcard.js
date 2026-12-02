// ============================================================================
// TELA DO PROGRAMA 2: Um dia de busão com o SalvadorCard
// ============================================================================
// A pessoa vive o dia: escolhe pra onde vai, pega ônibus ou metrô, recarrega
// o cartão e deixa o tempo passar. Cada ação vira uma viagem na lista "dia",
// e o 02-salvadorcard.bnl roda de novo no Node.js com o dia inteiro. É ele
// que cobra a passagem, dá a integração de graça e decide quando o saldo não
// deu (o morreuai que encerra o dia). A tela só lê as linhas impressas:
//   06:50 | metrô | Pirajá -> Lapa | pagou R$ 5,60 | saldo R$ 6,40
// (Veja o combinado das telas no começo de 01-notas.js.)

(function () {
  const CABECALHO = /^SalvadorCard de (.+?) \| saldo inicial (.+)$/;
  const HORA = /^\d{1,2}:\d{2}$/;
  // Ícones de traço simples, desenhados à mão em SVG. Usam currentColor, então
  // pegam a cor do tipo de acontecimento (azul, verde, dendê ou vermelho).
  const svg = (corpo) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;
  const ICONE = {
    'ônibus': svg('<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 10h16M8 17v3M16 17v3"/><circle cx="8" cy="13.5" r=".6"/><circle cx="16" cy="13.5" r=".6"/>'),
    'metrô': svg('<rect x="5" y="3" width="14" height="14" rx="4"/><path d="M5 10h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="13.5" r=".6"/><circle cx="15" cy="13.5" r=".6"/>'),
    recarga: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>'),
  };
  const LUGARES = ['Pirajá', 'Lapa', 'Campo da Pólvora', 'Comércio', 'Liberdade', 'Paralela', 'Barra', 'Rio Vermelho', 'Pituba', 'Itapuã'];
  const INICIO_DO_DIA = 6 * 60;          // 06:00
  const DURACAO_VIAGEM = 30;             // o relógio anda isso a cada viagem
  const FIM_DO_DIA = 23 * 60 + 59;

  const formatarHora = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

  // Que tipo de acontecimento é, pela frase que o programa imprimiu.
  function tipoDoEvento(acao) {
    if (acao.startsWith('pagou')) return 'paga';
    if (acao.startsWith('integra')) return 'integra';
    if (acao.startsWith('colocou')) return 'recarga';
    return 'paleta';
  }

  function lerSaida(saida) {
    const r = { dono: null, saldoInicial: null, eventos: [], resumo: [], recados: [] };
    for (const linha of saida.split('\n').map((l) => l.trim()).filter(Boolean)) {
      const cab = linha.match(CABECALHO);
      const partes = linha.split(' | ');
      if (cab) { r.dono = cab[1]; r.saldoInicial = cab[2]; }
      else if (partes[0] === 'Resumo') r.resumo = partes.slice(1);
      else if (partes.length === 5 && HORA.test(partes[0])) {
        const [hora, tipo, trecho, acao, saldo] = partes;
        r.eventos.push({ hora, tipo, trecho, acao, saldo: saldo.replace(/^saldo /, ''), classe: tipoDoEvento(acao) });
      } else r.recados.push(linha);
    }
    return r;
  }

  window.TELAS = window.TELAS || {};
  window.TELAS['02-salvadorcard'] = {
    estilo: `
      .t-card .topo-card { display: flex; flex-wrap: wrap; gap: 14px; margin-bottom: 14px; }
      .t-card .cartao {
        flex: 1 1 240px; min-height: 160px; border-radius: 16px; padding: 16px 18px; color: #fff;
        background: linear-gradient(135deg, #2457b3 0%, #173a7a 70%);
        position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between;
        box-shadow: 0 6px 18px rgba(23, 58, 122, .25);
      }
      .t-card .cartao::after {
        content: ""; position: absolute; right: -40px; bottom: -60px; width: 170px; height: 170px; border-radius: 50%;
        background: radial-gradient(circle, rgba(214, 48, 42, .9) 0 45%, transparent 46%);
      }
      .t-card .cartao.sem-saldo { background: linear-gradient(135deg, #5b6473 0%, #343a45 70%); }
      .t-card .cartao .marca { font-weight: 800; font-size: 18px; }
      .t-card .cartao .marca span { opacity: .75; font-weight: 400; font-size: 12px; display: block; }
      .t-card .cartao .saldo small { display: block; font-size: 12px; opacity: .8; }
      .t-card .cartao .saldo b { font-size: 30px; font-variant-numeric: tabular-nums; }
      .t-card .cartao .dono { font-family: var(--mono); letter-spacing: 2px; font-size: 13px; text-transform: uppercase; position: relative; z-index: 1; }
      .t-card .controles { flex: 1 1 240px; display: grid; gap: 10px; align-content: start; }
      .t-card .relogio { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
      .t-card .relogio b.hora { font: 700 26px/1 var(--mono); font-variant-ligatures: none; }
      .t-card .relogio span { color: var(--suave); font-size: 13.5px; }
      .t-card .relogio span b { color: var(--texto); }
      .t-card .controles select { width: 100%; }
      .t-card .fileira { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .t-card .fileira > span { font-size: 12px; color: var(--suave); min-width: 52px; }
      .t-card .fileira .btn { flex: 1 1 auto; padding: 0 10px; }
      .t-card .fileira .btn.grande { height: 40px; font-size: 15px; font-weight: 600; }
      .t-card .dica { font-size: 12.5px; color: var(--verde); margin: 0; min-height: 1em; }
      .t-card .numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-bottom: 14px; }
      .t-card .numero { background: var(--editor); border: 1px solid var(--borda); border-radius: 10px; padding: 8px 12px; }
      .t-card .numero small { display: block; color: var(--suave); font-size: 12px; }
      .t-card .numero b { font-size: 17px; font-variant-numeric: tabular-nums; }
      .t-card .fim {
        display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: space-between;
        padding: 12px 14px; border-radius: 12px; margin-bottom: 14px;
        background: var(--erro-fundo); border: 1px solid var(--vermelho);
      }
      .t-card .fim b { color: var(--vermelho); }
      .t-card .cab-tempo { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
      .t-card h3 { margin: 0; font-size: 15px; }
      .t-card .cab-tempo .btn { height: 28px; font-size: 12.5px; }
      .t-card .tempo { list-style: none; margin: 0; padding: 0; position: relative; }
      .t-card .tempo::before { content: ""; position: absolute; left: 70px; top: 8px; bottom: 8px; width: 2px; background: var(--borda); }
      .t-card .tempo:has(.vazio-msg)::before { display: none; }
      .t-card .ev { display: grid; grid-template-columns: 52px 38px 1fr auto; gap: 8px; align-items: center; padding: 5px 0; position: relative; }
      .t-card .ev:first-child { animation: t-entra .3s ease; }
      @keyframes t-entra { from { opacity: 0; transform: translateY(-4px); } }
      .t-card .ev time { font-family: var(--mono); font-size: 13px; color: var(--suave); text-align: right; }
      .t-card .ev .icone {
        width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: var(--cor); z-index: 1;
        background: var(--painel); border: 2px solid var(--cor);
      }
      .t-card .ev b { display: block; font-size: 14px; font-weight: 600; }
      .t-card .ev small { color: var(--cor); font-size: 12.5px; }
      .t-card .ev .saldo-ev { font-family: var(--mono); font-size: 13px; color: var(--suave); white-space: nowrap; }
      .t-card .ev.paga { --cor: var(--azul); }
      .t-card .ev.integra { --cor: var(--verde); }
      .t-card .ev.recarga { --cor: var(--dende); }
      .t-card .ev.paleta { --cor: var(--vermelho); }
      .t-card .ev.paleta b { text-decoration: line-through; opacity: .7; }
      .t-card .recado {
        margin: 14px 0 0; padding: 10px 14px; border-radius: 10px; font-weight: 600;
        background: color-mix(in srgb, var(--dende) 14%, transparent); color: var(--dende);
      }
    `,

    montar(elemento, { esc, rodar, comentar = () => {}, sortear = (l) => l[0] }) {
      let dados, relogio, local, fimDoDia, eventosVistos, avisouMeiaNoite;
      // A mascote comenta com uma fala sorteada da lista ({saldo} etc. são trocados).
      const falar = (humor, lista, vars = {}, extra = {}) => comentar({
        humor, fala: sortear(lista).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''), ...extra,
      });
      // "R$ 5,20" -> 5.2
      const valorDe = (texto) => Number(String(texto).replace(/[^\d,]/g, '').replace(',', '.'));
      const TARIFA = 5.6;   // a mesma do 02-salvadorcard.bnl (só pro aviso de saldo baixo)

      function novoDia() {
        dados = { dono: 'Pedro', saldoInicial: 12, dia: [] };
        relogio = INICIO_DO_DIA;
        local = 'Pirajá';
        fimDoDia = false;
        eventosVistos = 0;   // quantas viagens a mascote já comentou
        avisouMeiaNoite = false;
      }
      novoDia();

      elemento.innerHTML = `
        <div class="t-card">
          <div class="topo-card">
            <div class="cartao" data-cartao>
              <div class="marca">SalvadorCard<span>cartão de transporte</span></div>
              <div class="saldo"><small>saldo</small><b data-saldo>—</b></div>
              <div class="dono" data-dono></div>
            </div>
            <div class="controles">
              <div class="relogio"><b class="hora" data-hora></b><span>Você está em <b data-local></b></span></div>
              <label>Pra onde? <select data-destino></select></label>
              <div class="fileira">
                <button type="button" class="btn grande" data-acao="viagem" data-tipo="ônibus">Pegar ônibus</button>
                <button type="button" class="btn grande" data-acao="viagem" data-tipo="metrô">Pegar metrô</button>
              </div>
              <div class="fileira"><span>Recarga</span>
                <button type="button" class="btn" data-acao="recarga" data-valor="5">+ R$ 5</button>
                <button type="button" class="btn" data-acao="recarga" data-valor="10">+ R$ 10</button>
                <button type="button" class="btn" data-acao="recarga" data-valor="20">+ R$ 20</button>
              </div>
              <div class="fileira"><span>Esperar</span>
                <button type="button" class="btn" data-acao="esperar" data-min="30">+30 min</button>
                <button type="button" class="btn" data-acao="esperar" data-min="120">+2 h</button>
                <button type="button" class="btn" data-acao="esperar" data-min="240">+4 h</button>
              </div>
              <p class="dica" data-dica></p>
            </div>
          </div>
          <div class="fim" data-fim hidden>
            <span><b>Foi na paleta!</b> O saldo não deu e o dia acabou.</span>
            <button type="button" class="btn pri" data-acao="novo">Começar outro dia</button>
          </div>
          <div class="numeros" data-numeros></div>
          <div class="cab-tempo"><h3>Viagens de hoje</h3><button type="button" class="btn" data-acao="novo">Recomeçar o dia</button></div>
          <ol class="tempo" data-tempo></ol>
          <div data-recados></div>
        </div>`;

      const $ = (s) => elemento.querySelector(s);

      // Relógio, lugar e botões: isso é só da tela, não precisa rodar o programa.
      function atualizarControles() {
        $('[data-hora]').textContent = formatarHora(relogio);
        $('[data-local]').textContent = local;
        const destino = $('[data-destino]');
        const escolhido = destino.value;
        destino.innerHTML = LUGARES.filter((l) => l !== local)
          .map((l) => `<option${l === escolhido ? ' selected' : ''}>${esc(l)}</option>`).join('');
        const meiaNoite = relogio > FIM_DO_DIA;
        const acabou = fimDoDia || meiaNoite;
        elemento.querySelectorAll('[data-acao="viagem"], [data-acao="recarga"], [data-acao="esperar"]')
          .forEach((b) => { b.disabled = acabou; });
        destino.disabled = acabou;
        if (meiaNoite && !fimDoDia) $('[data-dica]').textContent = 'Passou da meia-noite: o busão parou. Clique em "Recomeçar o dia".';
        if (meiaNoite) $('[data-hora]').textContent = '00:00';
        if (meiaNoite && !fimDoDia && !avisouMeiaNoite) {
          avisouMeiaNoite = true;
          falar('pensando', ['Passou da meia-noite! O busão recolheu, meu rei.', 'Meia-noite, véi! Agora só amanhã. Recomeça o dia aí.']);
        }
      }

      elemento.addEventListener('click', (e) => {
        const botao = e.target.closest('[data-acao]');
        if (!botao || botao.disabled) return;
        const acao = botao.dataset.acao;
        const hora = formatarHora(relogio);

        if (acao === 'esperar') {
          relogio = Math.min(relogio + Number(botao.dataset.min), FIM_DO_DIA + 1);
          atualizarControles();
          return;
        }
        if (acao === 'novo') {
          novoDia();
          falar('parada', ['Dia novo, cartão com R$ 12,00. Bora!', 'Recomeçou! Seis da manhã em Pirajá, meu rei.']);
        }
        if (acao === 'viagem') {
          const destino = $('[data-destino]').value;
          dados.dia.push({ hora, tipo: botao.dataset.tipo, trecho: `${local} -> ${destino}` });
          local = destino;
          relogio += DURACAO_VIAGEM;
        }
        if (acao === 'recarga') {
          dados.dia.push({ hora, tipo: 'recarga', trecho: `Posto de ${local}`, valor: Number(botao.dataset.valor) });
          relogio += 5;
        }
        atualizarControles();
        rodar(dados);
      });

      atualizarControles();
      rodar(dados);

      return {
        mostrar(saida) {
          const r = lerSaida(saida);
          const ultimo = r.eventos[r.eventos.length - 1];
          const saldo = ultimo ? ultimo.saldo : (r.saldoInicial || '—');
          fimDoDia = !!ultimo && ultimo.classe === 'paleta';

          // A mascote comenta o que acabou de acontecer (o programa decidiu, ela só fala).
          if (ultimo && r.eventos.length > eventosVistos) {
            const vars = { saldo: ultimo.saldo, tipo: ultimo.tipo };
            if (ultimo.classe === 'paleta') {
              falar('erro', ['Foi na paleta, véi! O saldo não deu pra passagem.', 'Lá ele! Sem saldo, o jeito é ir a pé. Fim do dia.'], vars,
                { treme: false, detalhe: 'Recomeça o dia e recarrega antes, visse?' });
            } else if (ultimo.classe === 'integra') {
              falar('ok', ['Integração de graça! Aproveitou bem, painho.', 'Pegou a integração! Essa saiu na faixa.'], vars);
            } else if (ultimo.classe === 'recarga') {
              falar('parada', ['Recarregou! Agora o cartão tem {saldo}.', 'Dinheiro no cartão! Saldo: {saldo}.'], vars);
            } else if (ultimo.classe === 'paga' && valorDe(ultimo.saldo) < TARIFA) {
              falar('pensando', ['Ó o saldo, véi! Só {saldo}. Não dá outra passagem: recarrega!', 'Saldo baixo: {saldo}. Se avexe e recarrega, meu rei.'], vars);
            } else if (ultimo.classe === 'paga' && r.eventos.filter((e) => e.classe === 'paga').length === 1) {
              falar('parada', ['Primeira passagem do dia! Agora tu tem 2 horas de integração.', 'Pagou o {tipo}! Na próxima em até 2 horas, a integração é de graça.'], vars);
            }
          }
          eventosVistos = r.eventos.length;

          $('[data-saldo]').textContent = saldo;
          $('[data-dono]').textContent = r.dono || '';
          $('[data-cartao]').classList.toggle('sem-saldo', fimDoDia);
          $('[data-fim]').hidden = !fimDoDia;

          // Dica da integração: a última passagem paga ainda não usou a dela?
          // (Mesma regra que está escrita no comentário do 02-salvadorcard.bnl: 2 horas.)
          let dica = '';
          for (let i = r.eventos.length - 1; i >= 0; i--) {
            const ev = r.eventos[i];
            if (ev.classe === 'integra') break;
            if (ev.classe === 'paga') {
              const [h, m] = ev.hora.split(':').map(Number);
              const ate = h * 60 + m + 120;
              if (relogio <= ate && !fimDoDia) dica = `Integração liberada: embarcando até ${formatarHora(ate)}, a próxima sai de graça.`;
              break;
            }
          }
          $('[data-dica]').textContent = dica;

          // "3 pagas" -> 3 / pagas;  "gastou R$ 16,80" -> R$ 16,80 / gastou
          $('[data-numeros]').innerHTML = r.resumo.map((p) => {
            const primeira = p.slice(0, p.indexOf(' ')), resto = p.slice(p.indexOf(' ') + 1);
            const [valor, rotulo] = /^\d/.test(p) ? [primeira, resto] : [resto, primeira];
            return `<div class="numero"><small>${esc(rotulo)}</small><b>${esc(valor)}</b></div>`;
          }).join('');

          // Mais nova em cima, pra ver na hora o que acabou de acontecer.
          $('[data-tempo]').innerHTML = r.eventos.length
            ? r.eventos.slice().reverse().map((ev) => `
              <li class="ev ${ev.classe}">
                <time>${esc(ev.hora)}</time>
                <span class="icone" title="${esc(ev.tipo)}">${ICONE[ev.tipo] || '•'}</span>
                <div><b>${esc(ev.trecho.replace(/->/g, '→'))}</b><small>${esc(ev.tipo)} · ${esc(ev.acao)}</small></div>
                <span class="saldo-ev">${esc(ev.saldo)}</span>
              </li>`).join('')
            : '<li class="vazio-msg">Nenhuma viagem ainda. Escolha o destino e pegue um ônibus ou o metrô.</li>';

          $('[data-recados]').innerHTML = r.recados.map((t) => `<p class="recado">${esc(t)}</p>`).join('');
          atualizarControles();
        },
      };
    },
  };
})();
