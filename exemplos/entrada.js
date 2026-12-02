// ============================================================================
// ENTRADA DOS PROGRAMAS DE EXEMPLO
// ============================================================================
// Ponte entre a interface visual e os programas Baianol#. Uso no .bnl:
//
//   traga entrada de "./entrada.js";
//   mísera alunos = entrada([ ...dados de exemplo... ]);
//
// - Pela linha de comando, entrada(...) devolve os próprios dados de exemplo.
// - Pela interface visual, devolve os dados que a pessoa preencheu na tela.
//   O servidor (interface/servidor.js) manda esses dados em JSON na variável
//   de ambiente BAIANOL_ENTRADA, e o programa roda de novo a cada ação.
//
// Assim toda a lógica (médias, saldo, pedido...) continua no código Baianol#,
// rodando no Node.js; a tela só junta os dados e mostra o resultado.

module.exports = function entrada(padrao) {
  const texto = process.env.BAIANOL_ENTRADA;
  if (!texto) return padrao;
  try {
    return JSON.parse(texto);
  } catch (e) {
    // Não deveria acontecer (o servidor sempre manda JSON válido), mas se
    // acontecer o programa avisa e segue com os dados de exemplo.
    console.error(`Oxe! BAIANOL_ENTRADA não é um JSON válido (${e.message}). Usando os dados de exemplo.`);
    return padrao;
  }
};
