import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import type { StripeAccountStatus } from '@/generated/prisma/enums'
import type { SellerProfileModel } from '@/generated/prisma/models'
import { getSession, requireUser } from '@/lib/auth'
import { stripeEnabled } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { syncStripeAccountStatus } from '@/server/services/stripeConnectService'
import { walletSummary } from '@/server/services/walletService'
import type { SessionUser } from '@/types/auth'
import { getSellerItems } from './salesQueries'

export type SellerContext = { user: SessionUser; seller: SellerProfileModel }

// cache(): o layout e as páginas do vendedor pedem o contexto na mesma
// requisição, e só a primeira chamada vai ao banco.
export const getCurrentSeller = cache(
  async function getCurrentSeller(): Promise<SellerContext | null> {
    const session = await getSession()
    if (!session) return null
    const seller = await prisma.sellerProfile.findUnique({
      where: { userId: session.user.id },
    })
    return seller ? { user: session.user, seller } : null
  },
)

/**
 * Guard da área do vendedor: sem sessão vai para o login, sem perfil vai
 * para o onboarding e vendedor suspenso volta para a loja.
 */
export async function requireSeller(): Promise<SellerContext> {
  const context = await getCurrentSeller()
  if (!context) {
    await requireUser('/seller') // sem sessão: redireciona para /login
    redirect('/becomeSeller')
  }
  if (context.seller.status === 'SUSPENDED') redirect('/')
  return context
}

/**
 * Status da conta Stripe para mostrar em Recebimentos. Enquanto não estiver
 * verificada, relê na Stripe (a verificação pode terminar minutos depois de o
 * vendedor voltar do cadastro). Se a Stripe falhar, mostra o último salvo.
 */
export async function getPayoutAccountStatus(
  seller: Pick<SellerProfileModel, 'id' | 'stripeAccountId' | 'stripeAccountStatus'>,
): Promise<StripeAccountStatus> {
  if (!stripeEnabled || !seller.stripeAccountId) return seller.stripeAccountStatus
  if (seller.stripeAccountStatus === 'VERIFIED') return 'VERIFIED'
  try {
    return await syncStripeAccountStatus(seller.id)
  } catch (error) {
    console.error('[stripe] sync on payouts', error)
    return seller.stripeAccountStatus
  }
}

// Resumo da barra lateral: quanto ainda está retido (venda paga, dentro dos
// 30 dias), pela mesma conta da carteira.
export async function getSellerNavSummary(
  sellerId: string,
): Promise<{ heldCents: number }> {
  const items = await getSellerItems(sellerId)
  return { heldCents: walletSummary(items, new Date()).heldCents }
}

// Quantos produtos o vendedor tem (qualquer status) e quantos estão no ar.
// O painel usa para decidir entre o checklist de início e os números.
export async function countSellerProducts(
  sellerId: string,
): Promise<{ total: number; published: number }> {
  const [total, published] = await Promise.all([
    prisma.product.count({ where: { sellerId } }),
    prisma.product.count({ where: { sellerId, status: 'PUBLISHED' } }),
  ])
  return { total, published }
}
