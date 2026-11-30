const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatMoney(n: number | null | undefined): string {
  return n == null ? '' : money.format(n)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

// Legacy stores names in upper case (BR-EMP-007); display them in title case.
export function titleCase(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase())
}

export function personName(p: { firstName: string; lastName: string }): string {
  return `${titleCase(p.firstName)} ${titleCase(p.lastName)}`
}

export function label(code: string | null | undefined): string {
  return titleCase((code ?? '').replace(/_/g, ' '))
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Unexpected error.'
}
