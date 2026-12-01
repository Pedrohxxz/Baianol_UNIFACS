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
function Pedido(cliente) {
  this.cliente = cliente;
  this.itens = [];
  this.adicionar = function(nomeItem, qtd) {
    let i = 0;
    while (i < cardapio.itens.length) {
      const item = cardapio.itens[i];
      if (item.nome === nomeItem) {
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
  const pedido = new Pedido("Pedro");
  pedido.adicionar("Acarajé", 2);
  pedido.adicionar("Guaraná", 1);
  pedido.adicionar("Moqueca", 1);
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
