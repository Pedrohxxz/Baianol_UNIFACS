const entrada = require("./entrada.js");
function media(notas) {
  let soma = 0;
  let i = 0;
  while (i < notas.length) {
    soma += notas[i];
    i++;
  }
  return soma / notas.length;
}
function situacao(m) {
  if (m >= 7) {
    return "Aprovado, tá rebocado!";
  } else if (m >= 4) {
    return "Final... se assunte!";
  } else {
    return "Reprovado, aí fedeu";
  }
}
const alunos = entrada([{
  nome: "Pedro",
  notas: [8, 9.5, 7]
}, {
  nome: "Mainha",
  notas: [6, 5, 4.5]
}, {
  nome: "Lá ele",
  notas: [2, 3, 1]
}]);
let k = 0;
while (k < alunos.length) {
  const aluno = alunos[k];
  const m = media(aluno.notas);
  console.log(aluno.nome + ": média " + m.toFixed(1) + " -> " + situacao(m));
  k++;
}
