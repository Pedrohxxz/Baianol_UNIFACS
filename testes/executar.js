// ============================================================================
// EXECUTOR DOS TESTES  (npm test)
// ============================================================================
// Um executor de testes bem pequeno, feito à mão (zero dependências, como o
// resto do projeto). Ele procura os arquivos "*.teste.js" desta pasta, roda
// cada teste e mostra ✓ ou ✗. Se algum falhar, termina com código 1.
//
// Cada arquivo de teste exporta uma função que recebe "teste(nome, fn)":
//
//   module.exports = (teste) => {
//     teste('soma dá certo', () => { assert.strictEqual(1 + 1, 2); });
//   };
//
// Pra rodar só uma parte:  npm test -- semantico   (filtra pelo nome)

const fs = require('fs');
const path = require('path');

const filtro = process.argv[2];
const arquivos = fs.readdirSync(__dirname).filter((n) => n.endsWith('.teste.js')).sort();

(async () => {
  let passaram = 0;
  const falharam = [];
  const inicio = Date.now();

  for (const arquivo of arquivos) {
    const lista = [];
    require(path.join(__dirname, arquivo))((nome, fn) => lista.push({ nome, fn }));
    const escolhidos = lista.filter((t) => !filtro || `${arquivo} ${t.nome}`.includes(filtro));
    if (!escolhidos.length) continue;
    console.log(`\n${arquivo}`);
    for (const t of escolhidos) {
      try {
        await t.fn();
        passaram++;
        console.log(`  ✓ ${t.nome}`);
      } catch (e) {
        falharam.push({ arquivo, nome: t.nome });
        console.log(`  ✗ ${t.nome}`);
        console.log(`      ${String(e && e.message).split('\n').join('\n      ')}`);
      }
    }
  }

  const tempo = ((Date.now() - inicio) / 1000).toFixed(1);
  console.log(`\n${passaram} passaram, ${falharam.length} falharam (${tempo} s)`);
  if (falharam.length) {
    console.log('\nFalharam:');
    for (const f of falharam) console.log(`  ${f.arquivo} › ${f.nome}`);
    process.exit(1);
  }
  console.log('Tá rebocado!');
})();
