import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { SoundWave } from '@/components/home/SoundWave'
import { FounderSeal } from '@/components/product/FounderSeal'
import { COMMISSION_PERCENT, SELLER_RULES } from '@/components/seller/sellerEarnings'
import { buttonVariants } from '@/components/ui/button'
import { getSession } from '@/lib/auth'
import { cn } from '@/lib/utils'

// Chamada pro vendedor, depois do catálogo: painel noite com o convite à
// esquerda e as regras comerciais à direita, ditas como fato. A mesma forma
// de onda do hero fecha o painel, parada.
export async function SellerBand() {
  const t = await getTranslations('home.sellBand')
  const session = await getSession()
  // Quem já tem conta segue pro painel de vendedor; quem não tem, cria a conta.
  const startHref = session ? '/seller' : '/signup'

  const facts = [
    {
      key: 'commission',
      label: t('commissionLabel'),
      text: t('commissionText', { percent: COMMISSION_PERCENT }),
    },
    {
      key: 'founder',
      label: t('founderLabel'),
      text: t('founderText', {
        count: SELLER_RULES.founderFreeSales,
        days: SELLER_RULES.founderWindowDays,
      }),
      seal: true,
    },
    {
      key: 'payout',
      label: t('payoutLabel'),
      text: t('payoutText', { days: SELLER_RULES.payoutHoldDays }),
    },
  ]

  return (
    <section
      id="vender"
      aria-labelledby="vender-titulo"
      className="scroll-mt-24 bg-background pb-16 lg:pb-26"
    >
      <div className="mx-auto max-w-340 px-4 lg:px-8">
        <div className="overflow-hidden rounded-feature bg-noite text-white">
          <div className="grid gap-10 px-6 pt-12 pb-6 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:px-14 lg:pt-18">
            <div className="flex flex-col items-start gap-5">
              <h2
                id="vender-titulo"
                className="font-display text-[2.25rem] leading-[1.04] text-balance lg:text-[3.5rem]"
              >
                {t('title')}
              </h2>
              <p className="max-w-[46ch] text-[1.0625rem] leading-[1.65] text-pretty text-nevoa">
                {t('text')}
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                <Link
                  href={startHref}
                  className={cn(
                    buttonVariants({ variant: 'inverse', size: 'pill-lg' }),
                    'focus-visible:ring-celeste',
                  )}
                >
                  {t('start')}
                </Link>
                <Link
                  href="/sell#como-funciona"
                  className={cn(
                    buttonVariants({ variant: 'outline-strong', size: 'pill-lg' }),
                    'border-white/40 text-white hover:bg-white/10 focus-visible:ring-celeste',
                  )}
                >
                  {t('how')}
                </Link>
              </div>
            </div>

            <dl className="flex flex-col self-center border-y border-white/14">
              {facts.map(({ key, label, text, seal }) => (
                <div
                  key={key}
                  className="grid gap-1 border-white/14 py-5 not-first:border-t sm:grid-cols-[8.5rem_1fr] sm:gap-6"
                >
                  <dt className="flex items-center gap-2 text-[0.9375rem] font-semibold text-azul-claro">
                    {seal && (
                      <span className="grid size-6 place-items-center rounded-md bg-azul-bebe">
                        <FounderSeal tone="bebe" className="size-4.5" />
                      </span>
                    )}
                    {label}
                  </dt>
                  <dd className="text-base leading-6 text-pretty text-white">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <SoundWave className="h-16 lg:h-20" />
        </div>
      </div>
    </section>
  )
}
