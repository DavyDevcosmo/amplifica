import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { SellerPageHeader } from '@/components/seller/shell/SellerPageHeader'
import { buttonVariants } from '@/components/ui/button'
import { stripeEnabled } from '@/lib/env'
import { cn } from '@/lib/utils'
import { getPayoutAccountStatus, requireSeller } from '@/server/queries/sellerQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('seller.payouts')
  return { title: t('meta') }
}

export default async function SellerPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ stripe?: string }>
}) {
  // O guard do layout não roda de novo em navegação no client: confere aqui.
  const { seller } = await requireSeller()

  const [t, { stripe }, status] = await Promise.all([
    getTranslations('seller.payouts'),
    searchParams,
    getPayoutAccountStatus(seller),
  ])

  const verified = status === 'VERIFIED'
  // Links de rota (não <form>): a Stripe também volta por GET para essas URLs.
  const action = verified
    ? { href: '/api/seller/stripe/dashboard', label: t('dashboard') }
    : {
        href: '/api/seller/stripe/onboarding',
        label: status === 'NOT_STARTED' ? t('connect') : t('continue'),
      }

  return (
    <div className="flex flex-col gap-6">
      <SellerPageHeader eyebrow={t('eyebrow')} title={t('title')} />

      <section
        aria-labelledby="payouts-status-title"
        className="flex flex-col gap-5 rounded-card bg-card p-6 sm:p-8"
      >
        <h2 id="payouts-status-title" className="type-eyebrow text-ardosia">
          {t('cardLabel')}
        </h2>
        <p className="font-display text-[1.75rem] leading-[1.1] md:text-[2rem]">
          {t(`status.${status}`)}
        </p>
        <p className="text-sm leading-[1.3125rem] text-ardosia">
          {t(`note.${status}`)}
        </p>

        {stripe === 'erro' ? (
          <p
            role="alert"
            className="text-sm leading-[1.3125rem] text-destructive-strong"
          >
            {t('error')}
          </p>
        ) : null}

        {stripeEnabled ? (
          <a
            href={action.href}
            className={cn(
              buttonVariants({
                size: 'lg',
                variant: verified ? 'outline-strong' : 'default',
              }),
              'self-start',
            )}
          >
            {action.label}
          </a>
        ) : (
          <p className="text-sm leading-[1.3125rem] text-ardosia">{t('unavailable')}</p>
        )}
      </section>
    </div>
  )
}
