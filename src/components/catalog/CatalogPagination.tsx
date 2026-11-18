import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { pageWindow } from '@/components/catalog/pageWindow'
import { cn } from '@/lib/utils'
import {
  CATALOG_PAGE_SIZE,
  type CatalogFilters,
  catalogHref,
} from '@/schemas/catalogSchema'

const control =
  'inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-3 text-sm font-semibold tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

// Paginação de baixo do catálogo: "Mostrando 1–20 de 47" e a lista de páginas.
// Cada página é um link (a URL guarda os filtros e a página).
export async function CatalogPagination({
  filters,
  page,
  pageCount,
  total,
}: {
  filters: CatalogFilters
  page: number
  pageCount: number
  total: number
}) {
  const t = await getTranslations('catalogPage.pagination')
  const from = (page - 1) * CATALOG_PAGE_SIZE + 1
  const to = Math.min(page * CATALOG_PAGE_SIZE, total)
  const href = (n: number) => catalogHref(filters, { page: n })

  return (
    <nav
      aria-label={t('label')}
      className="mt-12 flex flex-wrap items-center justify-between gap-4"
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        {t('showing', { from, to, total })}
      </p>

      {pageCount > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              aria-label={t('previous')}
              className={cn(control, 'hover:bg-muted')}
            >
              <ChevronLeftIcon aria-hidden className="size-4" strokeWidth={2.25} />
            </Link>
          ) : (
            <span aria-hidden className={cn(control, 'text-muted-foreground/50')}>
              <ChevronLeftIcon aria-hidden className="size-4" strokeWidth={2.25} />
            </span>
          )}

          {pageWindow(page, pageCount).map((item, index) =>
            item === 'gap' ? (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: reticências não têm identidade própria
                key={`gap-${index}`}
                aria-hidden
                className="grid h-11 w-8 place-items-center text-muted-foreground"
              >
                …
              </span>
            ) : item === page ? (
              <Link
                key={item}
                href={href(item)}
                aria-current="page"
                aria-label={t('current', { page: item })}
                className={cn(control, 'bg-azul text-white')}
              >
                {item}
              </Link>
            ) : (
              <Link
                key={item}
                href={href(item)}
                aria-label={t('page', { page: item })}
                className={cn(control, 'hover:bg-muted')}
              >
                {item}
              </Link>
            ),
          )}

          {page < pageCount ? (
            <Link
              href={href(page + 1)}
              aria-label={t('next')}
              className={cn(control, 'pr-2 hover:bg-muted')}
            >
              {t('nextShort')}
              <ChevronRightIcon aria-hidden className="size-4" strokeWidth={2.25} />
            </Link>
          ) : (
            <span aria-hidden className={cn(control, 'pr-2 text-muted-foreground/50')}>
              {t('nextShort')}
              <ChevronRightIcon aria-hidden className="size-4" strokeWidth={2.25} />
            </span>
          )}
        </div>
      )}
    </nav>
  )
}
