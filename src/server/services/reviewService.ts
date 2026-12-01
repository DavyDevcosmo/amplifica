import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import type { Device, ProductType } from '@/generated/prisma/enums'
import { prisma } from '@/lib/prisma'
import { notifyRevisionDecision } from '@/server/services/reviewEmailService'

// ---------------------------------------------------------------------------
// Erros de domínio (a action traduz para mensagem)
// ---------------------------------------------------------------------------

export class RevisionNotFoundError extends Error {
  constructor() {
    super('Revision not found')
    this.name = 'RevisionNotFoundError'
  }
}

/** Outra decisão chegou antes (duas abas, dois cliques) ou não está em análise. */
export class RevisionAlreadyReviewedError extends Error {
  constructor() {
    super('Revision already reviewed')
    this.name = 'RevisionAlreadyReviewedError'
  }
}

// ---------------------------------------------------------------------------
// Decisão pura
// ---------------------------------------------------------------------------

export type ApprovedRevisionSource = {
  title: string
  description: string
  shortDescription: string
  kinds: ProductType[]
  priceCents: number | null
  compatibility: Device[]
  firmware: string | null
  inspiredBy: string | null
}

/**
 * Campos do Product copiados direto da versão aprovada. Não passa pelos
 * helpers do rascunho de propósito: eles deixam de fora compatibilidade e
 * "inspirado em", descartam opções antigas e trocam preço nulo por 0. Preço
 * nulo (linha antiga, não deveria passar pelo checklist de envio) mantém o
 * preço atual em vez de virar grátis. O slug não muda: o endereço do produto
 * fica estável depois que ele vai ao ar.
 */
export function revisionToProductData(
  revision: ApprovedRevisionSource,
  current: { productType: ProductType; priceCents: number },
) {
  return {
    title: revision.title,
    description: revision.description,
    shortDescription: revision.shortDescription,
    kinds: revision.kinds,
    // mesma derivação que o rascunho usa: o primeiro tipo marcado
    productType: revision.kinds[0] ?? current.productType,
    priceCents: revision.priceCents ?? current.priceCents,
    compatibility: revision.compatibility,
    firmware: revision.firmware,
    inspiredBy: revision.inspiredBy,
  } satisfies Prisma.ProductUpdateInput
}

// ---------------------------------------------------------------------------
// Fluxos com banco
// ---------------------------------------------------------------------------

async function findRevision(tx: Prisma.TransactionClient, revisionId: string) {
  const revision = await tx.productRevision.findUnique({
    where: { id: revisionId },
    select: {
      id: true,
      title: true,
      description: true,
      shortDescription: true,
      kinds: true,
      priceCents: true,
      compatibility: true,
      firmware: true,
      inspiredBy: true,
      product: {
        select: {
          id: true,
          slug: true,
          productType: true,
          priceCents: true,
          liveRevisionId: true,
          publishedAt: true,
          seller: { select: { userId: true, user: { select: { email: true } } } },
        },
      },
    },
  })
  if (!revision) throw new RevisionNotFoundError()
  return revision
}

// UPDATE condicionado ao status (mesmo padrão de `submitProductForReview`):
// a segunda decisão concorrente encontra count = 0 e a transação é desfeita.
async function decide(
  tx: Prisma.TransactionClient,
  revisionId: string,
  data: Prisma.ProductRevisionUncheckedUpdateManyInput,
) {
  const { count } = await tx.productRevision.updateMany({
    where: { id: revisionId, status: 'PENDING_REVIEW' },
    data,
  })
  if (count === 0) throw new RevisionAlreadyReviewedError()
}

/** Aprova a versão: ela vai ao ar e o vendedor recebe o aviso. */
export async function approveRevision(
  adminId: string,
  revisionId: string,
): Promise<{ productId: string }> {
  const result = await prisma.$transaction(async (tx) => {
    const revision = await findRevision(tx, revisionId)
    const now = new Date()
    await decide(tx, revisionId, {
      status: 'APPROVED',
      reviewedById: adminId,
      reviewedAt: now,
      rejectionReason: null,
    })

    const { product } = revision
    await tx.product.update({
      where: { id: product.id },
      data: {
        ...revisionToProductData(revision, product),
        status: 'PUBLISHED',
        liveRevisionId: revision.id,
        // edição aprovada não reinicia a data da primeira publicação
        publishedAt: product.publishedAt ?? now,
      },
    })
    await tx.notification.create({
      data: {
        userId: product.seller.userId,
        type: 'PRODUCT_APPROVED',
        productId: product.id,
      },
    })
    return {
      productId: product.id,
      email: {
        to: product.seller.user.email,
        productTitle: revision.title,
        productSlug: product.slug,
        productId: product.id,
        decision: 'APPROVED' as const,
        stillLive: false,
      },
    }
  })
  // fora da transação: e-mail nunca sai para uma decisão desfeita
  notifyRevisionDecision(result.email)
  return { productId: result.productId }
}

/**
 * Rejeita a versão com o motivo que o vendedor vai ler. Produto que nunca foi
 * ao ar fica rejeitado; produto publicado continua no ar com a versão antiga.
 */
export async function rejectRevision(
  adminId: string,
  revisionId: string,
  reason: string,
): Promise<{ productId: string }> {
  const result = await prisma.$transaction(async (tx) => {
    const revision = await findRevision(tx, revisionId)
    await decide(tx, revisionId, {
      status: 'REJECTED',
      reviewedById: adminId,
      reviewedAt: new Date(),
      rejectionReason: reason,
    })

    const { product } = revision
    if (product.liveRevisionId === null) {
      await tx.product.update({
        where: { id: product.id },
        data: { status: 'REJECTED' },
      })
    }
    await tx.notification.create({
      data: {
        userId: product.seller.userId,
        type: 'PRODUCT_REJECTED',
        productId: product.id,
      },
    })
    return {
      productId: product.id,
      email: {
        to: product.seller.user.email,
        productTitle: revision.title,
        productSlug: product.slug,
        productId: product.id,
        decision: 'REJECTED' as const,
        reason,
        stillLive: product.liveRevisionId !== null,
      },
    }
  })
  notifyRevisionDecision(result.email)
  return { productId: result.productId }
}
