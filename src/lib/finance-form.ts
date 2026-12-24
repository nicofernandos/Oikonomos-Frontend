export function integerField(data: FormData, name: string, allowZero = false): string {
  const value = String(data.get(name) ?? '')
  if (!(allowZero ? /^(0|[1-9]\d*)$/ : /^[1-9]\d*$/).test(value) || value.length > 19 || BigInt(value) > 9223372036854775807n) {
    throw new Error('Nilai harus berupa bilangan bulat kanonik dalam batas 9223372036854775807.')
  }
  return value
}
