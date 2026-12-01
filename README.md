# Baianol#

Transpilador da linguagem **Baianol#** (baianês soteropolitano) para **JavaScript**, executável no Node.js.
Trabalho da A3 de Teoria da Computação e Compiladores — UNIFACS.

## Como usar

Precisa só do Node.js (v16+). Não tem dependência externa.

### Interface visual

```bash
npm run interface
```

Abre `http://localhost:3030` no navegador: um editor de Baianol# com os programas de `exemplos/`.
Ao rodar (botão **▶ Rodar** ou `Ctrl+Enter`), a página mostra cada fase do transpilador:

- a esteira **Léxico → Sintático → Gerador → Node.js**, marcando onde parou se houver erro;
- para cada exemplo, uma aba **Tela** com uma interface interativa do programa:
  - **Boletim:** lançar alunos e notas, tirar alunos da turma;
  - **SalvadorCard:** escolher o destino, pegar ônibus ou metrô, recarregar e deixar o tempo passar ao longo do dia;
  - **Acarajé:** montar o pedido com + e − no cardápio, pedir algo que não tem, trocar o nome do cliente;
- abas com a **saída** do programa, o **JavaScript** gerado, a lista de **tokens**, a **árvore (AST)** e a tabela de **lexemas**;
- erros de compilação com a linha marcada no editor.

Nas telas, toda a lógica continua no programa Baianol#: a cada clique, a página manda os dados da tela, e o programa roda de novo no Node.js. Ele recebe esses dados com `traga entrada de "./entrada.js";` ([`exemplos/entrada.js`](exemplos/entrada.js)). Pela linha de comando, sem a interface, ele usa os dados de exemplo escritos no próprio programa. Cada tela é um JS feito à mão em `interface/telas/` que só monta os campos e desenha o que o programa imprimiu.

A página só exibe os resultados. Quem transpila é o mesmo código da linha de comando, e o JavaScript gerado roda num processo Node.js separado, que é parado depois de 5 segundos (para o caso de um laço infinito).
O servidor só aceita conexões da própria máquina. Para usar outra porta, defina a variável de ambiente `PORTA`.

### Linha de comando

```bash
node bin/baianol.js rodar      exemplos/01-notas.bnl     # transpila e executa
node bin/baianol.js transpilar exemplos/01-notas.bnl     # gera exemplos/01-notas.js
node bin/baianol.js tokens     exemplos/01-notas.bnl     # mostra a saída do analisador léxico
node bin/baianol.js arvore     exemplos/01-notas.bnl     # mostra a AST do analisador sintático
node bin/baianol.js json       exemplos/cardapio.bjson   # converte BaiaNON -> JSON
```

Atalhos: `npm run exemplos` roda os três programas; `npm run build` gera os três `.js`.

## Como funciona

```
código .bnl ──► Léxico ──► tokens ──► Sintático ──► AST ──► Gerador ──► código .js ──► Node.js
               (lexer.js)            (parser.js)            (gerador.js)
```

| Arquivo | Fase | O que faz |
|---|---|---|
| `src/lexemas.js` | — | Tabela das palavras reservadas em baianês |
| `src/lexer.js` | Análise léxica | Autômato que lê caractere a caractere e gera tokens (números, strings, palavras, operadores), ignorando espaços e comentários |
| `src/parser.js` | Análise sintática | Parser descendente recursivo: uma função por regra da gramática; monta a AST e acusa erro de sintaxe com linha e coluna |
| `src/gerador.js` | Geração de código | Percorre a AST e escreve o JavaScript equivalente, já indentado |
| `src/baianon.js` | Subdialeto JSON | Lê arquivos `.bjson` (BaiaNON) e converte em JSON padrão |
| `bin/baianol.js` | — | Linha de comando |
| `interface/` | — | Interface visual: `servidor.js` (HTTP puro do Node), `index.html` (a página) e `telas/` (a tela de cada exemplo) |

Os erros também vêm em baianês: `Oxe! Esperava ';' mas veio 'amostre' (linha 2, coluna 1)`.

## Lexemas

| Baianol# | JavaScript | Origem / sentido |
|---|---|---|
| `arrudeia` | `return` | "arrodear": dar a volta, voltar |
| `vei` | `if` | "véi, se liga..." |
| `oxente` / `oxe` | `else` | "Ôxe! Oxente!" — surpresa: senão... |
| `opaí` | `else if` | "Ópaisso!" — olha aí, outro caso |
| `mísera` | `const` | |
| `disgraça` | `let` | |
| `amostre` | `console.log` | "se amostrar": se exibir |
| `arroche` | `while` | |
| `traga` | `import` (`require`) | |
| `cuidha` | `function` | |
| `issae` | `this` | "isso aí" |
| `zerobala` | `new` | novinho, zero bala |
| `rebocado` | `true` | "Tá rebocado!" = com certeza |
| `aonde` | `false` | "Aonde!" = de jeito nenhum |
| `vazio` | `null` | vazio, desocupado |
| `morreuai` | `break` | "Morreu aí" = fim de papo |
| `sigacerto` | `continue` | "Siga certo" = pode seguir |
| `mais` | `&&` | "mais" = com ("vou mais eu") |
| `de` | (`from`) | auxiliar do `traga` |

`mísera`, `disgraça` e `opaí` também são aceitos sem acento (`misera`, `disgraca`, `opai`).

## Subdialeto JSON: BaiaNON (`.bjson`)

JSON com sotaque: `rebocado`/`aonde`/`vazio` no lugar de `true`/`false`/`null`, chaves sem aspas, comentários e vírgula sobrando no final são permitidos. Um programa importa direto:

```
traga cardapio de "./cardapio.bjson";
```

e o transpilador embute o JSON convertido no `.js` gerado.

## Exemplo

```
cuidha situacao(m) {
  vei (m >= 7) {
    arrudeia "Aprovado, tá rebocado!";
  } opaí (m >= 4) {
    arrudeia "Final... se assunte!";
  } oxente {
    arrudeia "Reprovado, aí fedeu";
  }
}
amostre(situacao(8));
```

vira

```js
function situacao(m) {
  if (m >= 7) {
    return "Aprovado, tá rebocado!";
  } else if (m >= 4) {
    return "Final... se assunte!";
  } else {
    return "Reprovado, aí fedeu";
  }
}
console.log(situacao(8));
```

A gramática completa está em [`GRAMATICA.md`](GRAMATICA.md). Os três programas e suas transpilações estão em `exemplos/`.
