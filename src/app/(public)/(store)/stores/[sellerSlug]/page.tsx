import { ArrowLeftIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ProducerCover } from '@/components/producer/ProducerCover'
import { ProductCard } from '@/components/product/ProductCard'
import { getPublicProducerProfile } from '@/server/queries/producerQueries'

export async function generateMetadata({
  params,
}: PageProps<'/stores/[sellerSlug]'>): Promise<Metadata> {
  const { sellerSlug } = await params
  const producer = await getPublicProducerProfile(sellerSlug)
  if (!producer) return {}
  const t = await getTranslations('producerProfile')
  return {
    title: t('meta', { name: producer.name }),
    description: producer.bio || undefined,
  }
}

// Perfil público do produtor: capa, foto, quem é e todos os produtos no ar.
export default async function ProducerPage({
  params,
}: PageProps<'/stores/[sellerSlug]'>) {
  const { sellerSlug } = await params
  const producer = await getPublicProducerProfile(sellerSlug)
  if (!producer) notFound()

  const [t, tCard, tList] = await Promise.all([
    getTranslations('producerProfile'),
    getTranslations('productCard'),
    getTranslations('producersPage'),
  ])

  const facts = [
    tList('count', { count: producer.productCount }),
    producer.city,
    t('since', { year: producer.since }),
  ].filter(Boolean)

  return (
    <div className="bg-background">
      <ProducerCover
        slug={producer.slug}
        name={producer.name}
        avatarUrl={producer.avatarUrl}
        coverUrl={producer.coverUrl}
        founder={producer.founder}
        founderLabel={tCard('founder')}
        social={producer.social}
        socialLabel={t('social', { name: producer.name })}
      />

      <div className="mx-auto flex max-w-340 flex-col gap-14 px-4 pt-14 pb-24 sm:pt-16 lg:px-8 lg:pt-20">
        <div className="flex flex-col gap-4">
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm leading-5 font-semibold text-muted-foreground">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          {producer.bio && (
            <p className="max-w-[64ch] text-[1.0625rem] leading-[1.65]">
              {producer.bio}
            </p>
          )}
          {producer.devices && (
            <p className="text-sm leading-5 text-muted-foreground">
              {t('devices', { devices: producer.devices })}
            </p>
          )}
        </div>

        <section aria-labelledby="produtos-titulo" className="flex flex-col gap-6">
          <h2
            id="produtos-titulo"
            className="font-display text-[1.75rem] leading-[1.1] lg:text-4xl"
          >
            {t('products', { name: producer.name })}
          </h2>
          {producer.products.length > 0 ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16.5rem),1fr))] gap-x-5 gap-y-6">
              {producer.products.map((product) => (
                <li key={product.slug}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{t('empty')}</p>
          )}
        </section>

        <Link
          href="/stores"
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-full type-label text-azul outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-azul-claro"
        >
          <ArrowLeftIcon aria-hidden className="size-4" />
          {t('back')}
        </Link>
      </div>
    </div>
  )
}
