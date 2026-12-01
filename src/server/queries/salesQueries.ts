import 'server-only'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import type { SaleItem } from '@/server/services/salesReport'

// Só pedidos que chegaram a ser pagos (PENDING, FAILED e CANCELED nunca viram
// venda). Item REFUNDED continua aparecendo para o extrato e o resumo.
const SOLD_ORDER_STATUSES = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const

const itemSelect = {
  id: true,
  orderId: true,
  productId: true,
  priceCents: true,
  platformFeeCents: true,
  status: true,
  createdAt: true,
  availableAt: true,
  transferredAt: true,
  product: { select: { title: true } },
  refund: { select: { amountCents: true, status: true, processedAt: true } },
} as const

function toSaleItem(row: {
  id: string
  orderId: string
  productId: string
  priceCents: number
  platformFeeCents: number
  status: 'PAID' | 'REFUNDED'
  createdAt: Date
  availableAt: Date
  transferredAt: Date | null
  product: { title: string }
  refund: SaleItem['refund']
}): SaleItem {
  const { product, ...item } = row
  return { ...item, productTitle: product.title }
}

// Todos os itens do vendedor (mais novo primeiro), uma busca por request. O
// layout já pede a lista inteira para o "retido" da barra lateral, então mês,
// mês anterior, últimas vendas e primeira venda saem dela em memória em vez de
// repetir a busca (cada uma são três idas ao banco: itens, reembolsos,
// títulos). A lista é compartilhada entre quem chamou: não mutar.
const getAllSellerItems = cache(async (sellerId: string): Promise<SaleItem[]> => {
  const rows = await prisma.orderItem.findMany({
    // Download grátis (preço 0) não é venda.
    where: {
      sellerId,
      priceCents: { gt: 0 },
      order: { status: { in: [...SOLD_ORDER_STATUSES] } },
    },
    select: itemSelect,
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(toSaleItem)
})

// `range.end` é exclusivo (ver monthBounds). Filtra pela data da venda.
export async function getSellerItems(
  sellerId: string,
  range?: { start: Date; end: Date },
): Promise<SaleItem[]> {
  const items = await getAllSellerItems(sellerId)
  if (!range) return items
  return items.filter(
    (item) => item.createdAt >= range.start && item.createdAt < range.end,
  )
}

export async function getFirstSaleDate(sellerId: string): Promise<Date | null> {
  const items = await getAllSellerItems(sellerId)
  return items.at(-1)?.createdAt ?? null
}

export async function getRecentItems(sellerId: string, take = 5): Promise<SaleItem[]> {
  const items = await getAllSellerItems(sellerId)
  return items.slice(0, take)
}
