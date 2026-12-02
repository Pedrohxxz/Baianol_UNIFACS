# Baianol#

Transpilador da linguagem **Baianol#** (baianês soteropolitano) para **JavaScript**, executável no Node.js.
Trabalho da A3 de Teoria da Computação e Compiladores, na UNIFACS. A ementa está em [`EmentadaA3deTeoriadaComputaoeCompiladores_20261028103246.pdf`](EmentadaA3deTeoriadaComputaoeCompiladores_20261028103246.pdf).

## Como usar

Precisa só do Node.js (v16+). Não tem dependência externa: nada de `npm install`.

### Interface visual

```bash
npm run interface
```

Sobe um servidor local e abre `http://localhost:3030` no navegador: um editor de Baianol# com os programas de `exemplos/`.
Quando um exemplo é aberto, ele já roda sozinho. Depois, o botão **▶ Rodar** (ou `Ctrl+Enter`) roda de novo.
A página mostra cada fase do transpilador:

- a esteira **Léxico → Sintático → Semântico → Gerador → Execução (Node.js)**, marcando onde parou se houver erro. Nos arquivos `.bjson`, a esteira é **Léxico → BaiaNON**;
- para cada exemplo, uma aba **Tela** com uma interface interativa do programa:
  - **Boletim:** lançar alunos e notas, tirar alunos da turma;
  - **SalvadorCard:** escolher o destino, pegar ônibus ou metrô, recarregar e deixar o tempo passar ao longo do dia;
  - **Ba-Vi:** jogo da velha do clássico baiano, em dois modos:
    - **Contra a baiana:** a pessoa escolhe o time (Bahia ou Vitória) e o nível (fácil, médio ou difícil), e a baiana joga com o outro time, comentando cada lance ("Achou que ia passar, foi? Bloqueei!");
    - **Dois jogadores:** Bahia e Vitória se revezam no mesmo computador.

    Tem placar da sessão e destaque na linha vencedora. As peças são os escudos dos dois clubes (em [`interface/escudos/`](interface/escudos/), indicados no `bavi.bjson`). Os escudos são marcas do Esporte Clube Bahia e do Esporte Clube Vitória, usados aqui só para fins acadêmicos; os arquivos SVG foram obtidos no site footylogos;
- uma **mascote**, a baiana de acarajé de [`interface/mascote.js`](interface/mascote.js), que comenta tudo em baianês:
  - cumprimenta conforme a hora do dia e apresenta cada programa;
  - tem uma fala própria para cada tipo de erro, com a mensagem técnica embaixo e um atalho para a linha;
  - acalma quem erra três vezes seguidas e comemora com fitinhas do Bonfim quando dá certo;
  - explica cada aba na primeira visita, dá dicas quando alguém clica nela e reage ao que acontece nas telas.

  As falas ficam separadas em [`interface/falas-mascote.js`](interface/falas-mascote.js), para a equipe editar o diálogo num lugar só, e são testadas em `testes/mascote.teste.js`. O × fecha o balão, e "recolher" esconde a mascote (a escolha fica guardada no navegador);
- **programas próprios**: no seletor, "+ Novo programa..." pede um nome e cria um arquivo `.bnl` na pasta `meus-programas/`. Ele aparece no grupo "Meus programas", com os botões **Salvar** (`Ctrl+S`) e **Apagar**. Os exemplos não mudam no disco: dá pra editar e rodar, e o **Restaurar** volta ao original. A pasta `meus-programas/` fica fora do Git (está no `.gitignore`);
- o botão **Baixar .js** (ou **Baixar .json**, nos arquivos `.bjson`), que salva o resultado da transpilação;
- abas com a **saída** do programa, o **JavaScript** gerado, a lista de **tokens**, a **árvore (AST)** e a tabela de **lexemas**;
- erros de compilação com a linha marcada no editor.

Nas telas, toda a lógica continua no programa Baianol#: a cada clique, a página manda os dados da tela, e o programa roda de novo no Node.js. Ele recebe esses dados com `traga entrada de "./entrada.js";` ([`exemplos/entrada.js`](exemplos/entrada.js)). Pela linha de comando, sem a interface, ele usa os dados de exemplo escritos no próprio programa. Cada tela é um JS feito à mão em `interface/telas/` que só monta os campos e desenha o que o programa imprimiu.

Os programas de `meus-programas/` rodam com a pasta `exemplos/` como base, então também podem usar `traga entrada de "./entrada.js";` e `traga config de "./bavi.bjson";`.

A página só exibe os resultados. Quem transpila é o mesmo código da linha de comando, e o JavaScript gerado roda num processo Node.js separado, que é parado depois de 5 segundos (para o caso de um laço infinito) ou se imprimir demais.
O servidor só aceita conexões da própria máquina (`127.0.0.1`). `Ctrl+C` no terminal encerra tudo.

Ajustes por variável de ambiente e opção:

| O quê | Como | Padrão |
|---|---|---|
| Porta do servidor | `PORTA=4000 npm run interface` | `3030` |
| Não abrir o navegador sozinho | `npm run interface -- --sem-navegador` | abre |
| Tempo limite do programa, em ms | `BAIANOL_TEMPO_LIMITE` | `5000` |
| Pasta dos programas próprios | `BAIANOL_PROGRAMAS` | `meus-programas/` |

### Linha de comando

```bash
node bin/baianol.js rodar      exemplos/01-notas.bnl     # transpila e executa
node bin/baianol.js transpilar exemplos/01-notas.bnl     # gera exemplos/01-notas.js
node bin/baianol.js tokens     exemplos/01-notas.bnl     # mostra a saída do analisador léxico
node bin/baianol.js arvore     exemplos/01-notas.bnl     # mostra a AST do analisador sintático
node bin/baianol.js json       exemplos/bavi.bjson       # converte BaiaNON -> JSON
node bin/baianol.js interface                            # abre a interface visual
node bin/baianol.js ajuda                                # mostra o manual
```

Atalhos do `npm`:

| Comando | O que faz |
|---|---|
| `npm run interface` | abre a interface visual |
| `npm run exemplos` | roda os três programas de `exemplos/` |
| `npm run build` | gera o `.js` dos três programas |
| `npm test` | roda todos os testes |
| `npm test -- semantico` | roda só os testes cujo nome tem "semantico" |

## Como funciona

```
código .bnl ──► Léxico ──► tokens ──► Sintático ──► AST ──► Semântico ──► Gerador ──► código .js ──► Node.js
               (lexer.js)            (parser.js)          (semantico.js) (gerador.js)
```

| Arquivo | Fase | O que faz |
|---|---|---|
| `src/lexemas.js` | (apoio) | Tabela das palavras reservadas em baianês |
| `src/lexer.js` | Análise léxica | Autômato que lê caractere a caractere e gera tokens (números, strings, palavras, operadores), ignorando espaços e comentários |
| `src/parser.js` | Análise sintática | Parser descendente recursivo: uma função por regra da gramática; monta a AST e acusa erro de sintaxe com linha e coluna |
| `src/semantico.js` | Análise semântica | Percorre a AST com uma pilha de escopos e confere se os nomes fazem sentido (declarados, sem repetição, constantes não mudam...) |
| `src/gerador.js` | Geração de código | Percorre a AST e escreve o JavaScript equivalente, já indentado, junto com um mapa de linhas JS → .bnl |
| `src/parecido.js` | (apoio) | Calcula a palavra mais parecida com a digitada errado, para o "Você quis dizer...?" |
| `src/baianon.js` | Subdialeto JSON | Lê arquivos `.bjson` (BaiaNON) e converte em JSON padrão |
| `src/index.js` | (apoio) | Junta as fases e exporta `transpilar`, `transpilarComMapa` e cada fase separada |
| `bin/baianol.js` | (apoio) | Linha de comando |
| `interface/servidor.js` | (apoio) | Servidor HTTP puro do Node, com a API que a página usa |
| `interface/index.html` | (apoio) | A página: editor, esteira das fases e abas de resultado |
| `interface/telas/` | (apoio) | A tela interativa de cada exemplo |
| `interface/mascote.js`, `interface/falas-mascote.js` | (apoio) | A baiana de acarajé e o que ela fala |
| `interface/escudos/` | (apoio) | Escudos do Bahia e do Vitória (SVG) usados no Ba-Vi |
| `testes/` | (apoio) | Testes automáticos (`npm test`), com executor próprio e sem dependências |

## Tratamento de erros

Todo erro no programa sai em baianês, começando com `Oxe!`, e aponta a linha e a coluna. Cada fase pega um tipo de erro:

| Fase | Exemplos do que ela pega | Exemplo de mensagem |
|---|---|---|
| Léxica | caractere que não existe, string ou comentário sem fechar, escape inválido, número mal escrito, recursos do JS que o Baianol# não tem (`=>`, `?:`, crase) | `Oxe! Que isso assim? Caractere desconhecido '“' (U+201C). Essa é a aspa curva de editor de texto (Word). Use aspas retas` |
| Sintática | `;` faltando, `(`/`{`/`[` sem fechar, condição sem parênteses, `oxente` sem `vei`, palavra reservada do JS ou do Baianol# usada como nome, palavra do Baianol# escrita errado (`trag` → "Você quis dizer 'traga'?") | `Oxe! Faltou ';' no fim da linha, depois de '1' (linha 1, coluna 15)` |
| Semântica | nome não declarado (com sugestão do nome parecido), nome declarado duas vezes, uso antes da declaração, `mísera` recebendo valor novo, `morreuai`/`sigacerto` fora do `arroche`, `arrudeia` fora da `cuidha`, `=` no lugar de `===` na condição | `Oxe! 'nmoe' não foi declarado. Você quis dizer 'nome'? (linha 2, coluna 9)` |
| Geração | arquivo do `traga` que não existe, erro dentro do `.bjson` importado | `Oxe! O arquivo './x.bjson' do traga não existe (...)` |
| Execução | o JavaScript gerado quebrou rodando no Node | `Oxe! O programa quebrou rodando na linha 3 de prog.bnl: TypeError: ...` |

Erro de execução também aponta a linha do `.bnl`, e não a do JavaScript: o gerador monta um mapa de linhas JS → `.bnl`, que a linha de comando e a interface usam para traduzir o erro do Node.

Na linha de comando, o erro vem com o trecho do código e uma setinha na coluna:

```
Oxe! 'nmoe' não foi declarado. Você quis dizer 'nome'? (linha 2, coluna 9)
  em prog.bnl
  2 | amostre(nmoe);
    |         ^
```

Códigos de saída: `0` deu certo, `1` erro no programa ou no uso (arquivo que não existe, comando errado), `2` erro interno do transpilador.
A lista completa de erros testados está em [`testes/erros.teste.js`](testes/erros.teste.js).

## Lexemas

| Baianol# | JavaScript | Origem / sentido |
|---|---|---|
| `arrudeia` | `return` | "arrodear": dar a volta, voltar |
| `vei` | `if` | "véi, se liga..." |
| `oxente` / `oxe` | `else` | "Ôxe! Oxente!": surpresa, senão... |
| `opaí` | `else if` | "Ópaisso!": olha aí, outro caso |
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
Para trocar uma palavra, basta mexer em [`src/lexemas.js`](src/lexemas.js): o resto do transpilador só conversa com os tipos de token.

## Subdialeto JSON: BaiaNON (`.bjson`)

JSON com sotaque: `rebocado`/`aonde`/`vazio` no lugar de `true`/`false`/`null`, chaves sem aspas, comentários e vírgula sobrando no final são permitidos. Chave repetida no mesmo objeto é erro. Um programa importa direto:

```
traga config de "./bavi.bjson";
```

e o transpilador embute o JSON convertido no `.js` gerado. No exemplo, o [`bavi.bjson`](exemplos/bavi.bjson) guarda os times do Ba-Vi (nome, apelido, símbolo, cor e grito da torcida), o estádio e as 8 linhas que fecham o jogo da velha.

## Exemplo

```
cuidha situacao(m) {
  vei (m >= 7) {
    arrudeia "Aprovado, brocou sacana!";
  } opaí (m >= 4) {
    arrudeia "Pegou recu, se ligue";
  } oxente {
    arrudeia "Reprovado, barreou aí viu";
  }
}
amostre(situacao(8));
```

vira

```js
function situacao(m) {
  if (m >= 7) {
    return "Aprovado, brocou sacana!";
  } else if (m >= 4) {
    return "Pegou recu, se ligue";
  } else {
    return "Reprovado, barreou aí viu";
  }
}
console.log(situacao(8));
```

## Programas de exemplo

Os três programas e suas transpilações estão em `exemplos/`:

| Programa | Transpilação | O que é |
|---|---|---|
| [`01-notas.bnl`](exemplos/01-notas.bnl) | [`01-notas.js`](exemplos/01-notas.js) | Boletim: média dos alunos e situação |
| [`02-salvadorcard.bnl`](exemplos/02-salvadorcard.bnl) | [`02-salvadorcard.js`](exemplos/02-salvadorcard.js) | SalvadorCard: um dia de ônibus e metrô, com saldo e integração |
| [`03-bavi.bnl`](exemplos/03-bavi.bnl) | [`03-bavi.js`](exemplos/03-bavi.js) | Ba-Vi: jogo da velha com IA em três níveis (usa o [`bavi.bjson`](exemplos/bavi.bjson)) |

Os arquivos `.js` são gerados por `npm run build`.

## Gramática

A gramática completa (BNF), as regras semânticas e a do BaiaNON estão em [`GRAMATICA.md`](GRAMATICA.md).
