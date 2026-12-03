'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ProducerAvatar } from '@/components/producer/ProducerAvatar'
import { CardMedia } from '@/components/product/CardMedia'
import { ClaimFreeButton } from '@/components/product/ClaimFreeButton'
import { FounderSeal } from '@/components/product/FounderSeal'
import {
  discountPercent,
  type ProductCardData,
} from '@/components/product/productTypes'
import { Button, buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useBuyNow } from '@/hooks/useBuyNow'
import { SUN_SHADOW } from '@/lib/sunShadow'
import { cn, formatCurrency } from '@/lib/utils'

// Card de produto (home, catálogo, página de produto, perfil do produtor).
// A capa é a protagonista: 2:1 no celular e 16:10 de ponta a ponta no topo (sem capa, a forma de
// onda do produto). Abaixo vêm pedaleira e tipo, título, descrição curta,
// "Feito por" + produtor e, no rodapé, preço e comprar. O card inteiro leva à
// página do produto (link esticado no título); o produtor e o botão de comprar
// ficam acima desse link. `demo` (vitrine de exemplo) deixa o botão só como
// desenho e não renderiza nenhum link (título e produtor viram texto).
export function ProductCard({
  product,
  className,
  demo = false,
}: {
  product: ProductCardData
  className?: string
  demo?: boolean
}) {
  const t = useTranslations('productCard')
  const locale = useLocale()
  const { buy, busy, error } = useBuyNow(product.slug)

  const free = product.priceCents === 0
  const off = discountPercent(product)
  const kind = t(`kind.${product.kind}`)
  const device = product.device || null

  return (
    <article
      className={cn(
        'group/card relative flex h-full flex-col overflow-hidden rounded-[20px] bg-card text-card-foreground has-[h3_a:focus-visible]:ring-2 has-[h3_a:focus-visible]:ring-ring',
        SUN_SHADOW,
        className,
      )}
    >
      <CardMedia seed={product.slug} coverUrl={product.coverUrl} bleed>
        {off > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-white px-2.5 py-1 text-xs leading-4 font-bold text-preto">
            -{off}%
          </span>
        )}
        {product.founder && (
          <FounderSeal label={t('founder')} className="absolute top-2 right-2 size-9" />
        )}
      </CardMedia>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex flex-col gap-1.5">
          <ul className="flex flex-wrap items-center gap-1.5 text-xs leading-4 font-medium">
            {device && (
              <li className="rounded-md bg-azul/10 px-1.5 py-0.5 text-azul-forte dark:text-azul-claro">
                {device}
              </li>
            )}
            <li className="rounded-md bg-muted px-1.5 py-0.5 text-muted-foreground">
              {kind}
            </li>
          </ul>
          <h3 className="line-clamp-2 text-base leading-snug font-semibold [font-stretch:100%] wrap-anywhere">
            {demo ? (
              product.title
            ) : (
              <Link
                href={`/products/${product.slug}`}
                className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-[20px] after:content-[''] underline-offset-3 hover:underline"
              >
                {product.title}
              </Link>
            )}
          </h3>
          <p className="line-clamp-1 text-sm leading-5 text-muted-foreground wrap-anywhere">
            {product.description}
          </p>
        </div>

        {product.sellerName && (
          <div className="flex flex-col gap-1 border-t border-border/30 pt-2.5">
            <span className="text-xs leading-4 text-muted-foreground">
              {t('madeBy')}
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <ProducerAvatar
                name={product.sellerName}
                url={product.sellerAvatarUrl}
                className="size-7 shrink-0"
                initialsClassName="text-[0.625rem]"
              />
              {product.sellerSlug && !demo ? (
                /* z-10: fica acima do link esticado do título, então o clique no
                   nome abre o produtor e não o produto. */
                <Link
                  href={`/stores/${product.sellerSlug}`}
                  className="relative z-10 truncate rounded-sm text-[0.8125rem] leading-5 font-semibold text-foreground underline-offset-3 outline-none hover:underline focus-visible:underline"
                >
                  {product.sellerName}
                </Link>
              ) : (
                <span className="truncate text-[0.8125rem] leading-5 font-semibold text-foreground">
                  {product.sellerName}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-col">
            {off > 0 && product.compareAtCents && (
              <s className="text-xs leading-4 text-muted-foreground">
                {formatCurrency(product.compareAtCents, { locale })}
              </s>
            )}
            <span className="text-lg leading-6 font-bold whitespace-nowrap tabular-nums">
              {free ? t('free') : formatCurrency(product.priceCents, { locale })}
            </span>
          </div>

          {demo ? (
            <span
              aria-hidden
              className={cn(buttonVariants({ size: 'lg' }), 'h-10 px-4 text-sm')}
            >
              {t(free ? 'download' : 'buy')}
            </span>
          ) : free ? (
            <ClaimFreeButton
              slug={product.slug}
              size="lg"
              aria-label={t('downloadLabel', { title: product.title })}
              className="relative z-10 h-10 px-4 text-sm"
            >
              {t('download')}
            </ClaimFreeButton>
          ) : (
            <Button
              type="button"
              size="lg"
              disabled={busy}
              onClick={buy}
              aria-label={t('buyLabel', { title: product.title })}
              className="relative z-10 h-10 px-4 text-sm"
            >
              {busy ? <Spinner aria-hidden /> : null}
              {t('buy')}
            </Button>
          )}
        </div>

        {error ? (
          <p role="alert" className="text-xs leading-4 text-destructive-strong">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  )
}
