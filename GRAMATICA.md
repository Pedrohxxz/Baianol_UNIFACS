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
Identifier      ::= Letra ( Letra | Digito )*        // e não pode ser palavra reservada
Letra           ::= [a-zA-Z_$] | letra acentuada (á, ç, í, ...)
Digito          ::= [0-9]
NumericLiteral  ::= Digito+ ( "." Digito+ )?
StringLiteral   ::= '"' ( qualquer caractere exceto '"' e quebra de linha )* '"'
                  | "'" ( qualquer caractere exceto "'" e quebra de linha )* "'"
Comentario      ::= "//" ... fim da linha  |  "/*" ... "*/"
```

## Subdialeto JSON — BaiaNON (`.bjson`)

```
Valor    ::= Objeto | Lista | StringLiteral | ( "-" )? NumericLiteral
           | "rebocado" | "aonde" | "vazio"
Objeto   ::= "{" ( Par ( "," Par )* ( "," )? )? "}"
Par      ::= ( Identifier | StringLiteral ) ":" Valor
Lista    ::= "[" ( Valor ( "," Valor )* ( "," )? )? "]"
```
