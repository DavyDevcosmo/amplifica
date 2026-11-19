import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { PageHeading } from '@/components/layout/PageHeading'
import { ProducerCard } from '@/components/producer/ProducerCard'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getPublicProducers } from '@/server/queries/producerQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('producersPage')
  return { title: t('meta') }
}

// Todos os produtores com produto no ar, do que tem mais produtos ao que tem
// menos. Mesmo fundo em degradê do catálogo (/products).
export default async function ProducersPage() {
  const [producers, t] = await Promise.all([
    getPublicProducers(),
    getTranslations('producersPage'),
  ])

  return (
    <div className="bg-background bg-[linear-gradient(180deg,var(--card)_0,var(--card)_6rem,var(--background)_26rem)] bg-no-repeat">
      <div className="mx-auto max-w-340 px-4 pt-8 pb-24 lg:px-8 lg:pt-10">
        <div className="flex flex-col gap-2">
          <PageHeading>{t('title')}</PageHeading>
        </div>

        {producers.length === 0 ? (
          <div className="mt-8 flex flex-col items-start gap-3 rounded-card bg-card px-6 py-12 sm:items-center sm:text-center">
            <p className="font-display text-xl leading-tight font-medium">
              {t('empty.title')}
            </p>
            <p className="max-w-[50ch] text-[0.9375rem] leading-[1.375rem] text-muted-foreground">
              {t('empty.text')}
            </p>
            <Link href="/sell" className={cn(buttonVariants({ size: 'pill' }))}>
              {t('empty.action')}
            </Link>
          </div>
        ) : (
          <ul
            aria-label={t('list')}
            className="mt-10 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-6"
          >
            {producers.map((producer) => (
              <li key={producer.slug}>
                <ProducerCard producer={producer} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
