import type { Metadata } from 'next'
import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { CheckoutButton } from '@/components/checkout/CheckoutButton'
import { SELLER_RULES } from '@/components/seller/sellerEarnings'
import { buttonVariants } from '@/components/ui/button'
import { requireUser } from '@/lib/auth'
import { paymentsEnabled } from '@/lib/env'
import { cn, formatCurrency } from '@/lib/utils'
import { getCheckoutPreview } from '@/server/queries/checkoutQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('checkout')
  return { title: t('meta') }
}

const card = 'flex max-w-[40rem] flex-col gap-5 rounded-card bg-card p-6 sm:p-8'

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ produto?: string | string[] }>
}) {
  const user = await requireUser()
  const [t, tErrors, locale, { produto }] = await Promise.all([
    getTranslations('checkout'),
    getTranslations('errors'),
    getLocale(),
    searchParams,
  ])
  const slugs = [produto ?? []]
    .flat()
    .map((slug) => slug.trim())
    .filter(Boolean)
  const preview = slugs.length > 0 ? await getCheckoutPreview(user.id, slugs) : null

  return (
    <div className="mx-auto w-full max-w-280 px-4 py-8 md:px-8 md:py-12">
      <h1 className="pb-6 font-display text-[2rem] leading-[1.1] md:text-[2.5rem]">
        {t('title')}
      </h1>

      {preview?.ok ? (
        <section aria-labelledby="checkout-summary-title" className={card}>
          <h2 id="checkout-summary-title" className="type-eyebrow text-ardosia">
            {t('summary')}
          </h2>
          <ul className="flex flex-col gap-4">
            {preview.lines.map((line) => (
              <li
                key={line.productId}
                className="flex items-start justify-between gap-4"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-base leading-[1.5rem] font-semibold">
                    {line.title}
                  </span>
                  <span className="text-sm leading-[1.3125rem] text-ardosia">
                    {t('bySeller', { seller: line.sellerName })}
                  </span>
                </div>
                <span className="shrink-0 text-base font-semibold tabular-nums">
                  {formatCurrency(line.priceCents, { locale })}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between gap-4 border-t border-ardosia/20 pt-5">
            <span className="text-base font-semibold">{t('total')}</span>
            <span className="font-display text-[1.75rem] leading-none tabular-nums">
              {formatCurrency(
                preview.lines.reduce((sum, line) => sum + line.priceCents, 0),
                { locale },
              )}
            </span>
          </div>

          {paymentsEnabled ? (
            <CheckoutButton slugs={preview.lines.map((line) => line.slug)} />
          ) : (
            <p className="text-sm leading-[1.3125rem] text-ardosia">
              {t('unavailable')}
            </p>
          )}

          <p className="text-sm leading-[1.3125rem] text-ardosia">
            {t('secure')} {t('guarantee', { days: SELLER_RULES.refundWindowDays })}
          </p>
        </section>
      ) : (
        <section className={card}>
          <p role="status" className="text-base leading-[1.5rem]">
            {preview ? tErrors(`checkout.${preview.reason}`) : t('missing')}
          </p>
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: 'outline-strong', size: 'lg' }),
              'self-start',
            )}
          >
            {t('backToStore')}
          </Link>
        </section>
      )}
    </div>
  )
}
