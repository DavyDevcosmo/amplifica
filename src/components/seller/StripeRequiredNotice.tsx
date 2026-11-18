import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Aviso no lugar do formulário de produto novo: criar produto exige a conta
// Stripe verificada (regra do produto — ver PRODUCT.md). O botão leva a
// Recebimentos, que mostra o status e abre o cadastro na Stripe.
export function StripeRequiredNotice({ started }: { started: boolean }) {
  const t = useTranslations('seller.productForm.stripeRequired')
  return (
    <section
      aria-labelledby="stripe-required-title"
      className="flex max-w-[40rem] flex-col gap-4 rounded-card bg-card p-6 sm:p-8"
    >
      <h1
        id="stripe-required-title"
        className="font-display text-[1.75rem] leading-[1.1] md:text-[2rem]"
      >
        {t('title')}
      </h1>
      <p className="text-[0.9375rem] leading-[1.4375rem] text-ardosia">{t('body')}</p>
      {started ? (
        <p className="text-sm leading-[1.3125rem] text-ardosia">{t('pending')}</p>
      ) : null}
      <Link
        href="/seller/payouts"
        className={cn(buttonVariants({ size: 'lg' }), 'self-start')}
      >
        {started ? t('ctaContinue') : t('cta')}
      </Link>
    </section>
  )
}
