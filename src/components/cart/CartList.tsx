'use client'

import { XIcon } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useCart } from '@/hooks/useCart'
import { cn, formatCurrency } from '@/lib/utils'
import { useCartStore } from '@/stores/cartStore'

// Carrinho local: itens guardados para comprar depois. Preço e
// disponibilidade são conferidos no servidor ao finalizar. Sem quantidade:
// produto digital, um de cada.
export function CartList() {
  const t = useTranslations('cartPage')
  const locale = useLocale()
  const { items } = useCart()
  const remove = useCartStore((state) => state.remove)
  const total = items.reduce((sum, item) => sum + item.priceCents, 0)
  const checkoutHref = `/checkout?${items
    .map((item) => `produto=${encodeURIComponent(item.slug)}`)
    .join('&')}`

  if (items.length === 0) {
    return (
      <Card className="max-w-[36rem] items-start gap-4 rounded-card p-6 ring-0 sm:p-8">
        <h2 className="font-display text-xl">{t('emptyTitle')}</h2>
        <p className="text-[0.9375rem] leading-6 text-ardosia">{t('emptyBody')}</p>
        <Link href="/products" className={cn(buttonVariants({ size: 'lg' }))}>
          {t('emptyCta')}
        </Link>
      </Card>
    )
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_auto_21rem] lg:gap-12">
      <ul className="flex min-w-0 flex-col">
        {items.map((item, index) => (
          <li key={item.id} className="flex flex-col">
            <div
              className={cn(
                'flex items-center gap-3 py-5 sm:gap-5',
                index === 0 && 'pt-0',
              )}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('remove', { title: item.title })}
                onClick={() => remove(item.id)}
                className="shrink-0 rounded-full text-ardosia hover:text-foreground"
              >
                <XIcon aria-hidden className="size-5" />
              </Button>
              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-linear-135 from-ardosia to-celeste sm:size-20">
                {item.coverUrl ? (
                  // biome-ignore lint/performance/noImgElement: URL pública do R2, sem otimização do Next
                  <img
                    src={item.coverUrl}
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                  />
                ) : null}
              </div>
              <Link
                href={`/products/${item.slug}`}
                className="min-w-0 flex-1 rounded-sm text-base font-semibold wrap-anywhere outline-none hover:text-azul focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-azul-claro"
              >
                {item.title}
              </Link>
              <span className="shrink-0 text-lg font-bold tabular-nums">
                {item.priceCents === 0
                  ? t('free')
                  : formatCurrency(item.priceCents, { locale })}
              </span>
            </div>
            <Separator />
          </li>
        ))}
      </ul>

      <Separator orientation="vertical" className="hidden lg:block" />

      <aside aria-label={t('summary')} className="flex flex-col gap-5">
        <h2 className="font-display text-xl">{t('summary')}</h2>
        <div className="flex items-baseline justify-between gap-4 text-[0.9375rem] text-ardosia">
          <span>{t('items', { count: items.length })}</span>
          <span className="tabular-nums">{formatCurrency(total, { locale })}</span>
        </div>
        <Separator className="data-horizontal:h-0.5 bg-foreground" />
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-base font-semibold">{t('total')}</span>
          <span className="font-display text-[1.75rem] leading-none tabular-nums">
            {formatCurrency(total, { locale })}
          </span>
        </div>
        <Link
          href={checkoutHref}
          className={cn(buttonVariants({ size: 'lg' }), 'mt-2 h-12 w-full font-bold')}
        >
          {t('checkout')}
        </Link>
        <Link
          href="/products"
          className="inline-flex min-h-11 items-center justify-center rounded-sm text-sm font-medium text-ardosia outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('continue')}
        </Link>
        <p className="text-sm leading-[1.3125rem] text-ardosia">{t('note')}</p>
      </aside>
    </div>
  )
}
