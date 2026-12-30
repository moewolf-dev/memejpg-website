/**
 * Packed catalog delimiters are ASCII placeholders that must never occur inside
 * translation keys or values. `validatePackedCatalog` is run by the i18n gate (and
 * unit tests) so a future translation containing one of these characters fails
 * loudly instead of silently corrupting the unpacked rows.
 */
export const PACKED_DELIMITERS = { keys: ']', rows: '|', values: '[' } as const

export interface PackedCatalogInput {
  keys: string
  values: string
  order?: number[]
}

export function validatePackedCatalog(catalog: PackedCatalogInput, localeCount = 8): string[] {
  const problems: string[] = []
  if (!catalog || typeof catalog.keys !== 'string' || typeof catalog.values !== 'string') {
    return ['packed catalog is missing keys/values strings']
  }
  const { keys: keySep, rows: rowSep, values: valueSep } = PACKED_DELIMITERS
  const keys = catalog.keys.split(keySep)
  if (keys.some((key) => key === '' || key.includes(rowSep) || key.includes(valueSep))) {
    problems.push('keys contain an empty key or reserved delimiter conflict')
  }
  const rows = catalog.values.split(rowSep)
  if (rows.length !== localeCount) problems.push(`catalog has ${rows.length} locale rows, expected ${localeCount}`)
  for (const [index, row] of rows.entries()) {
    const values = row.split(valueSep)
    if (values.length !== keys.length) problems.push(`row ${index} has ${values.length} values for ${keys.length} keys (delimiter conflict)`)
    if (values.some((value) => value.includes(keySep) || value.includes(rowSep) || value.includes(valueSep))) {
      problems.push(`row ${index} contains a reserved delimiter character`)
    }
  }
  if (catalog.order) {
    const order = [...catalog.order].sort((a, b) => a - b)
    if (order.length !== rows.length || order.some((value, index) => value !== index)) {
      problems.push('locale order is not a permutation')
    }
  }
  return problems
}
