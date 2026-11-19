import 'server-only'
import type { Device, OrderItemStatus, ProductType } from '@/generated/prisma/enums'
import { prisma } from '@/lib/prisma'

export type PurchaseItem = {
  id: string
  title: string
  slug: string
  type: ProductType
  devices: Device[]
  seller: string
  priceCents: number
  status: OrderItemStatus
  files: { id: string; name: string }[]
}

export type PurchaseOrder = {
  id: string
  paidAt: Date
  totalCents: number
  items: PurchaseItem[]
}

/** Pedidos pagos do comprador, do mais recente ao mais antigo. */
export async function getMyPurchases(userId: string): Promise<PurchaseOrder[]> {
  const orders = await prisma.order.findMany({
    where: {
      buyerId: userId,
      status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] },
    },
    orderBy: { paidAt: 'desc' },
    select: {
      id: true,
      paidAt: true,
      createdAt: true,
      totalCents: true,
      items: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          priceCents: true,
          status: true,
          revision: {
            select: {
              files: {
                where: { kind: 'DELIVERABLE' },
                orderBy: { createdAt: 'asc' },
                select: { id: true, fileName: true },
              },
            },
          },
          product: {
            select: {
              slug: true,
              title: true,
              productType: true,
              compatibility: true,
              seller: { select: { displayName: true } },
            },
          },
        },
      },
    },
  })

  return orders.map((order) => ({
    id: order.id,
    paidAt: order.paidAt ?? order.createdAt,
    totalCents: order.totalCents,
    items: order.items.map((item) => ({
      id: item.id,
      title: item.product.title,
      slug: item.product.slug,
      type: item.product.productType,
      devices: item.product.compatibility,
      seller: item.product.seller.displayName,
      priceCents: item.priceCents,
      status: item.status,
      files: item.revision.files.map((file) => ({ id: file.id, name: file.fileName })),
    })),
  }))
}
