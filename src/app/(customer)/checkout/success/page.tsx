import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ClearPurchasedFromCart } from '@/components/cart/ClearPurchasedFromCart'
import { PaymentStatusPoller } from '@/components/checkout/PaymentStatusPoller'
import { buttonVariants } from '@/components/ui/button'
import { requireUser } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { getCheckoutResult } from '@/server/queries/checkoutQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('checkout.success')
  return { title: t('meta') }
}

type View = 'paid' | 'pending' | 'failed' | 'notFound'

// Esta página só MOSTRA o estado. Quem libera o acesso é o webhook: qualquer
// pessoa pode abrir esta URL sem ter pago, e a Stripe pode demorar a avisar.
export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>
}) {
  const user = await requireUser()
  const [t, { session_id }] = await Promise.all([
    getTranslations('checkout.success'),
    searchParams,
  ])
  const sessionId = (Array.isArray(session_id) ? session_id[0] : session_id)?.trim()
  const result = sessionId ? await getCheckoutResult(user.id, sessionId) : null

  let view: View = 'notFound'
  if (result) {
    if (result.status === 'PENDING') view = 'pending'
    else if (result.status === 'FAILED' || result.status === 'CANCELED') view = 'failed'
    else view = 'paid'
  }

  return (
    <div className="mx-auto w-full max-w-280 px-4 py-8 md:px-8 md:py-12">
      <section
        aria-labelledby="checkout-status-title"
        className="flex max-w-[40rem] flex-col gap-5 rounded-card bg-card p-6 sm:p-8"
      >
        <h1
          id="checkout-status-title"
          className="font-display text-[1.75rem] leading-[1.1] md:text-[2rem]"
        >
          {t(`${view}Title`)}
        </h1>
        <p role="status" className="text-[0.9375rem] leading-[1.4375rem] text-ardosia">
          {t(`${view}Body`)}
        </p>

        {result && view === 'paid' ? (
          <div className="flex flex-col gap-2">
            <h2 className="type-eyebrow text-ardosia">{t('itemsLabel')}</h2>
            <ul className="flex flex-col gap-1 text-base leading-[1.5rem] font-semibold">
              {result.titles.map((title) => (
                <li key={title}>{title}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result && view === 'paid' ? (
          <ClearPurchasedFromCart slugs={result.slugs} />
        ) : null}

        {view === 'pending' ? <PaymentStatusPoller /> : null}

        <Link href="/" className={cn(buttonVariants({ size: 'lg' }), 'self-start')}>
          {t('continue')}
        </Link>
      </section>
    </div>
  )
}
