// ============================================================================
// TESTES DA LINHA DE COMANDO (bin/baianol.js)
// ============================================================================
// Confere que cada tipo de erro sai com mensagem "Oxe!" curta (sem stack trace
// do Node) e com o código de saída certo: 0 deu certo, 1 erro do usuário.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { rodarCli } = require('./ajuda');

// Cria um .bnl temporário pra cada teste que precisa de um.
function temporario(nome, conteudo) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'baianol-'));
  const arquivo = path.join(pasta, nome);
  fs.writeFileSync(arquivo, conteudo);
  return arquivo;
}

const semStack = (texto) => assert.ok(!/\n\s+at .*:\d+:\d+/.test(texto), `Saiu stack trace do Node:\n${texto}`);

module.exports = (teste) => {
  teste('rodar um exemplo dá certo (código 0)', () => {
    const r = rodarCli(['rodar', 'exemplos/01-notas.bnl']);
    assert.strictEqual(r.codigo, 0, r.erros);
    assert.ok(r.saida.includes('Pedro: média 8.2'));
  });

  teste('erro de compilação mostra o trecho com a setinha', () => {
    const r = rodarCli(['rodar', temporario('typo.bnl', 'disgraça nome = "a";\namostre(nmoe);\n')]);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes("Oxe! 'nmoe' não foi declarado. Você quis dizer 'nome'? (linha 2, coluna 9)"), r.erros);
    assert.ok(r.erros.includes('  2 | amostre(nmoe);'), r.erros);
    assert.ok(r.erros.includes('    |         ^'), r.erros);
    semStack(r.erros);
  });

  teste('erro de execução aponta a linha do .bnl', () => {
    const r = rodarCli(['rodar', temporario('quebra.bnl', 'mísera x = vazio;\namostre("antes");\namostre(x.y);\n')]);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.saida.includes('antes'));
    assert.ok(r.erros.includes('Oxe! O programa quebrou rodando na linha 3 de quebra.bnl: TypeError'), r.erros);
    assert.ok(r.erros.includes('  3 | amostre(x.y);'), r.erros);
    semStack(r.erros);
  });

  teste('erro de execução assíncrono (setTimeout) também é explicado', () => {
    const r = rodarCli(['rodar', temporario('depois.bnl', 'disgraça x = 1;\nsetTimeout(cuidha () { x.y.z = 1; }, 5);\n')]);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes('na linha 2 de depois.bnl'), r.erros);
  });

  teste('recursão infinita vira erro explicado', () => {
    const r = rodarCli(['rodar', temporario('pilha.bnl', 'cuidha f() { arrudeia f(); }\nf();\n')]);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes('RangeError'), r.erros);
    assert.ok(r.erros.includes('linha 1'), r.erros);
  });

  teste('arquivo que não existe', () => {
    const r = rodarCli(['rodar', 'nao-existe.bnl']);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes("Oxe! Não achei o arquivo 'nao-existe.bnl'"), r.erros);
    semStack(r.erros);
  });

  teste('pasta no lugar de arquivo', () => {
    const r = rodarCli(['rodar', 'exemplos']);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes('é uma pasta'), r.erros);
  });

  teste('comando desconhecido mostra o manual', () => {
    const r = rodarCli(['correr', 'a.bnl']);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes("Não conheço o comando 'correr'"), r.erros);
    assert.ok(r.erros.includes('Uso:'), r.erros);
  });

  teste('comando sem arquivo', () => {
    const r = rodarCli(['transpilar']);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes('precisa de um arquivo'), r.erros);
  });

  teste('sem nada mostra o manual (código 1); ajuda mostra (código 0)', () => {
    assert.strictEqual(rodarCli([]).codigo, 1);
    const r = rodarCli(['ajuda']);
    assert.strictEqual(r.codigo, 0);
    assert.ok(r.saida.includes('baianol rodar'));
  });

  teste('.bjson no comando errado sugere o certo', () => {
    const r = rodarCli(['rodar', 'exemplos/cardapio.bjson']);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes('baianol json'), r.erros);
    const r2 = rodarCli(['json', 'exemplos/01-notas.bnl']);
    assert.strictEqual(r2.codigo, 1);
    assert.ok(r2.erros.includes('baianol rodar'), r2.erros);
  });

  teste('json converte o cardápio', () => {
    const r = rodarCli(['json', 'exemplos/cardapio.bjson']);
    assert.strictEqual(r.codigo, 0, r.erros);
    assert.strictEqual(JSON.parse(r.saida).bairro, 'Rio Vermelho');
  });

  teste('transpilar salva o .js e recusa sobrescrever o .bnl', () => {
    const fonte = temporario('ok.bnl', 'amostre("oi");\n');
    const r = rodarCli(['transpilar', fonte]);
    assert.strictEqual(r.codigo, 0, r.erros);
    assert.strictEqual(fs.readFileSync(fonte.replace(/\.bnl$/, '.js'), 'utf8'), 'console.log("oi");\n');
    const r2 = rodarCli(['transpilar', fonte, fonte]);
    assert.strictEqual(r2.codigo, 1);
    assert.ok(r2.erros.includes('apagaria o seu .bnl'), r2.erros);
  });

  teste('transpilar pra uma pasta que não existe', () => {
    const fonte = temporario('ok.bnl', 'amostre("oi");\n');
    const r = rodarCli(['transpilar', fonte, path.join(path.dirname(fonte), 'nao', 'existe', 'saida.js')]);
    assert.strictEqual(r.codigo, 1);
    assert.ok(r.erros.includes('a pasta não existe'), r.erros);
  });

  teste('tokens e arvore funcionam', () => {
    const r = rodarCli(['tokens', 'exemplos/01-notas.bnl']);
    assert.strictEqual(r.codigo, 0, r.erros);
    assert.ok(/IMPORT\s+traga/.test(r.saida));
    const r2 = rodarCli(['arvore', 'exemplos/01-notas.bnl']);
    assert.strictEqual(r2.codigo, 0, r2.erros);
    assert.strictEqual(JSON.parse(r2.saida).tipo, 'Programa');
  });
};
