# Gramática do Baianol# (BNF)

Notação: `::=` define, `|` alternativa, `( )?` opcional, `( )*` zero ou mais, `( )+` um ou mais.
Termos entre aspas são terminais (lexemas).

## Programa

```
Program              ::= ( SourceElement )* <EOF>
SourceElement        ::= FunctionDeclaration
                       | Statement
```

## Funções

```
FunctionDeclaration  ::= "cuidha" Identifier "(" ( FormalParameterList )? ")" Block
FunctionExpression   ::= "cuidha" ( Identifier )? "(" ( FormalParameterList )? ")" Block
FormalParameterList  ::= Identifier ( "," Identifier )*
```

## Comandos

```
Statement            ::= Block
                       | VariableStatement
                       | ImportStatement
                       | EmptyStatement
                       | IfStatement
                       | IterationStatement
                       | ReturnStatement
                       | BreakStatement
                       | ContinueStatement
                       | FunctionDeclaration
                       | ExpressionStatement

Block                ::= "{" ( SourceElement )* "}"
VariableStatement    ::= ( "mísera" | "disgraça" ) VariableDeclaration ( "," VariableDeclaration )* ";"
VariableDeclaration  ::= Identifier ( "=" Expression )?        // em "mísera" o "=" é obrigatório
ImportStatement      ::= "traga" Identifier "de" StringLiteral ";"
EmptyStatement       ::= ";"
IfStatement          ::= "vei" "(" Expression ")" Statement
                         ( "opaí" "(" Expression ")" Statement )*
                         ( ( "oxente" | "oxe" ) Statement )?
IterationStatement   ::= "arroche" "(" Expression ")" Statement
ReturnStatement      ::= "arrudeia" ( Expression )? ";"
BreakStatement       ::= "morreuai" ";"
ContinueStatement    ::= "sigacerto" ";"
ExpressionStatement  ::= Expression ";"
```

## Expressões (da menor para a maior precedência)

```
Expression               ::= AssignmentExpression
AssignmentExpression     ::= LeftHandSide AssignmentOperator AssignmentExpression
                           | OrExpression
AssignmentOperator       ::= "=" | "+=" | "-=" | "*=" | "/="
LeftHandSide             ::= Identifier | MemberExpression | IndexExpression
OrExpression             ::= AndExpression ( "||" AndExpression )*
AndExpression            ::= EqualityExpression ( ( "&&" | "mais" ) EqualityExpression )*
EqualityExpression       ::= RelationalExpression ( ( "===" | "!==" | "==" | "!=" ) RelationalExpression )*
RelationalExpression     ::= AdditiveExpression ( ( "<" | ">" | "<=" | ">=" ) AdditiveExpression )*
AdditiveExpression       ::= MultiplicativeExpression ( ( "+" | "-" ) MultiplicativeExpression )*
MultiplicativeExpression ::= UnaryExpression ( ( "*" | "/" | "%" ) UnaryExpression )*
UnaryExpression          ::= ( "!" | "-" | "++" | "--" ) UnaryExpression
                           | PostfixExpression
PostfixExpression        ::= CallExpression ( "++" | "--" )?
CallExpression           ::= ( PrimaryExpression | AllocationExpression )
                             ( Arguments | "." Identifier | "[" Expression "]" )*
AllocationExpression     ::= "zerobala" Identifier ( "." Identifier )* ( Arguments )?
Arguments                ::= "(" ( Expression ( "," Expression )* )? ")"
PrimaryExpression        ::= "issae"
                           | "amostre"
                           | Identifier
                           | Literal
                           | ArrayLiteral
                           | ObjectLiteral
                           | FunctionExpression
                           | "(" Expression ")"
Literal                  ::= NumericLiteral | StringLiteral | "rebocado" | "aonde" | "vazio"
ArrayLiteral             ::= "[" ( Expression ( "," Expression )* ( "," )? )? "]"
ObjectLiteral            ::= "{" ( Property ( "," Property )* ( "," )? )? "}"
Property                 ::= ( Identifier | StringLiteral ) ":" Expression
```

## Léxico (tokens)

```
Identifier      ::= Letra ( Letra | Digito )*        // não pode ser palavra reservada do Baianol# nem do JavaScript
Letra           ::= [a-zA-Z_$] | letra acentuada (á, ç, í, ...)
Digito          ::= [0-9]
NumericLiteral  ::= "0" ( "." Digito+ )?
                  | [1-9] Digito* ( "." Digito+ )?     // sem zero à esquerda e sem letra grudada
StringLiteral   ::= '"' ( Caractere | Escape )* '"'
                  | "'" ( Caractere | Escape )* "'"
Caractere       ::= qualquer caractere, exceto a aspa que abriu, "\" e quebra de linha
Escape          ::= "\" ( "x" Hex Hex | "u" Hex Hex Hex Hex | "u{" Hex+ "}" | quebra de linha | outro caractere )
Comentario      ::= "//" ... fim da linha  |  "/*" ... "*/"
```

O código é normalizado em NFC antes da análise léxica (letra + acento separado vira um caractere só).

## Regras semânticas

Conferidas pela análise semântica (`src/semantico.js`), depois que a árvore está montada:

1. Todo nome usado tem que ter sido declarado (`mísera`, `disgraça`, `cuidha`, `traga` ou parâmetro), num escopo visível, ou ser um nome global do Node.js (`console`, `Math`, `JSON`, `Number`, `require`...).
2. Cada bloco `{ }` e cada função abre um escopo. Um nome não pode ser declarado duas vezes no mesmo escopo, e o corpo de uma função divide o escopo com os parâmetros.
3. Variável (`mísera`/`disgraça`/`traga`) não pode ser usada antes da linha da sua declaração, no mesmo trecho de código. Uma `cuidha` pode ser chamada antes de ser declarada.
4. Nomes declarados com `mísera` ou `traga` são constantes: não podem aparecer à esquerda de `=`, `+=`, `-=`, `*=`, `/=`, nem com `++`/`--`.
5. Uma função não pode ter dois parâmetros com o mesmo nome.
6. `morreuai` e `sigacerto` só valem dentro de um `arroche` da própria função.
7. `arrudeia` só vale dentro de uma `cuidha`.
8. A condição de `vei`, `opaí` e `arroche` não pode ser uma atribuição `=` solta (provável confusão com `===`). Entre parênteses extras, ela é aceita.

## Subdialeto JSON — BaiaNON (`.bjson`)

```
Valor    ::= Objeto | Lista | StringLiteral | ( "-" )? NumericLiteral
           | "rebocado" | "aonde" | "vazio"
Objeto   ::= "{" ( Par ( "," Par )* ( "," )? )? "}"
Par      ::= ( Identifier | StringLiteral ) ":" Valor
Lista    ::= "[" ( Valor ( "," Valor )* ( "," )? )? "]"
```

Regra extra: uma chave não pode aparecer duas vezes no mesmo objeto.
