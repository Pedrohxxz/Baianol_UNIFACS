// ============================================================================
// TELA DO PROGRAMA 1: Boletim da UNIFACS
// ============================================================================
// Toda tela segue o mesmo combinado com a página (interface/index.html):
//
//   window.TELAS['<nome do exemplo>'] = {
//     estilo: '...CSS da tela...',
//     montar(elemento, ajuda) {
//       // desenha os campos e botões dentro de "elemento" e, a cada ação,
//       // chama ajuda.rodar(dados): o programa .bnl roda de novo no Node.js,
//       // recebendo esses dados pelo exemplos/entrada.js
//       return { mostrar(saida) { ...desenha o que o programa imprimiu... } };
//     },
//   };
//
// Aqui a pessoa lança alunos e notas. Quem calcula a média e decide se o aluno
// passou é o 01-notas.bnl (funções media e situacao); a tela só lê as linhas
//   "Pedro: média 8.2 -> Aprovado, brocou sacana!"
// e transforma cada uma num cartão.

(function () {
  const LINHA = /^(.+): média ([\d.]+) -> ([^,.]+)[,.]*\s*(.*)$/;

  // Os mesmos alunos de exemplo que estão no 01-notas.bnl
  const EXEMPLO = [
    { nome: 'Pedro', notas: [8, 9.5, 7] },
    { nome: 'Mainha', notas: [6, 5, 4.5] },
    { nome: 'Felipe', notas: [2, 3, 1] },
  ];

  // Classifica pela primeira palavra que o programa imprimiu: "Aprovado..." e
  // "Reprovado..." são os extremos; qualquer outra coisa ("Pegou recu",
  // "Final"...) é o meio-termo. Assim a tela não quebra se a equipe mudar o
  // texto das situações no 01-notas.bnl.
  const tipoDaSituacao = (s) => (/^aprovad/i.test(s) ? 'aprovado' : /^reprovad/i.test(s) ? 'reprovado' : 'meio');
  const corDaSituacao = (s) => ({ aprovado: 'var(--verde)', meio: 'var(--dende)', reprovado: 'var(--vermelho)' })[tipoDaSituacao(s)];

  window.TELAS = window.TELAS || {};
  window.TELAS['01-notas'] = {
    estilo: `
      .t-boletim .form .nome { flex: 1 1 150px; }
      .t-boletim .form .nota input { width: 72px; }
      .t-boletim .cab { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
      .t-boletim h2 { margin: 0; font-size: 20px; }
      .t-boletim .cab p { margin: 2px 0 0; color: var(--suave); font-size: 13.5px; }
      .t-boletim .cab .acoes { display: flex; gap: 6px; }
      .t-boletim .cab .btn { height: 30px; font-size: 13px; }
      .t-boletim .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
      .t-boletim .aluno {
        background: var(--editor); border: 1px solid var(--borda); border-top: 4px solid var(--cor);
        border-radius: 12px; padding: 12px 12px 14px 14px; animation: t-entra .25s ease;
      }
      @keyframes t-entra { from { opacity: 0; transform: translateY(4px); } }
      .t-boletim .quem { display: flex; align-items: center; gap: 10px; font-weight: 600; }
      .t-boletim .quem .btn-x { margin-left: auto; }
      .t-boletim .avatar {
        width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; flex: none;
        background: color-mix(in srgb, var(--cor) 18%, transparent); color: var(--cor); font-weight: 700;
      }
      .t-boletim .media { font-size: 34px; font-weight: 700; margin: 8px 0 6px; font-variant-numeric: tabular-nums; }
      .t-boletim .media small { font-size: 14px; color: var(--suave); font-weight: 400; }
      .t-boletim .barra { height: 6px; border-radius: 99px; background: var(--fundo); overflow: hidden; }
      .t-boletim .barra i { display: block; height: 100%; background: var(--cor); border-radius: 99px; transition: width .3s; }
      .t-boletim .situacao { margin-top: 10px; font-size: 13.5px; }
      .t-boletim .situacao b { color: var(--cor); }
      .t-boletim .situacao span { color: var(--suave); }
    `,

    montar(elemento, { esc, rodar, comentar = () => {}, sortear = (l) => l[0] }) {
      // A mascote comenta com uma fala sorteada da lista ({nome} e {m} são trocados).
      const falar = (humor, lista, vars = {}, extra = {}) => comentar({
        humor, fala: sortear(lista).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''), ...extra,
      });
      let alunos = structuredClone(EXEMPLO);
      let ultimoLancado = null;   // o aluno que acabou de entrar (pra mascote comentar)

      elemento.innerHTML = `
        <div class="t-boletim">
          <form class="form" autocomplete="off">
            <label class="nome">Aluno <input name="nome" type="text" placeholder="Ex.: Painho" maxlength="30" required></label>
            <label class="nota">Nota 1 <input name="n1" type="number" min="0" max="10" step="0.1" required></label>
            <label class="nota">Nota 2 <input name="n2" type="number" min="0" max="10" step="0.1"></label>
            <label class="nota">Nota 3 <input name="n3" type="number" min="0" max="10" step="0.1"></label>
            <button class="btn pri">Lançar notas</button>
          </form>
          <div class="cab">
            <div><h2>Boletim UNIFACS</h2><p data-resumo>Calculando…</p></div>
            <div class="acoes">
              <button type="button" class="btn" data-acao="exemplo">Turma de exemplo</button>
              <button type="button" class="btn" data-acao="limpar">Limpar turma</button>
            </div>
          </div>
          <div class="grade" data-grade></div>
        </div>`;

      const form = elemento.querySelector('form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const campos = new FormData(form);
        const nome = String(campos.get('nome') || '').trim();
        const notas = ['n1', 'n2', 'n3'].map((k) => campos.get(k)).filter((v) => v !== '' && v !== null).map(Number);
        // O navegador já barra campo vazio e nota fora de 0 a 10; isto pega o
        // que sobra (um nome só de espaços, por exemplo).
        if (!nome || !notas.length || notas.some((n) => !Number.isFinite(n) || n < 0 || n > 10)) {
          form.elements.nome.focus();
          return;
        }
        alunos.push({ nome, notas });
        ultimoLancado = nome;
        form.reset();
        form.elements.nome.focus();
        rodar(alunos);
      });

      elemento.addEventListener('click', (e) => {
        const botao = e.target.closest('[data-acao]');
        if (!botao) return;
        if (botao.dataset.acao === 'tirar') {
          const [saiu] = alunos.splice(Number(botao.dataset.i), 1);
          if (saiu) falar('pensando', ['Tirou {nome} da turma. Trancou a matrícula, foi?', '{nome} saiu da lista. Foi pro baba, foi?'], { nome: saiu.nome });
        }
        if (botao.dataset.acao === 'exemplo') {
          alunos = structuredClone(EXEMPLO);
          falar('parada', ['Voltou a turma de exemplo: Pedro, Mainha e Felipe.']);
        }
        if (botao.dataset.acao === 'limpar') {
          alunos = [];
          falar('pensando', ['Turma vazia! Cadê os alunos, professor?', 'Limpou tudo! Agora lança a turma do zero.']);
        }
        rodar(alunos);
      });

      rodar(alunos);

      return {
        mostrar(saida) {
          // Cada linha impressa é um aluno, na mesma ordem da lista que foi mandada.
          const resultado = saida.split('\n')
            .map((l) => l.trim().match(LINHA))
            .filter(Boolean)
            .map((m) => ({ nome: m[1], media: Number(m[2]), situacao: m[3].trim(), comentario: m[4] }));

          // A mascote comenta o resultado de quem acabou de ser lançado
          // (a situação quem decide é o programa Baianol#, a tela só repassa).
          const novo = ultimoLancado && resultado.slice().reverse().find((a) => a.nome === ultimoLancado);
          ultimoLancado = null;
          if (novo) {
            const vars = { nome: novo.nome, m: novo.media.toFixed(1).replace('.', ',') };
            if (novo.media >= 10) falar('ok', ['Média 10?! {nome} é pra quadro de honra, meu rei!'], vars, { fitinhas: true });
            else if (tipoDaSituacao(novo.situacao) === 'aprovado') falar('ok', ['Passou, {nome}! Média {m}, brocou!', 'Brocou, {nome}! {m} de média, pode comemorar.'], vars, { fitinhas: true });
            else if (tipoDaSituacao(novo.situacao) === 'meio') falar('pensando', ['Vixe, {nome} pegou recu com {m}... se ligue!', '{nome} ficou com {m}. Recuperação! Bora estudar, visse?'], vars);
            else falar('erro', ['Barreou pra {nome}: média {m}. Semestre que vem tem mais!', 'Lá ele! {nome} ficou com {m}. Força, que dá pra recuperar.'], vars, { treme: false, some: true });
          }

          const aprovados = resultado.filter((a) => tipoDaSituacao(a.situacao) === 'aprovado').length;
          const mediaTurma = resultado.reduce((s, a) => s + a.media, 0) / (resultado.length || 1);
          elemento.querySelector('[data-resumo]').textContent = resultado.length
            ? `${resultado.length} aluno${resultado.length === 1 ? '' : 's'} · média da turma ${mediaTurma.toFixed(1)} · ${aprovados} aprovado${aprovados === 1 ? '' : 's'}`
            : 'Turma vazia';

          elemento.querySelector('[data-grade]').innerHTML = resultado.length
            ? resultado.map((a, i) => `
              <article class="aluno" style="--cor: ${corDaSituacao(a.situacao)}">
                <div class="quem">
                  <span class="avatar">${esc(a.nome.charAt(0).toUpperCase())}</span>${esc(a.nome)}
                  <button type="button" class="btn-x" data-acao="tirar" data-i="${i}" title="Tirar ${esc(a.nome)} da turma">×</button>
                </div>
                <div class="media">${esc(a.media.toFixed(1))} <small>/ 10</small></div>
                <div class="barra"><i style="width: ${Math.max(0, Math.min(100, a.media * 10))}%"></i></div>
                <div class="situacao"><b>${esc(a.situacao)}</b> <span>${esc(a.comentario)}</span></div>
              </article>`).join('')
            : '<p class="vazio-msg">Nenhum aluno ainda. Lance as notas no formulário acima.</p>';
          // Se o programa foi editado e imprimiu um número diferente de alunos,
          // o × de cada cartão pode não bater com a lista: avisa.
          if (resultado.length !== alunos.length) {
            elemento.querySelector('[data-grade]').insertAdjacentHTML('afterbegin',
              `<p class="tela-erro" style="grid-column: 1 / -1">A tela mandou ${alunos.length} aluno(s) e o programa imprimiu ${resultado.length}. Confira o código ou clique em "Turma de exemplo".</p>`);
          }
        },
      };
    },
  };
})();
