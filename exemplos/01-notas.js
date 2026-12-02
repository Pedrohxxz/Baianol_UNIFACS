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
    return "Aprovado, brocou sacana!";
  } else if (m >= 4) {
    return "Pegou recu, se ligue";
  } else {
    return "Reprovado, barreou aí viu";
  }
}
const alunos = entrada([{
  nome: "Pedro",
  notas: [8, 9.5, 7]
}, {
  nome: "Mainha",
  notas: [6, 5, 4.5]
}, {
  nome: "Felipe",
  notas: [2, 3, 1]
}]);
let k = 0;
while (k < alunos.length) {
  const aluno = alunos[k];
  const m = media(aluno.notas);
  console.log(aluno.nome + ": média " + m.toFixed(1) + " -> " + situacao(m));
  k++;
}
