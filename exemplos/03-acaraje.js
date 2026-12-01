const cardapio = {
  "barraca": "Acarajé da Dinha",
  "bairro": "Rio Vermelho",
  "aberta": true,
  "delivery": false,
  "telefone": null,
  "itens": [
    {
      "nome": "Acarajé",
      "preco": 12,
      "apimentado": true
    },
    {
      "nome": "Abará",
      "preco": 10,
      "apimentado": true
    },
    {
      "nome": "Cocada",
      "preco": 5,
      "apimentado": false
    },
    {
      "nome": "Guaraná",
      "preco": 6,
      "apimentado": false
    }
  ]
}; // veio de ./cardapio.bjson
const entrada = require("./entrada.js");
const dados = entrada({
  cliente: "Pedro",
  itens: [{
    nome: "Acarajé",
    qtd: 2
  }, {
    nome: "Guaraná",
    qtd: 1
  }, {
    nome: "Moqueca",
    qtd: 1
  }]
});
function Pedido(cliente) {
  this.cliente = cliente;
  this.itens = [];
  this.adicionar = function(nomeItem, qtd) {
    let i = 0;
    while (i < cardapio.itens.length) {
      const item = cardapio.itens[i];
      if (item.nome.toLowerCase() === nomeItem.toLowerCase()) {
        this.itens.push({
          nome: item.nome,
          qtd: qtd,
          subtotal: item.preco * qtd
        });
        return true;
      }
      i++;
    }
    console.log("Oxe! Não tem " + nomeItem + " no cardápio.");
    return false;
  };
  this.total = function() {
    let soma = 0;
    let i = 0;
    while (i < this.itens.length) {
      soma += this.itens[i].subtotal;
      i++;
    }
    return soma;
  };
}
console.log("Barraca:", cardapio.barraca, "-", cardapio.bairro);
if (!cardapio.aberta) {
  console.log("Fechou, meu rei.");
} else {
  let c = 0;
  while (c < cardapio.itens.length) {
    const item = cardapio.itens[c];
    let pimenta = "sem pimenta";
    if (item.apimentado) {
      pimenta = "apimentado";
    }
    console.log("Cardápio | " + item.nome + " | R$ " + item.preco + " | " + pimenta);
    c++;
  }
  const pedido = new Pedido(dados.cliente);
  let p = 0;
  while (p < dados.itens.length) {
    pedido.adicionar(dados.itens[p].nome, dados.itens[p].qtd);
    p++;
  }
  console.log("Pedido de " + pedido.cliente + ":");
  let i = 0;
  while (i < pedido.itens.length) {
    const it = pedido.itens[i];
    console.log("  " + it.qtd + "x " + it.nome + " = R$ " + it.subtotal);
    i++;
  }
  console.log("Total: R$ " + pedido.total());
  if (cardapio.telefone === null) {
    console.log("Sem telefone, tem que ir na paleta mesmo.");
  }
  console.log(JSON.stringify(pedido.itens));
}
