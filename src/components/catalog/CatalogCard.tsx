'use client'

import { CheckIcon, ShoppingCartIcon } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type { CatalogCardData } from '@/components/catalog/catalogTypes'
import { useCart } from '@/hooks/useCart'
import { cn, formatCurrency } from '@/lib/utils'

// Card do catálogo: foto, pedaleira, título, vendedor, preço e carrinho. O
// card inteiro leva à página do produto (link esticado no título); o botão de
// carrinho fica acima dele. Sem borda: a sombra suave separa do fundo.
export function CatalogCard({ product }: { product: CatalogCardData }) {
  const t = useTranslations('catalogPage.card')
  const locale = useLocale()
  const cart = useCart()

  const inCart = cart.has(product.id)
  const price =
    product.priceCents === 0
      ? t('free')
      : formatCurrency(product.priceCents, { locale })

  return (
    <article className="group/card relative flex h-full flex-col overflow-hidden rounded-[16px] bg-card text-card-foreground shadow-[0_1px_2px_rgba(10,22,38,.06),0_10px_28px_rgba(10,22,38,.08)] transition-[transform,box-shadow] duration-200 ease-out has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(10,22,38,.06),0_16px_36px_rgba(10,22,38,.12)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:ring-1 dark:ring-white/10">
      <div className="relative aspect-4/3 shrink-0 bg-linear-135 from-ardosia to-celeste">
        {product.coverUrl ? (
          // biome-ignore lint/performance/noImgElement: URL pública do R2, sem otimização do Next
          <img
            src={product.coverUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        ) : null}
        {product.device && (
          <span className="absolute top-2.5 left-2.5 inline-flex min-h-6.5 items-center rounded-full bg-white/95 px-2.5 text-xs font-medium text-noite">
            {product.device}
            {product.moreDevices > 0 && (
              <span className="ml-1 text-ardosia">+{product.moreDevices}</span>
            )}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3.5 pt-3.5 pb-3.5">
        <h3 className="text-[0.9375rem] leading-5 font-semibold tracking-[-0.005em] wrap-anywhere">
          <Link
            href={`/products/${product.slug}`}
            aria-label={t('open', {
              title: product.title,
              price,
              seller: product.seller,
            })}
            className="rounded-sm outline-none after:absolute after:inset-0 after:content-[''] group-hover/card:underline group-hover/card:underline-offset-3"
          >
            {product.title}
          </Link>
        </h3>
        <p className="mt-1 truncate text-[0.8125rem] leading-4.5 text-muted-foreground">
          {t('by', { seller: product.seller })}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className="text-[1.1875rem] leading-6 font-bold tracking-[-0.01em] whitespace-nowrap tabular-nums">
            {price}
          </span>
          <button
            type="button"
            aria-pressed={inCart}
            aria-label={t(inCart ? 'removeFromCart' : 'addToCart', {
              title: product.title,
            })}
            title={t(inCart ? 'inCartHint' : 'addHint')}
            onClick={() =>
              cart.toggle({
                id: product.id,
                slug: product.slug,
                title: product.title,
                priceCents: product.priceCents,
                coverUrl: product.coverUrl,
              })
            }
            className={cn(
              'relative z-10 grid h-11 w-12 shrink-0 place-items-center rounded-xl border-[1.5px] bg-transparent outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px motion-reduce:transition-none',
              inCart
                ? 'border-azul text-azul hover:bg-azul/10 dark:border-azul-claro dark:text-azul-claro'
                : 'border-foreground/70 text-foreground hover:border-azul hover:bg-azul/10 hover:text-azul dark:hover:border-azul-claro dark:hover:text-azul-claro',
            )}
          >
            {inCart ? (
              <CheckIcon aria-hidden className="size-5" strokeWidth={2.5} />
            ) : (
              <ShoppingCartIcon aria-hidden className="size-5" />
            )}
          </button>
        </div>
      </div>
    </article>
  )
}
