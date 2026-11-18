import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CatalogCard } from '@/components/catalog/CatalogCard'
import { CatalogPagination } from '@/components/catalog/CatalogPagination'
import { CatalogToolbar } from '@/components/catalog/CatalogToolbar'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  CATALOG_DEVICES,
  type CatalogFilters,
  parseCatalogParams,
} from '@/schemas/catalogSchema'
import { getCatalogPage } from '@/server/queries/catalogQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('catalogPage')
  return { title: t('meta') }
}

type SearchParams = Record<string, string | string[] | undefined>

// Catálogo: todos os produtos publicados, com os filtros na URL (pedaleira,
// tipo, estilo, preço, ordem, busca e página). Compartilhar o link compartilha
// o filtro. O fundo desce do branco do cabeçalho para o creme da página, sem
// linha: o espaço é que marca onde o cabeçalho acaba e os produtos começam.
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const filters = parseCatalogParams(await searchParams)
  const [data, t] = await Promise.all([
    getCatalogPage(filters),
    getTranslations('catalogPage'),
  ])

  const device = CATALOG_DEVICES.find((entry) => entry.slug === filters.device)
  const what = filters.type ? t(`titleType.${filters.type}`) : t('title')
  const heading = device ? t('titleFor', { what, device: device.label }) : what

  return (
    <div className="bg-background bg-[linear-gradient(180deg,var(--card)_0,var(--card)_6rem,var(--background)_26rem)] bg-no-repeat">
      <div className="mx-auto max-w-340 px-4 pt-12 pb-24 lg:px-8 lg:pt-16">
        <h1 className="font-display text-[1.75rem] leading-[1.1] lg:text-[2.75rem]">
          {heading}
        </h1>

        {data.storeEmpty ? (
          <StoreEmpty />
        ) : (
          <>
            <div className="mt-8">
              <CatalogToolbar filters={filters} facets={data.facets} />
            </div>

            <p aria-live="polite" className="sr-only">
              {t('resultCount', { count: data.total })}
            </p>

            {data.total === 0 ? (
              <NoResults filters={filters} />
            ) : (
              <>
                <h2 className="sr-only">{t('productsHeading')}</h2>
                <ul className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(13.75rem,1fr))] gap-x-5 gap-y-7">
                  {data.items.map((product) => (
                    <li key={product.id}>
                      <CatalogCard product={product} />
                    </li>
                  ))}
                </ul>
                <CatalogPagination
                  filters={filters}
                  page={data.page}
                  pageCount={data.pageCount}
                  total={data.total}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// Loja sem nenhum produto publicado: não há o que filtrar. Chama quem cria
// presets, IRs ou captures para vender.
async function StoreEmpty() {
  const t = await getTranslations('catalogPage.storeEmpty')
  return (
    <div className="mt-8 flex flex-col items-start gap-3 rounded-card bg-card px-6 py-12 sm:items-center sm:text-center">
      <p className="font-display text-xl leading-tight font-medium">{t('title')}</p>
      <p className="max-w-[50ch] text-[0.9375rem] leading-[1.375rem] text-muted-foreground">
        {t('text')}
      </p>
      <Link href="/sell" className={cn(buttonVariants({ size: 'pill' }))}>
        {t('action')}
      </Link>
    </div>
  )
}

// Os filtros ligados não têm nenhum produto: diz quais são e como sair.
async function NoResults({ filters }: { filters: CatalogFilters }) {
  const t = await getTranslations('catalogPage')
  const device = CATALOG_DEVICES.find((entry) => entry.slug === filters.device)
  const parts = [
    device?.label,
    filters.type && t(`type.${filters.type}`),
    filters.style,
    filters.price && t(`price.${filters.price}`),
    filters.q && `“${filters.q}”`,
  ].filter(Boolean)

  return (
    <div className="mt-10 flex flex-col items-center gap-3 rounded-card bg-card px-6 py-14 text-center">
      <p className="font-display text-xl leading-tight font-medium">
        {t('empty.title', {
          filters: parts.length > 0 ? parts.join(' + ') : t('empty.anyFilters'),
        })}
      </p>
      <p className="max-w-[46ch] text-[0.9375rem] leading-[1.375rem] text-muted-foreground">
        {t('empty.text')}
      </p>
      <Link href="/products" className={cn(buttonVariants({ size: 'pill' }))}>
        {t('clear')}
      </Link>
    </div>
  )
}
