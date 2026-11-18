import 'server-only'
import type { StripeAccountStatus } from '@/generated/prisma/enums'
import { env } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { getStripe } from '@/lib/stripe'

// Conta do vendedor na Stripe (Connect, Accounts v2). O Amplifica é um
// marketplace com "separate charges and transfers": o comprador paga a
// plataforma e o vendedor recebe um repasse depois dos 30 dias. O que libera
// o vendedor é o capability `recipient.stripe_balance.stripe_transfers`.
//
// No banco fica só `stripeAccountId` + o status; documento e dados bancários
// ficam na Stripe (CLAUDE.md).

export class SellerNotFoundError extends Error {
  constructor() {
    super('Vendedor não encontrado')
    this.name = 'SellerNotFoundError'
  }
}

type TransfersStatus =
  | 'active'
  | 'pending'
  | 'rejected'
  | 'restricted'
  | 'unsupported'
  | undefined

/** Status do capability `stripe_balance.stripe_transfers` -> status salvo no banco. */
export function toStripeAccountStatus(status: TransfersStatus): StripeAccountStatus {
  switch (status) {
    case 'active':
      return 'VERIFIED'
    case 'restricted':
    case 'rejected':
    case 'unsupported':
      return 'RESTRICTED'
    default:
      // 'pending' ou ainda sem capability: cadastro começado, não terminado
      return 'PENDING'
  }
}

function appUrl(path: string) {
  return new URL(path, env.BETTER_AUTH_URL).toString()
}

async function findSeller(sellerId: string) {
  const seller = await prisma.sellerProfile.findUnique({
    where: { id: sellerId },
    select: {
      id: true,
      displayName: true,
      stripeAccountId: true,
      user: { select: { email: true } },
    },
  })
  if (!seller) throw new SellerNotFoundError()
  return seller
}

/**
 * Garante que o vendedor tem conta na Stripe e devolve o id. A criação usa
 * idempotency key por vendedor: dois cliques (ou duas abas) dentro de 24 h
 * recebem a mesma conta em vez de criar duas.
 */
async function ensureAccount(sellerId: string): Promise<string> {
  const seller = await findSeller(sellerId)
  if (seller.stripeAccountId) return seller.stripeAccountId

  const account = await getStripe().v2.core.accounts.create(
    {
      contact_email: seller.user.email,
      display_name: seller.displayName,
      dashboard: 'express',
      identity: { country: 'br' },
      defaults: {
        currency: 'brl',
        locales: ['pt-BR'],
        // Marketplace: a plataforma paga a taxa da Stripe e responde por
        // saldo negativo (chargeback depois do repasse).
        responsibilities: {
          fees_collector: 'application',
          losses_collector: 'application',
        },
      },
      // No Brasil a Stripe não aceita conta só `recipient`: o
      // `stripe_transfers` exige `card_payments` na configuração `merchant`
      // (erro capability_not_available_without_other_capability, testado em
      // 2026-11-17). O vendedor nunca é cobrado direto — as cobranças são da
      // plataforma —, mas o cadastro pede os dados de merchant.
      configuration: {
        merchant: { capabilities: { card_payments: { requested: true } } },
        recipient: {
          capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
        },
      },
    },
    { idempotencyKey: `seller-account-${seller.id}` },
  )

  // Só grava se ainda estiver vazio: numa corrida, quem chegou primeiro vence
  // e o outro lê o id gravado (a idempotency key garante que é o mesmo).
  await prisma.sellerProfile.updateMany({
    where: { id: seller.id, stripeAccountId: null },
    data: { stripeAccountId: account.id, stripeAccountStatus: 'PENDING' },
  })
  const saved = await findSeller(sellerId)
  return saved.stripeAccountId ?? account.id
}

/**
 * Link de uso único para o cadastro hospedado pela Stripe. Cria a conta na
 * primeira vez. `refresh_url` volta para a rota que gera um link novo (o
 * link expira em minutos ou se já foi aberto).
 */
export async function createOnboardingLink(sellerId: string): Promise<string> {
  const accountId = await ensureAccount(sellerId)
  const link = await getStripe().v2.core.accountLinks.create({
    account: accountId,
    use_case: {
      type: 'account_onboarding',
      account_onboarding: {
        collection_options: { fields: 'eventually_due' },
        refresh_url: appUrl('/api/seller/stripe/onboarding'),
        return_url: appUrl('/api/seller/stripe/return'),
      },
    },
  })
  return link.url
}

/**
 * Relê a conta na Stripe e atualiza o status salvo. Chamado na volta do
 * cadastro e ao abrir Recebimentos enquanto não estiver verificado — a
 * verificação pode terminar alguns minutos depois de o vendedor voltar.
 */
export async function syncStripeAccountStatus(
  sellerId: string,
): Promise<StripeAccountStatus> {
  const seller = await findSeller(sellerId)
  if (!seller.stripeAccountId) return 'NOT_STARTED'

  const account = await getStripe().v2.core.accounts.retrieve(seller.stripeAccountId, {
    include: ['configuration.recipient'],
  })
  const status = toStripeAccountStatus(
    account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers
      ?.status,
  )
  await prisma.sellerProfile.update({
    where: { id: seller.id },
    data: { stripeAccountStatus: status },
  })
  return status
}

/** Link de login no painel Express da Stripe (saldo e saques do vendedor). */
export async function createDashboardLink(sellerId: string): Promise<string> {
  const seller = await findSeller(sellerId)
  if (!seller.stripeAccountId) throw new SellerNotFoundError()
  const link = await getStripe().accounts.createLoginLink(seller.stripeAccountId)
  return link.url
}
