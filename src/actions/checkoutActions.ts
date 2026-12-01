'use server'

import { getTranslations } from 'next-intl/server'
import { type ActionResult, fail, ok } from '@/lib/actionResult'
import { getSession } from '@/lib/auth'
import { invalidInputFailure, sessionExpiredFailure } from '@/lib/authErrors'
import { paymentsEnabled } from '@/lib/env'
import { checkoutSchema, claimFreeSchema } from '@/schemas/checkoutSchema'
import { createCheckout } from '@/server/services/checkoutService'
import { claimFreeProduct } from '@/server/services/freeClaimService'

// Cria o pedido pendente e devolve a URL de pagamento da Stripe. O cliente
// só manda os slugs; o preço vem do banco.
export async function startCheckoutAction(
  input: unknown,
): Promise<ActionResult<{ url: string }>> {
  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  const parsed = checkoutSchema.safeParse(input)
  if (!parsed.success) return invalidInputFailure(parsed.error.issues[0]?.message)

  const t = await getTranslations('errors')
  if (session.user.status !== 'ACTIVE') return fail(t('actionFailed'))
  if (!paymentsEnabled) {
    return fail(t('checkout.unavailable'), { code: 'CHECKOUT_UNAVAILABLE' })
  }

  try {
    const result = await createCheckout(
      { id: session.user.id, email: session.user.email },
      parsed.data.items.map((item) => item.productSlug),
    )
    if (!result.ok) return fail(t(`checkout.${result.reason}`), { code: result.reason })
    return ok({ url: result.url })
  } catch (error) {
    console.error('[checkout]', error)
    return fail(t('checkout.failed'), { code: 'CHECKOUT_FAILED' })
  }
}

// Produto grátis: sem Stripe. Logado, o serviço cria o acesso (pedido de R$ 0)
// e o comprador segue para "Minhas compras". Repetir o clique também leva lá.
export async function claimFreeProductAction(
  input: unknown,
): Promise<ActionResult<{ redirectTo: '/purchases' }>> {
  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  const parsed = claimFreeSchema.safeParse(input)
  if (!parsed.success) return invalidInputFailure(parsed.error.issues[0]?.message)

  const t = await getTranslations('errors')
  if (session.user.status !== 'ACTIVE') return fail(t('actionFailed'))

  try {
    const result = await claimFreeProduct(session.user.id, parsed.data.productSlug)
    if (!result.ok)
      return fail(t(`freeClaim.${result.reason}`), { code: result.reason })
    return ok({ redirectTo: '/purchases' as const })
  } catch (error) {
    console.error('[freeClaim]', error)
    return fail(t('freeClaim.failed'), { code: 'FREE_CLAIM_FAILED' })
  }
}
