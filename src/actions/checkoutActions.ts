'use server'

import { getTranslations } from 'next-intl/server'
import { type ActionResult, fail, ok } from '@/lib/actionResult'
import { getSession } from '@/lib/auth'
import { invalidInputFailure, sessionExpiredFailure } from '@/lib/authErrors'
import { paymentsEnabled } from '@/lib/env'
import { checkoutSchema } from '@/schemas/checkoutSchema'
import { createCheckout } from '@/server/services/checkoutService'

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
