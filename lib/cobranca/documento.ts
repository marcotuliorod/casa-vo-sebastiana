// CPF ou CNPJ de quem paga a assinatura (o Asaas exige um dos dois).

function digitoVerificador(numeros: string, pesos: number[]): number {
  const soma = pesos.reduce((total, peso, i) => total + Number(numeros[i]) * peso, 0)
  const resto = soma % 11
  return resto < 2 ? 0 : 11 - resto
}

function cpfValido(cpf: string): boolean {
  if (/^(\d)\1{10}$/.test(cpf)) return false
  const d1 = digitoVerificador(cpf, [10, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = digitoVerificador(cpf, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  return d1 === Number(cpf[9]) && d2 === Number(cpf[10])
}

function cnpjValido(cnpj: string): boolean {
  if (/^(\d)\1{13}$/.test(cnpj)) return false
  const d1 = digitoVerificador(cnpj, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = digitoVerificador(cnpj, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  return d1 === Number(cnpj[12]) && d2 === Number(cnpj[13])
}

/** Só os números do CPF ou CNPJ, ou null se não for um CPF/CNPJ válido. */
export function documentoValido(valor: string): string | null {
  const numeros = valor.replace(/\D/g, '')
  if (numeros.length === 11) return cpfValido(numeros) ? numeros : null
  if (numeros.length === 14) return cnpjValido(numeros) ? numeros : null
  return null
}
