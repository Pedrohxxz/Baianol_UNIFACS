const config = {
  "estadio": "Fonte Nova",
  "times": [
    {
      "nome": "Bahia",
      "apelido": "Esquadrão de Aço",
      "simbolo": "X",
      "cor": "#1f5fbf",
      "grito": "Bora, Bahêa! Deu Esquadrão!",
      "escudo": "bahia.svg"
    },
    {
      "nome": "Vitória",
      "apelido": "Leão da Barra",
      "simbolo": "O",
      "cor": "#c8102e",
      "grito": "Rugiu o Leão da Barra! Deu Vitória!",
      "escudo": "vitoria.svg"
    }
  ],
  "linhas": [
    [
      0,
      1,
      2
    ],
    [
      3,
      4,
      5
    ],
    [
      6,
      7,
      8
    ],
    [
      0,
      3,
      6
    ],
    [
      1,
      4,
      7
    ],
    [
      2,
      5,
      8
    ],
    [
      0,
      4,
      8
    ],
    [
      2,
      4,
      6
    ]
  ],
  "cantos": [
    0,
    2,
    6,
    8
  ],
  "lados": [
    1,
    3,
    5,
    7
  ],
  "empate": "Deu empate! Ba-Vi é assim: ninguém sai da Fonte Nova feliz.",
  "ativo": true,
  "campeao": null
}; // veio de ./bavi.bjson
const entrada = require("./entrada.js");
const dados = entrada({
  modo: "ia",
  nivel: "dificil",
  time: 0,
  semente: 7,
  jogadas: [0, 8, 6, 3]
});
const BAHIA = 0, VITORIA = 1;
const NIVEL = dados.nivel || "dificil";
let humano = BAHIA;
if (dados.time === VITORIA) {
  humano = VITORIA;
}
let semente = Math.floor(Number(dados.semente) || 1);
if (semente < 1 || semente > 2147483646) {
  semente = 1;
}
function Jogo(modo, ia, semente) {
  this.modo = modo;
  this.ia = ia;
  this.semente = semente;
  this.casas = [null, null, null, null, null, null, null, null, null];
  this.vez = BAHIA;
  this.fim = false;
  this.vencedor = null;
  this.linha = null;
  this.motivo = "";
  this.sortear = function(n) {
    this.semente = (this.semente * 16807) % 2147483647;
    return this.semente % n;
  };
  this.linhaFechada = function() {
    let i = 0;
    while (i < config.linhas.length) {
      const l = config.linhas[i];
      const a = this.casas[l[0]];
      if (a !== null && a === this.casas[l[1]] && a === this.casas[l[2]]) {
        return l;
      }
      i++;
    }
    return null;
  };
  this.cheio = function() {
    return this.casas.indexOf(null) === -1;
  };
  this.casaQueFecha = function(s) {
    let i = 0;
    while (i < config.linhas.length) {
      const l = config.linhas[i];
      let meus = 0, livre = null, k = 0;
      while (k < 3) {
        if (this.casas[l[k]] === s) {
          meus++;
        } else if (this.casas[l[k]] === null) {
          livre = l[k];
        }
        k++;
      }
      if (meus === 2 && livre !== null) {
        return livre;
      }
      i++;
    }
    return null;
  };
  this.casaAleatoria = function() {
    const livres = [];
    let i = 0;
    while (i < 9) {
      if (this.casas[i] === null) {
        livres.push(i);
      }
      i++;
    }
    this.motivo = "jogou solta";
    return livres[this.sortear(livres.length)];
  };
  this.escolhaDaIA = function(nivel) {
    const eu = config.times[this.ia].simbolo, ele = config.times[1 - this.ia].simbolo;
    if (nivel === "facil") {
      return this.casaAleatoria();
    }
    let casa = this.casaQueFecha(eu);
    if (casa !== null) {
      this.motivo = "ganhou";
      return casa;
    }
    casa = this.casaQueFecha(ele);
    if (casa !== null && (nivel === "dificil" || this.sortear(2) === 0)) {
      this.motivo = "bloqueou";
      return casa;
    }
    if (nivel !== "dificil") {
      return this.casaAleatoria();
    }
    if (this.casas[4] === null) {
      this.motivo = "pegou o meio";
      return 4;
    }
    const preferidas = config.cantos.concat(config.lados);
    let i = 0;
    while (i < preferidas.length) {
      if (this.casas[preferidas[i]] === null) {
        this.motivo = "pegou um lado";
        if (config.cantos.indexOf(preferidas[i]) !== -1) {
          this.motivo = "pegou um canto";
        }
        return preferidas[i];
      }
      i++;
    }
    return null;
  };
  this.jogar = function(casa, motivo) {
    if (this.fim) {
      console.log("Oxe! A partida já acabou, a casa " + casa + " não vale.");
      return false;
    }
    if (casa < 0 || casa > 8 || this.casas[casa] !== null) {
      console.log("Oxe! A casa " + casa + " não existe ou já tá ocupada.");
      return false;
    }
    const time = config.times[this.vez];
    this.casas[casa] = time.simbolo;
    console.log("Jogada | " + time.nome + " | " + casa + " | " + motivo);
    const linha = this.linhaFechada();
    if (linha !== null) {
      this.fim = true;
      this.vencedor = time;
      this.linha = linha;
    } else if (this.cheio()) {
      this.fim = true;
    } else {
      this.vez = 1 - this.vez;
    }
    return true;
  };
  this.desenhar = function() {
    let texto = "", i = 0;
    while (i < 9) {
      let s = this.casas[i];
      if (s === null) {
        s = ".";
      }
      texto += s;
      i++;
    }
    console.log("Tabuleiro | " + texto);
    let l = 0;
    while (l < 3) {
      console.log("   " + texto[l * 3] + " | " + texto[l * 3 + 1] + " | " + texto[l * 3 + 2]);
      if (l < 2) {
        console.log("  ---+---+---");
      }
      l++;
    }
  };
}
let t = 0;
while (t < config.times.length) {
  const time = config.times[t];
  console.log("Time | " + time.nome + " | " + time.simbolo + " | " + time.cor + " | " + time.apelido + " | " + time.escudo);
  t++;
}
if (dados.modo === "ia") {
  console.log("Ba-Vi | modo ia | nível " + NIVEL + " | humano " + config.times[humano].nome + " | " + config.estadio);
} else {
  console.log("Ba-Vi | modo local | " + config.estadio);
}
const jogo = new Jogo(dados.modo, 1 - humano, semente);
let j = 0;
while (!jogo.fim) {
  if (dados.modo === "ia" && jogo.vez === jogo.ia) {
    const casa = jogo.escolhaDaIA(NIVEL);
    jogo.jogar(casa, "IA " + jogo.motivo);
    continue;
  }
  if (j >= dados.jogadas.length) {
    break;
  }
  jogo.jogar(dados.jogadas[j], "jogador");
  j++;
}
jogo.desenhar();
if (jogo.vencedor !== null) {
  console.log("Resultado | vitoria | " + jogo.vencedor.nome + " | " + jogo.linha.join(","));
  console.log(jogo.vencedor.grito);
} else if (jogo.fim) {
  console.log("Resultado | empate");
  console.log(config.empate);
} else {
  console.log("Resultado | andamento | " + config.times[jogo.vez].nome);
  console.log("Vez do " + config.times[jogo.vez].nome + ".");
}
