// Navegação principal da loja (cabeçalho e menu mobile). `key` é a chave do
// texto em `nav` (src/messages/<locale>/ui.json). "Produtores" ainda não tem
// página (/stores): o link já existe no cabeçalho do design e passa a
// funcionar quando a lista de vendedores for feita.
export const STORE_NAV = [
  { key: 'explore', href: '/products' },
  { key: 'producers', href: '/stores' },
  { key: 'becomeProducer', href: '/sell' },
  { key: 'myPurchases', href: '/purchases' },
] as const

// Só para quem já é vendedor: atalho para a área do produtor.
export const PRODUCER_PANEL_NAV = { key: 'producerPanel', href: '/seller' } as const

export function storeNavItems(isSeller: boolean) {
  return isSeller ? [...STORE_NAV, PRODUCER_PANEL_NAV] : STORE_NAV
}
