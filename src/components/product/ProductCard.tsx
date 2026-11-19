'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { CardMedia } from '@/components/product/CardMedia'
import { FounderSeal } from '@/components/product/FounderSeal'
import {
  discountPercent,
  type ProductCardData,
} from '@/components/product/productTypes'
import { SUN_SHADOW } from '@/lib/sunShadow'
import { cn, formatCurrency } from '@/lib/utils'

// Card de produto (home, página de produto, perfil do produtor): capa ou forma
// de onda, título, pedaleira, produtor e preço. O card inteiro leva à página
// do produto (link esticado no título), o mesmo destino de "Comprar", que é
// só a pista visual.
export function ProductCard({
  product,
  className,
}: {
  product: ProductCardData
  className?: string
}) {
  const t = useTranslations('productCard')
  const locale = useLocale()

  const free = product.priceCents === 0
  const off = discountPercent(product)
  const device = product.device || t(`kind.${product.kind}`)

  return (
    <article
      className={cn(
        'group/card relative flex h-full flex-col gap-3.5 rounded-[20px] bg-card p-4 text-card-foreground has-[h3_a:focus-visible]:ring-2 has-[h3_a:focus-visible]:ring-ring',
        SUN_SHADOW,
        className,
      )}
    >
      <CardMedia seed={product.slug} coverUrl={product.coverUrl}>
        {off > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-white px-2.5 py-1 text-xs leading-4 font-bold text-preto">
            -{off}%
          </span>
        )}
        {product.founder && (
          <FounderSeal
            label={t('founder')}
            className="absolute top-2 right-2 size-10"
          />
        )}
      </CardMedia>

      <div className="flex flex-col gap-1">
        <h3 className="text-xl leading-tight wrap-anywhere">
          <Link
            href={`/products/${product.slug}`}
            className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-[20px] after:content-[''] underline-offset-3 hover:underline"
          >
            {product.title}
          </Link>
        </h3>
        <p className="text-sm leading-5 text-muted-foreground">{device}</p>
        {product.sellerName && (
          <p className="truncate text-sm leading-5 text-muted-foreground">
            {product.sellerSlug ? (
              <>
                {t('byPrefix')}{' '}
                {/* z-10: fica acima do link esticado do título, então o clique
                    no nome abre o produtor e não o produto. O hover e o anel
                    de foco do card olham só o link do título (h3 a), para não
                    acenderem junto quando o alvo é o produtor. */}
                <Link
                  href={`/stores/${product.sellerSlug}`}
                  className="relative z-10 rounded-sm text-foreground underline-offset-3 outline-none hover:underline focus-visible:underline"
                >
                  {product.sellerName}
                </Link>
              </>
            ) : (
              t('by', { seller: product.sellerName })
            )}
          </p>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          {off > 0 && product.compareAtCents && (
            <s className="text-xs leading-4 text-muted-foreground">
              {formatCurrency(product.compareAtCents, { locale })}
            </s>
          )}
          <span className="text-xl leading-6 font-extrabold whitespace-nowrap tabular-nums">
            {free ? t('free') : formatCurrency(product.priceCents, { locale })}
          </span>
        </div>
        <span
          aria-hidden
          className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-background px-5 text-[0.9375rem] font-semibold text-foreground group-has-[h3_a:hover]/card:bg-accent"
        >
          {t(free ? 'download' : 'buy')}
        </span>
      </div>
    </article>
  )
}
