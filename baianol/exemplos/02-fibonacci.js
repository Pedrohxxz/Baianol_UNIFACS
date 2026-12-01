function ehPrimo(n) {
  if (n < 2) {
    return false;
  }
  let d = 2;
  while (d * d <= n) {
    if (n % d === 0) {
      return false;
    }
    d++;
  }
  return true;
}
let a = 0, b = 1;
let sequencia = [];
while (true) {
  if (a > 100) {
    break;
  }
  sequencia.push(a);
  const proximo = a + b;
  a = b;
  b = proximo;
}
console.log("Fibonacci:", sequencia.join(", "));
let n = 0;
let primos = [];
while (n < 30) {
  n++;
  if (n % 2 === 0) {
    continue;
  }
  if (ehPrimo(n) && n > 1) {
    primos.push(n);
  }
}
console.log("Primos ímpares até 30:", primos.join(", "));
if (primos.length > 5) {
  console.log("Renca de primo!");
} else {
  console.log("Tiquinho de primo.");
}
