// ============================================================================
// FALAS DA MASCOTE (o que a baiana diz em cada situação)
// ============================================================================
// Este arquivo só tem TEXTO e as regras pra escolher o texto: nada de desenho
// nem de página. Assim dá pra editar o diálogo num lugar só e testar as falas
// no Node (testes/mascote.teste.js), sem navegador.
//
// Marcadores dentro das falas: {nome}, {sugestao}, {arquivo}, {linha}, {n}...
// são trocados pelo valor certo na hora (veja preencher()).
//
// Glossário rápido do que aparece aqui:
//   meu rei / painho / véi  -> jeito carinhoso de chamar alguém
//   oxe, oxente, vixe, ô xente, ê lasqueira, ave Maria -> espanto
//   tá rebocado, brocou, massa -> deu certo, ficou ótimo
//   aí fedeu, deu ruim, tá barril -> deu errado, complicou
//   pegue a visão -> entenda, se liga      se avexe -> se apresse
//   ir na paleta -> ir a pé      visse? -> viu?      ó paí, ó -> olha pra isso

(function (raiz) {
  const FALAS = {
    saudacao: {
      manha: ['Bom dia, meu rei! Já tomou o café com cuscuz? Bora programar em baianês.', 'Bom dia, painho! O tabuleiro tá montado, é só escrever o código.'],
      tarde: ['Boa tarde, meu rei! Bora programar em baianês?', 'Boa tarde! Escreve teu código aí que eu fico de olho, visse?'],
      noite: ['Boa noite, véi! Programando a essa hora? Bora, que eu ajudo.', 'Boa noite, meu rei! Bora transpilar antes do baba de amanhã.'],
    },
    abrir: {
      '01-notas.bnl': ['Esse é o boletim da UNIFACS. Lança umas notas aí na tela!', 'Boletim na área! Bota o nome e as notas que o programa calcula a média.'],
      '02-salvadorcard.bnl': ['Bora pegar o busão? Escolhe o destino e vai, meu rei.', 'SalvadorCard carregado! Só não vai na paleta, hein.'],
      '03-bavi.bnl': ['Ba-Vi na Fonte Nova! Escolhe o modo e bora jogar.', 'É clássico, meu rei! Tu joga de Bahia contra mim?'],
      'bavi.bjson': ['Isso aqui é BaiaNON: a configuração do Ba-Vi, com os times e as linhas que fecham o jogo.', 'Olha o Ba-Vi em BaiaNON! rebocado, aonde e vazio no lugar de true, false e null.'],
      outro: ['Abriu {arquivo}, meu rei. Bora ver o que ele faz.'],
    },
    pensando: ['Pera aí que tô arrumando o tabuleiro...', 'Deixa eu ver esse dendê aí...', 'Passando pelo léxico, sintático, semântico...', 'Peraí, meu rei, que eu tô lendo...'],
    ok: ['Tá rebocado! Rodou que foi uma beleza.', 'Brocou, meu rei! Rodou de primeira.', 'Ó paí, ó! Funcionou direitinho.', 'Massa, véi! Tudo nos conformes.', 'Arretado! Pode botar pra rodar no Carnaval.'],
    okSemSaida: ['Rodou, mas não amostrou nada. Cadê o amostre, véi?', 'Tudo certo, mas o programa ficou caladinho. Bota um amostre aí!'],
    okBaianon: ['O BaiaNON virou JSON direitinho. Tá rebocado!', 'JSON com sotaque convertido! Nenhuma chave fora do lugar.'],
    consertou: ['Agora sim! Consertou, brocou meu nego.', 'Ê, conseguiu! Sabia que tu ia conseguir, meu rei.', 'Pronto, resolvido. Pode seguir, painho!'],
    consertouSofrido: ['Ufa! Depois de {n} tentativas, brocou! Merece um acarajé.', 'Foram {n} erros, mas tu não desistiu. Tá rebocado!'],
    muitosErros: ['Calma, painho, respira... Bebe uma água de coco e tenta de novo.', 'Tá barril, né? Lê a mensagem com calma que a gente resolve junto.', 'Vixe, de novo! Mas ó: o erro tá dizendo exatamente onde olhar.'],
    cutucar: [
      'Fala, meu rei! Tô aqui de olho no teu código.',
      'Quer ajuda? Erra que eu explico, visse?',
      'Pegue a visão: "cuidha" vira function e "arrudeia" vira return.',
      'Dica: Ctrl+Enter roda o programa sem tirar a mão do teclado.',
      'Sabia? Passando o mouse na aba Árvore, eu acendo o código correspondente.',
      'Dica: "mais" é o && do baianês. Ex.: vei (a mais b).',
      'Sabia? Se tu escrever um nome errado, eu sugiro o certo.',
    ],
    cutucarDemais: ['Ô xente, para de me cutucar, véi!', 'Vai me gastar, painho! Vai programar, vai.', 'Lá ele! Tá achando que eu sou botão?'],
    servidor: ['Cadê o servidor, meu rei? Abre o terminal e roda npm run interface.', 'Perdi o contato com o servidor! Ele ainda tá ligado no terminal?'],
    baixou: ['Baixou o {arquivo}! Agora é só rodar com node, visse?'],
    restaurou: ['Voltei o código do jeito que tava. Tá novinho!'],
    criou: ['Folha em branco! O {arquivo} tá criado. Escreve e aperta Rodar.', 'Programa novo, vida nova! O {arquivo} já tá na pasta, meu rei.'],
    salvou: ['Guardei o {arquivo} direitinho, visse?', 'Salvo! O {arquivo} tá guardado em meus-programas.'],
    apagou: ['Pronto, o {arquivo} foi embora. Morreu aí.'],
    aba: {
      tokens: 'Aqui é o código picadinho em tokens, igual cebola pro vatapá. É o trabalho do léxico.',
      arvore: 'Essa é a árvore do programa. Passa o mouse nos galhos que eu mostro o código.',
      js: 'Esse é o JavaScript que eu gerei. É ele que o Node.js roda de verdade.',
      lexemas: 'Nosso dicionário! Cada palavra baiana e o que ela vira no JavaScript.',
    },
  };

  // Erros de compilação: o primeiro padrão que casar com a mensagem escolhe a
  // fala. A mensagem técnica completa continua aparecendo embaixo do balão.
  const ERROS = [
    { re: /Faltou ';'|Esperava ';'/, falas: ['Esqueceu o ponto e vírgula, painho!', "Cadê o ';'? Todo comando termina com ele, véi."] },
    { re: /aspa curva/, falas: ['Copiou do Word, foi? Essas aspas tortas não valem não!'] },
    { re: /String aberta|quebrou a linha sem fechar/, falas: ['Abriu as aspas e não fechou, véi!', 'Essa string ficou sem as aspas do fim, meu rei.'] },
    { re: /Comentário/, falas: ['Abriu um comentário /* e esqueceu de fechar com */, visse?'] },
    { re: /nunca foi fechado/, falas: ["Abriu o '{nome}' e largou aberto, meu rei! Fecha aí.", "Tá faltando fechar o '{nome}' que tu abriu, visse?"] },
    { re: /'mais' ou '&&'/, falas: ["No baianês o 'e' é 'mais', meu rei: vei (a mais b)."] },
    { re: /use '\|\|'/, falas: ["Pro 'ou' é '||', véi. Assim: vei (a || b)."] },
    { re: /O # não é usado/, falas: ['O # é só do nome Baianol#, véi. Comentário é com //.'] },
    { re: /reservada do JavaScript.*se escreve '([^']+)'/, falas: ["Aqui é baianês, meu rei! No lugar de '{nome}' escreve '{sugestao}'.", "Tá falando JavaScript comigo, véi? '{nome}' aqui é '{sugestao}'."] },
    { re: /reservada do JavaScript/, falas: ["'{nome}' é palavra do JavaScript, não pode ser nome aqui não."] },
    { re: /reservada do Baianol#/, falas: ["'{nome}' é palavra nossa, véi! Não pode ser nome de variável."] },
    { re: /não é palavra do Baianol#/, falas: ["Ô xente, '{nome}' não é palavra nossa! Tu quis dizer '{sugestao}'?", "Escreveu '{nome}'? Acho que era '{sugestao}', meu rei."] },
    { re: /Dois valores colados/, falas: ["'{nome}' e o outro tão colados, véi. Faltou alguma coisa no meio."] },
    { re: /Você quis dizer '([^']+)'/, falas: ["Quem é '{nome}'? Tu quis dizer '{sugestao}', foi?", "'{nome}'? Acho que tu quis escrever '{sugestao}', meu rei."] },
    { re: /não foi declarado/, falas: ["Quem é '{nome}', meu rei? Ninguém apresentou ele não. Declara com disgraça ou mísera."] },
    { re: /Parâmetro '[^']+' repetido/, falas: ["Dois parâmetros '{nome}' na mesma cuidha? Escolhe outro nome, véi."] },
    { re: /já foi declarado/, falas: ["Dois '{nome}' no mesmo bloco? Aí vira confusão, véi!"] },
    { re: /usado antes de ser declarado/, falas: ["Calma, sem pressa! Tá usando '{nome}' antes de declarar."] },
    { re: /precisa de um valor/, falas: ['Mísera sem valor? Constante já nasce com valor, véi!'] },
    { re: /declarado com 'traga'/, falas: ["O que veio do traga não muda não, meu rei. Copia pra uma disgraça se precisar mexer."] },
    { re: /é constante/, falas: ['Mísera não muda não, meu rei! Se quer mudar, usa disgraça.'] },
    { re: /'morreuai' só pode|'sigacerto' só pode/, falas: ['Morreuai e sigacerto só valem dentro de um arroche, visse?'] },
    { re: /'arrudeia' só pode/, falas: ['Arrudeia fora de cuidha? Arrudeia pra onde, véi?'] },
    { re: /Pra comparar use '==='/, falas: ["Opa! Um '=' só GUARDA valor. Pra comparar é '===', meu rei."] },
    { re: /ternário/, falas: ["Esse '?' aí não tem no baianês não. Usa vei e oxente."] },
    { re: /arrow function/, falas: ["Essa setinha '=>' não tem aqui não, véi. Usa cuidha."] },
    { re: /template string/, falas: ['Crase não, meu rei! Usa aspas e junta com +.'] },
    { re: /Math\.pow|'%='/, falas: ['Esse operador aí o baianês não tem não. Olha a dica embaixo.'] },
    { re: /Caractere desconhecido/, falas: ['Que isso assim? Esse caractere aí eu não conheço não.'] },
    { re: /Escape/, falas: ['Essa barra invertida aí na string tá estranha, véi.'] },
    { re: /octal/, falas: ['Número com zero na frente? O JavaScript entende tudo errado. Tira o zero!'] },
    { re: /Número mal escrito/, falas: ['Esse número tá grudado em letra, véi. Separa aí.'] },
    { re: /do traga não existe/, falas: ['Foi buscar um arquivo que não existe, meu rei!'] },
    { re: /Erro dentro de/, falas: ['O .bjson que tu trouxe tá com problema, véi. Olha a linha dele embaixo.'] },
    { re: /BaiaNON.*vazio/, falas: ['Esse BaiaNON tá vazio, meu rei! Cadê os dados?'] },
    { re: /repetida/, falas: ["A chave '{nome}' apareceu duas vezes no mesmo objeto, véi."] },
    { re: /aninhado demais/, falas: ['Ave Maria, quanto parêntese! Me perdi aqui dentro.'] },
    { re: /condição do '[^']+' está vazia/, falas: ["A condição do {nome} tá vazia, meu rei. Vai testar o quê?"] },
    { re: /Faltou o comando/, falas: ['O {nome} ficou sem saber o que fazer, véi! Faltou o comando dele.'] },
    { re: /vai entre parênteses/, falas: ['A condição vai entre parênteses, meu rei: vei (x > 1).'] },
    { re: /traga nome de/, falas: ['O traga é assim, ó: traga nome de "arquivo";'] },
    { re: /só funciona em variável|Do lado esquerdo/, falas: ['Só dá pra guardar valor em variável, meu rei. Número não muda não!'] },
    { re: /Esperava '[)\]}]'/, falas: ["Faltou fechar com '{nome}', véi!", "Cadê o '{nome}' pra fechar? Tá faltando, meu rei."] },
    { re: /depois do '\.'/, falas: ['Depois do ponto vem o nome da propriedade, meu rei. Tipo aluno.nome.'] },
    { re: /Parênteses vazios/, falas: ['Parênteses vazios? Bota alguma coisa dentro, véi!'] },
    { re: /Vírgula/, falas: ['Vírgula sobrando ou fora do lugar, véi. Dá uma olhada.'] },
    { re: /Faltou o índice/, falas: ['Colchete vazio? Diz qual posição tu quer, tipo lista[0].'] },
    { re: /Chave de objeto inválida/, falas: ['Chave de objeto é nome ou texto entre aspas, meu rei.'] },
    { re: /caminho do traga está vazio/, falas: ['O traga tá sem o caminho do arquivo, véi!'] },
    { re: /veio a palavra reservada/, falas: ["'{nome}' é palavra de comando, não é valor, meu rei."] },
    { re: /depois do 'oxente'/, falas: ['O opaí vem antes do oxente, véi! Oxente é sempre o último.'] },
    { re: /sem um 'vei' antes/, falas: ["'{nome}' sem vei? Primeiro vem o vei, véi!"] },
  ];
  const ERRO_GENERICO = ['Oxe, meu rei! Tem coisa fora do lugar aqui.', 'Vixe Maria! Deu um erro aqui, olha embaixo.', 'Ê lasqueira! Tem coisa errada no código.'];

  // Erros que só aparecem quando o programa roda.
  // "vars" tira da mensagem os valores dos marcadores da fala.
  const ERROS_EXECUCAO = [
    { re: /Maximum call stack/, falas: ['Essa cuidha chama ela mesma pra sempre, véi! Estourou a pilha.'] },
    { re: /Cannot read properties of (?:null|undefined) \(reading '([^']+)'\)/, vars: (m) => ({ prop: m[1] }), falas: ["Tá mexendo em vazio, meu rei! Não dá pra pegar '{prop}' de vazio."] },
    { re: /Cannot set properties of (null|undefined)/, falas: ['Tentou guardar coisa dentro de vazio, véi. Não cabe!'] },
    { re: /(\S+) is not a function/, vars: (m) => ({ nome: m[1] }), falas: ["'{nome}' não é cuidha, véi! Não dá pra chamar com parênteses."] },
    { re: /is not a constructor/, falas: ['Zerobala só funciona com cuidha que monta objeto, meu rei.'] },
    { re: /Cannot find module/, falas: ['O traga não achou esse módulo, véi. Confere o caminho.'] },
  ];
  const EXECUCAO_GENERICA = ['Aí fedeu! O programa quebrou rodando.', 'Deu ruim, painho! Quebrou na hora de rodar.', 'Eita, quebrou! Olha o erro embaixo.'];
  const PAROU_TEMPO = ['Oxe, esse arroche não para nunca! Tive que parar o programa.', 'Laço infinito, véi! Rodou, rodou e não saiu do lugar. Parei.'];
  const PAROU_SAIDA = ['Vixe, o programa desembestou a imprimir e eu parei ele.'];

  // ---------------- ferramentas ----------------

  let ultima = '';
  // Uma fala da lista, sem repetir a última que ela disse.
  function sortear(lista) {
    const opcoes = lista.length > 1 ? lista.filter((f) => f !== ultima) : lista;
    const escolhida = opcoes[Math.floor(Math.random() * opcoes.length)];
    ultima = escolhida;
    return escolhida;
  }

  // Troca os {marcadores} pelos valores. Marcador sem valor some sem deixar rastro.
  const preencher = (texto, vars = {}) => texto.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''));

  // Tira o "Oxe!" e a posição do fim da mensagem técnica.
  const limparMensagem = (m) => String(m || '').replace(/^Oxe! /, '').replace(/\s*\(linha \d+, coluna \d+\)$/, '');

  const NOME_DA_FASE = {
    lexico: 'análise léxica', sintatico: 'análise sintática', semantico: 'análise semântica',
    gerador: 'geração de código', baianon: 'análise do BaiaNON', servidor: 'comunicação com o servidor',
  };

  // Escolhe a fala de um erro. "erro" é o objeto que a página recebe do
  // servidor: { fase, mensagem, linha, coluna } (fase 'execucao' pra erro rodando,
  // com "parado" = 'tempo' | 'saida' quando o servidor interrompeu o programa).
  // Devolve { fala, detalhe }.
  function falaDoErro(erro) {
    const msg = limparMensagem(erro.mensagem);
    const linha = erro.linha ? ` Foi na linha ${erro.linha}.` : '';

    if (erro.fase === 'servidor') return { fala: sortear(FALAS.servidor), detalhe: msg };
    if (erro.fase === 'execucao') {
      if (erro.parado === 'tempo') return { fala: sortear(PAROU_TEMPO), detalhe: 'O programa passou do tempo limite. Laço infinito?' };
      if (erro.parado === 'saida') return { fala: sortear(PAROU_SAIDA), detalhe: 'Imprimiu texto demais.' };
      for (const { re, falas, vars } of ERROS_EXECUCAO) {
        const m = re.exec(msg);
        if (m) return { fala: preencher(sortear(falas), vars ? vars(m) : {}) + linha, detalhe: msg };
      }
      return { fala: sortear(EXECUCAO_GENERICA) + linha, detalhe: msg };
    }

    // Erro de compilação: o primeiro nome entre aspas da mensagem é o {nome};
    // a sugestão ("quis dizer 'x'" ou "se escreve 'x'") é a {sugestao}.
    const nome = (/'([^']+)'/.exec(msg) || [])[1];
    const sugestao = (/(?:quis dizer|se escreve) '([^']+)'/.exec(msg) || [])[1];
    const fase = NOME_DA_FASE[erro.fase] || erro.fase;
    const detalhe = `Erro na ${fase}${erro.linha ? `, linha ${erro.linha}` : ''}: ${msg}`;
    for (const { re, falas } of ERROS) {
      if (re.test(msg)) return { fala: preencher(sortear(falas), { nome, sugestao }), detalhe };
    }
    return { fala: sortear(ERRO_GENERICO), detalhe };
  }

  // Fala de quando o programa rodou sem erro.
  //   consertou = vinha de erro; tentativas = quantos erros seguidos antes
  function falaDoOk({ consertou = false, tentativas = 0, saidaVazia = false, baianon = false, ms = null } = {}) {
    const detalhe = baianon ? 'BaiaNON convertido em JSON padrão' : `As 5 fases passaram${ms !== null ? `, rodou em ${ms} ms` : ''}`;
    if (consertou && tentativas >= 3) return { fala: preencher(sortear(FALAS.consertouSofrido), { n: tentativas }), detalhe };
    if (consertou) return { fala: sortear(FALAS.consertou), detalhe };
    if (baianon) return { fala: sortear(FALAS.okBaianon), detalhe };
    if (saidaVazia) return { fala: sortear(FALAS.okSemSaida), detalhe };
    return { fala: sortear(FALAS.ok), detalhe };
  }

  function saudacao(hora = new Date().getHours()) {
    const parte = hora < 5 ? 'noite' : hora < 12 ? 'manha' : hora < 18 ? 'tarde' : 'noite';
    return sortear(FALAS.saudacao[parte]);
  }

  const abertura = (arquivo) => preencher(sortear(FALAS.abrir[arquivo] || FALAS.abrir.outro), { arquivo });

  const api = { FALAS, ERROS, ERROS_EXECUCAO, ERRO_GENERICO, EXECUCAO_GENERICA, PAROU_TEMPO, PAROU_SAIDA, sortear, preencher, falaDoErro, falaDoOk, saudacao, abertura };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.FalasMascote = api;
}(typeof window !== 'undefined' ? window : this));
