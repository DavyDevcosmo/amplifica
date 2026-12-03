'use client'

import { useLocale, useTranslations } from 'next-intl'
import { CardMedia } from '@/components/product/CardMedia'
import { formatCurrency } from '@/lib/utils'
import type { ProductDraftInput } from '@/schemas/productSchema'

// Prévia do card da loja enquanto o vendedor preenche. Mesmo visual do
// `ProductCard` da vitrine (capa ou forma de onda, título, tipo e preço), sem
// link: o produto ainda não tem página.
export function StorePreviewCard({
  draft,
  coverUrl,
}: {
  draft: ProductDraftInput
  coverUrl: string | null
}) {
  const t = useTranslations('seller.productForm')
  const locale = useLocale()
  const free = draft.free ?? false
  const kinds = (draft.kinds ?? [])
    .map((kind) =>
      kind === 'OTHER' && draft.kindOther
        ? draft.kindOther
        : t(`info.kinds.${kind}.label`),
    )
    .join(' + ')
  const title = draft.title?.trim() || t('preview.titlePlaceholder')

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-5 font-semibold text-muted-foreground">
        {t('preview.eyebrow')}
      </p>
      <article className="flex flex-col overflow-hidden rounded-[20px] bg-card text-card-foreground">
        <CardMedia seed={title} coverUrl={coverUrl ?? undefined} bleed />
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-xl leading-tight wrap-anywhere">{title}</h3>
            <p className="text-sm leading-5 text-muted-foreground">
              {kinds || t('preview.kindPlaceholder')}
            </p>
            {draft.shortDescription?.trim() ? (
              <p className="line-clamp-3 text-sm leading-5 text-muted-foreground wrap-anywhere">
                {draft.shortDescription.trim()}
              </p>
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xl leading-6 font-extrabold whitespace-nowrap tabular-nums">
              {free
                ? t('preview.free')
                : formatCurrency(draft.priceCents ?? 0, { locale })}
            </span>
            <span className="inline-flex h-11 shrink-0 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
              {free ? t('preview.download') : t('preview.buy')}
            </span>
          </div>
        </div>
      </article>
    </div>
  )
}
