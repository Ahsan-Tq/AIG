export const pageNames = ['Research', 'Knowledge', 'Sandbox'] as const
export type Page = typeof pageNames[number]

// Pages and saved entries live in the URL hash, so Back, Forward and reload work
// without any server routes.
export function parseRoute(hash: string): { page: Page; id?: number } {
  const [name, id] = hash.replace(/^#\/?/, '').split('/')
  const page = pageNames.find(p => p.toLowerCase() === name.toLowerCase()) ?? 'Research'
  return page !== 'Sandbox' && /^[1-9]\d{0,14}$/.test(id ?? '') ? { page, id: Number(id) } : { page }
}

export function toHash(page: Page, id?: number) {
  return '#' + page.toLowerCase() + (id ? '/' + id : '')
}
