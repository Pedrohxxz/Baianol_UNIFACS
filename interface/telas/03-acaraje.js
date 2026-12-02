// ============================================================================
// TELA DO PROGRAMA 3: Pedido na barraca de acarajé
// ============================================================================
// A pessoa monta o pedido clicando no cardápio (+ e −), pode pedir algo que
// não tem e muda o nome do cliente. A cada mudança, o 03-acaraje.bnl roda de
// novo no Node.js: ele lê o cardápio do cardapio.bjson, confere cada item,
// calcula os subtotais e o total. A tela só lê o que ele imprimiu:
//   Cardápio | Acarajé | R$ 12 | apimentado     -> os botões do cardápio
//   Oxe! Não tem Moqueca no cardápio.           -> os recados
//   [{"nome":"Acarajé","qtd":2,"subtotal":24}]  -> a comanda
// (Veja o combinado das telas no começo de 01-notas.js.)

(function () {
  const BARRACA = /^Barraca: (.+?) - (.+)$/;
  const CLIENTE = /^Pedido de (.+):$/;
  const TOTAL = /^Total: R\$ ([\d.,]+)$/;
  const FALTOU = /^Oxe! Não tem (.+) no cardápio\.$/;

  // O mesmo pedido de exemplo que está no 03-acaraje.bnl
  const EXEMPLO = {
    cliente: 'Pedro',
    itens: [{ nome: 'Acarajé', qtd: 2 }, { nome: 'Guaraná', qtd: 1 }, { nome: 'Moqueca', qtd: 1 }],
  };

  function lerSaida(saida) {
    const r = { barraca: null, bairro: '', cliente: null, cardapio: [], itens: [], total: 0, faltou: [], recados: [], fechada: false };
    for (const linha of saida.split('\n').map((l) => l.trim()).filter(Boolean)) {
      let m;
      const partes = linha.split(' | ');
      if ((m = linha.match(BARRACA))) { r.barraca = m[1]; r.bairro = m[2]; }
      else if (partes[0] === 'Cardápio' && partes.length === 4) {
        r.cardapio.push({ nome: partes[1], preco: Number(partes[2].replace(/[^\d.,]/g, '').replace(',', '.')), apimentado: partes[3] === 'apimentado' });
      }
      else if ((m = linha.match(CLIENTE))) r.cliente = m[1];
      else if ((m = linha.match(TOTAL))) r.total = Number(m[1].replace(',', '.'));
      else if ((m = linha.match(FALTOU))) r.faltou.push(m[1]);
      else if (linha.startsWith('[')) { try { r.itens = JSON.parse(linha); } catch (e) { /* não era JSON */ } }
      else if (linha.startsWith('Fechou')) r.fechada = true;
      else if (!/^\d+x /.test(linha)) r.recados.push(linha);
    }
    return r;
  }

  window.TELAS = window.TELAS || {};
  window.TELAS['03-acaraje'] = {
    estilo: `
      .t-comanda .form .cliente { flex: 1 1 130px; }
      .t-comanda .form .outra { flex: 2 1 160px; }
      .t-comanda h3 { margin: 0 0 8px; font-size: 15px; }
      .t-comanda .menu { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin-bottom: 18px; }
      .t-comanda .prato {
        border: 1px solid var(--borda); border-radius: 12px; padding: 12px; background: var(--editor);
        display: grid; gap: 8px; transition: border-color .2s, background .2s;
      }
      .t-comanda .prato.no-pedido { border-color: var(--dende); background: color-mix(in srgb, var(--dende) 8%, var(--editor)); }
      .t-comanda .prato b { font-size: 15px; }
      .t-comanda .prato small { color: var(--suave); font-size: 12.5px; }
      .t-comanda .qtd { display: flex; align-items: center; justify-content: space-between; }
      .t-comanda .qtd .btn { width: 34px; padding: 0; font-size: 18px; font-weight: 700; }
      .t-comanda .qtd output { font: 700 18px var(--mono); min-width: 2ch; text-align: center; }
      .t-comanda .baixo { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
      .t-comanda .papel {
        flex: 0 1 320px; background: #fffaf0; color: #2b2520; border-radius: 6px; padding: 18px 20px 24px;
        font-family: var(--mono); font-size: 13.5px; box-shadow: 0 6px 20px rgba(0, 0, 0, .18);
        border-top: 6px solid #c96a0c; position: relative; font-variant-ligatures: none;
      }
      .t-comanda .papel::after {
        content: ""; position: absolute; left: 0; right: 0; bottom: -8px; height: 8px;
        background: radial-gradient(circle at 6px 0, #fffaf0 6px, transparent 6.5px) 0 0 / 12px 8px repeat-x;
      }
      .t-comanda .cab { text-align: center; padding-bottom: 12px; border-bottom: 1px dashed #b9ad98; }
      .t-comanda .cab b { display: block; font-size: 17px; font-family: system-ui, sans-serif; }
      .t-comanda .cab small, .t-comanda .cliente-papel, .t-comanda .obrigado { color: #7a6f60; }
      .t-comanda .cliente-papel { margin: 12px 0 8px; }
      .t-comanda table { width: 100%; border-collapse: collapse; }
      .t-comanda td { padding: 5px 0; border: 0; color: #2b2520; }
      .t-comanda td.q { width: 36px; color: #c96a0c; font-weight: 700; }
      .t-comanda td.v { text-align: right; white-space: nowrap; }
      .t-comanda td small { display: block; color: #8b8070; font-size: 11.5px; }
      .t-comanda .total { display: flex; justify-content: space-between; margin-top: 10px; padding-top: 12px; border-top: 1px dashed #b9ad98; font-size: 16px; font-weight: 700; }
      .t-comanda .obrigado { text-align: center; margin-top: 16px; font-size: 12px; }
      .t-comanda .vazia { color: #8b8070; text-align: center; padding: 10px 0; }
      .t-comanda .avisos { flex: 1 1 180px; list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .t-comanda .avisos li { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 10px; font-size: 13.5px; border: 1px solid var(--borda); background: var(--editor); }
      .t-comanda .avisos li.ruim { border-color: var(--vermelho); background: var(--erro-fundo); }
      .t-comanda .avisos li .btn { margin-left: auto; height: 28px; font-size: 12.5px; }
    `,

    montar(elemento, { esc, dinheiro, rodar, comentar = () => {}, sortear = (l) => l[0] }) {
      const dados = structuredClone(EXEMPLO);
      let cardapio = [];  // o último cardápio que o programa imprimiu
      let faltaramAntes = null;  // itens que não tinham na execução anterior (null = primeira)
      let avisouPimenta = false;
      // A mascote comenta com uma fala sorteada da lista ({item}, {nome}... são trocados).
      const falar = (humor, lista, vars = {}, extra = {}) => comentar({
        humor, fala: sortear(lista).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''), ...extra,
      });
      const totalDeItens = () => dados.itens.reduce((s, it) => s + it.qtd, 0);

      // "ABARÁ", "abara" e "Abará" viram a mesma coisa: sem acento e em minúsculas.
      const normalizar = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

      // Muda a quantidade de um item no pedido (some da lista quando chega a zero).
      function mudar(nome, delta) {
        const antes = totalDeItens();
        let item = dados.itens.find((it) => normalizar(it.nome) === normalizar(nome));
        if (!item) { item = { nome, qtd: 0 }; dados.itens.push(item); }
        item.qtd += delta;
        if (item.qtd <= 0) dados.itens.splice(dados.itens.indexOf(item), 1);
        comentarMudanca(item, delta, antes);
        rodar(dados);
      }

      // A mascote comenta os momentos do pedido (item fora do cardápio ela comenta
      // depois, em mostrar(), porque quem decide isso é o programa).
      function comentarMudanca(item, delta, antes) {
        const doCardapio = cardapio.find((p) => normalizar(p.nome) === normalizar(item.nome));
        const vars = { item: item.nome };
        if (delta > 0 && antes === 0 && doCardapio) {
          falar('ok', ['Primeiro pedido na comanda! Tá saindo quentinho.', 'Boa escolha! {item} saindo do tabuleiro.'], vars);
        } else if (delta > 0 && item.qtd === 5) {
          falar('pensando', ['{item} pela quinta vez? Tá com fome, hein, meu rei!', 'Oxe, cinco de {item}! Vai dividir com a turma, foi?'], vars);
        } else if (delta > 0 && doCardapio && doCardapio.apimentado && !avisouPimenta) {
          avisouPimenta = true;
          falar('pensando', ['Quer com pimenta? Cuidado que é da braba, viu?', '{item} apimentado! Bota um guaraná do lado, visse?'], vars);
        } else if (delta < 0 && antes > 0 && totalDeItens() === 0) {
          falar('pensando', ['Comanda vazia. Desistiu, foi?', 'Tirou tudo! Vai só olhar o tabuleiro, meu rei?']);
        }
      }

      elemento.innerHTML = `
        <div class="t-comanda">
          <form class="form" autocomplete="off">
            <label class="cliente">Cliente <input name="cliente" type="text" maxlength="30" value="${esc(dados.cliente)}"></label>
            <label class="outra">Pedir outra coisa <input name="outra" type="text" maxlength="30" placeholder="Ex.: Moqueca, Vatapá…"></label>
            <button class="btn">Pedir</button>
          </form>
          <h3>Cardápio</h3>
          <div class="menu" data-menu></div>
          <div class="baixo">
            <div class="papel" data-papel></div>
            <ul class="avisos" data-avisos></ul>
          </div>
        </div>`;

      const form = elemento.querySelector('form');
      form.elements.cliente.addEventListener('change', () => {
        dados.cliente = form.elements.cliente.value.trim() || 'Cliente';
        falar('parada', ['Prazer, {nome}! Já anotei na comanda.', 'Ô {nome}, chega mais na barraca!'], { nome: dados.cliente });
        rodar(dados);
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const outra = form.elements.outra.value.trim();
        // Se o que foi digitado é um item do cardápio (mesmo com outra caixa ou
        // sem acento), usa o nome oficial, pra somar no mesmo contador.
        const doCardapio = cardapio.find((p) => normalizar(p.nome) === normalizar(outra));
        if (outra) mudar(doCardapio ? doCardapio.nome : outra, 1);
        form.elements.outra.value = '';
      });
      elemento.addEventListener('click', (e) => {
        const botao = e.target.closest('[data-acao]');
        if (!botao) return;
        const nome = botao.dataset.nome;
        if (botao.dataset.acao === 'mais') mudar(nome, 1);
        if (botao.dataset.acao === 'menos') mudar(nome, -1);
        if (botao.dataset.acao === 'tirar') mudar(nome, -Infinity);
      });

      rodar(dados);

      return {
        mostrar(saida) {
          const r = lerSaida(saida);
          cardapio = r.cardapio;

          // Pediu algo que não tem: a mascote reclama (só da novidade, não toda vez).
          const novaFalta = faltaramAntes && r.faltou.find((n) => !faltaramAntes.includes(n));
          if (novaFalta) {
            falar('erro', ['Oxe! {item} aqui não tem não, meu rei.', '{item}? Isso é em outra barraca, véi.', 'Tem {item} não, painho. Mas o acarajé tá uma beleza!'],
              { item: novaFalta }, { treme: false, detalhe: 'Na barraca só sai o que tá no cardápio' });
          }
          faltaramAntes = r.faltou;
          const qtdNoPedido = (nome) => (dados.itens.find((it) => normalizar(it.nome) === normalizar(nome)) || { qtd: 0 }).qtd;

          elemento.querySelector('[data-menu]').innerHTML = r.fechada
            ? '<p class="vazio-msg">A barraca está fechada hoje (veja "aberta" no cardapio.bjson).</p>'
            : r.cardapio.map((p) => {
              const qtd = qtdNoPedido(p.nome);
              return `
                <div class="prato${qtd ? ' no-pedido' : ''}">
                  <div><b>${esc(p.nome)}</b> ${p.apimentado ? '🌶️' : ''}<br><small>${dinheiro(p.preco)}${p.apimentado ? ' · apimentado' : ''}</small></div>
                  <div class="qtd">
                    <button type="button" class="btn" data-acao="menos" data-nome="${esc(p.nome)}" ${qtd ? '' : 'disabled'} aria-label="Menos ${esc(p.nome)}">−</button>
                    <output>${qtd}</output>
                    <button type="button" class="btn" data-acao="mais" data-nome="${esc(p.nome)}" aria-label="Mais ${esc(p.nome)}">+</button>
                  </div>
                </div>`;
            }).join('');

          const linhas = r.itens.map((it) => `
            <tr>
              <td class="q">${esc(it.qtd)}x</td>
              <td>${esc(it.nome)}<small>${dinheiro(it.subtotal / it.qtd)} cada</small></td>
              <td class="v">${dinheiro(it.subtotal)}</td>
            </tr>`).join('');
          elemento.querySelector('[data-papel]').innerHTML = `
            <div class="cab"><b>${esc(r.barraca || 'Barraca')}</b><small>${esc(r.bairro)}</small></div>
            ${r.fechada ? '<p class="vazia">Fechou, meu rei. Volte amanhã!</p>' : `
              <div class="cliente-papel">Comanda de ${esc(r.cliente || dados.cliente)}</div>
              ${r.itens.length ? `<table>${linhas}</table>` : '<p class="vazia">Nada pedido ainda. Clique no + do cardápio.</p>'}
              <div class="total"><span>Total</span><span>${dinheiro(r.total)}</span></div>
              <div class="obrigado">Obrigado, meu rei! Volte sempre.</div>`}`;

          elemento.querySelector('[data-avisos]').innerHTML =
            r.faltou.map((nome) => `<li class="ruim">Oxe! Não tem ${esc(nome)} no cardápio.
              <button type="button" class="btn" data-acao="tirar" data-nome="${esc(nome)}">Tirar do pedido</button></li>`).join('')
            + r.recados.map((t) => `<li>${esc(t)}</li>`).join('');
        },
      };
    },
  };
})();
