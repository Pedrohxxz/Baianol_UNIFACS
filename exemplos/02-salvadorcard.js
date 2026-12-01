const entrada = require("./entrada.js");
const TARIFA = 5.6;
const JANELA_INTEGRACAO = 120;
function dinheiro(valor) {
  return "R$ " + valor.toFixed(2).replace(".", ",");
}
function minutos(hora) {
  const partes = hora.split(":");
  return Number(partes[0]) * 60 + Number(partes[1]);
}
const dados = entrada({
  dono: "Pedro",
  saldoInicial: 12,
  dia: [{
    hora: "06:50",
    tipo: "metrô",
    trecho: "Pirajá -> Campo da Pólvora"
  }, {
    hora: "07:25",
    tipo: "ônibus",
    trecho: "Campo da Pólvora -> Paralela"
  }, {
    hora: "12:10",
    tipo: "ônibus",
    trecho: "Paralela -> Barra"
  }, {
    hora: "13:00",
    tipo: "recarga",
    trecho: "Posto da Barra",
    valor: 10
  }, {
    hora: "17:30",
    tipo: "ônibus",
    trecho: "Barra -> Rio Vermelho"
  }, {
    hora: "18:10",
    tipo: "ônibus",
    trecho: "Rio Vermelho -> Pituba"
  }, {
    hora: "22:40",
    tipo: "ônibus",
    trecho: "Pituba -> Pirajá"
  }, {
    hora: "23:30",
    tipo: "metrô",
    trecho: "Pirajá -> Lapa"
  }]
});
const dia = dados.dia;
let saldo = dados.saldoInicial;
let ultimaPaga = null;
let integrou = false;
let pagas = 0, integracoes = 0, gasto = 0;
console.log("SalvadorCard de " + dados.dono + " | saldo inicial " + dinheiro(saldo));
let i = 0;
while (i < dia.length) {
  const v = dia[i];
  i++;
  if (v.tipo === "recarga") {
    saldo += v.valor;
    console.log(v.hora + " | recarga | " + v.trecho + " | colocou " + dinheiro(v.valor) + " | saldo " + dinheiro(saldo));
    continue;
  }
  const agora = minutos(v.hora);
  if (ultimaPaga !== null && agora - ultimaPaga <= JANELA_INTEGRACAO && !integrou) {
    integrou = true;
    integracoes++;
    console.log(v.hora + " | " + v.tipo + " | " + v.trecho + " | integração, de graça | saldo " + dinheiro(saldo));
    continue;
  }
  if (saldo < TARIFA) {
    console.log(v.hora + " | " + v.tipo + " | " + v.trecho + " | saldo não deu, foi na paleta | saldo " + dinheiro(saldo));
    break;
  }
  saldo -= TARIFA;
  gasto += TARIFA;
  pagas++;
  ultimaPaga = agora;
  integrou = false;
  console.log(v.hora + " | " + v.tipo + " | " + v.trecho + " | pagou " + dinheiro(TARIFA) + " | saldo " + dinheiro(saldo));
}
console.log("Resumo | " + pagas + " pagas | " + integracoes + " integrações | gastou " + dinheiro(gasto) + " | sobrou " + dinheiro(saldo));
if (saldo < TARIFA) {
  console.log("Oxe, véi! Recarrega esse cartão antes de amanhã.");
} else if (saldo < 2 * TARIFA) {
  console.log("Só dá pra mais uma passagem, se avexe.");
} else {
  console.log("Tá rebocado, o cartão tem saldo.");
}
