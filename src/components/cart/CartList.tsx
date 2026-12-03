'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ProducerAvatar } from '@/components/producer/ProducerAvatar'
import { CardMedia } from '@/components/product/CardMedia'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { useCart } from '@/hooks/useCart'
import { SUN_SHADOW } from '@/lib/sunShadow'
import { cn, formatCurrency } from '@/lib/utils'
import { type CartItem, useCartStore } from '@/stores/cartStore'

const isSelected = (item: CartItem) => item.selected !== false

// Carrinho local: itens guardados para comprar depois. Preço e
// disponibilidade são conferidos no servidor ao finalizar. Sem quantidade:
// produto digital, um de cada. Cada item tem uma caixa para entrar ou não na
// compra; o resumo e o link do checkout levam só os marcados.
export function CartList({ heading }: { heading: ReactNode }) {
  const t = useTranslations('cartPage')
  const locale = useLocale()
  const { items } = useCart()
  const remove = useCartStore((state) => state.remove)
  const setSelected = useCartStore((state) => state.setSelected)
  const fillDetails = useCartStore((state) => state.fillDetails)
  // Itens guardados antes de a linha mostrar o produtor chegam sem ele: busca
  // uma vez, por slug, e completa o carrinho.
  const missing = items
    .filter((item) => !item.sellerName)
    .map((item) => item.slug)
    .join(',')
  useEffect(() => {
    if (!missing) return
    let cancelled = false
    import('@/actions/cartActions')
      .then(({ getCartItemDetailsAction }) =>
        getCartItemDetailsAction(missing.split(',')),
      )
      .then((result) => {
        if (!cancelled && result.success) fillDetails(result.data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [missing, fillDetails])
  const picked = items.filter(isSelected)
  const total = picked.reduce((sum, item) => sum + item.priceCents, 0)
  const checkoutHref = `/checkout?${picked
    .map((item) => `produto=${encodeURIComponent(item.slug)}`)
    .join('&')}`

  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {heading}
        <Card className="max-w-[36rem] items-start gap-4 rounded-card p-6 ring-0 sm:p-8">
          <h2 className="font-display text-xl">{t('emptyTitle')}</h2>
          <p className="text-[0.9375rem] leading-6 text-ardosia">{t('emptyBody')}</p>
          <Link href="/products" className={cn(buttonVariants({ size: 'lg' }))}>
            {t('emptyCta')}
          </Link>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-8 lg:flex-row">
      <section
        className={cn(
          'w-full min-w-0 flex-1 rounded-card bg-card p-5 text-card-foreground md:p-6',
          SUN_SHADOW,
        )}
      >
        <div className="flex min-w-0 items-center gap-3">{heading}</div>
        <p className="pt-2 pb-1.5 text-right text-sm text-ardosia">{t('price')}</p>
        <Separator className="bg-foreground/12" />
        <ul className="flex flex-col">
          {items.map((item) => (
            <CartRow
              key={item.id}
              item={item}
              locale={locale}
              onSelect={(selected) => setSelected(item.id, selected)}
              onRemove={() => remove(item.id)}
            />
          ))}
        </ul>
        <p className="pt-5 text-right text-base text-ardosia">
          {t('subtotal', { count: picked.length })}:{' '}
          <span className="font-bold text-card-foreground tabular-nums">
            {formatCurrency(total, { locale })}
          </span>
        </p>
      </section>

      <aside
        aria-label={t('summary')}
        className="w-full shrink-0 lg:sticky lg:top-24 lg:w-[22.5rem]"
      >
        <div
          className={cn(
            'flex flex-col gap-5 rounded-card bg-card p-6 text-card-foreground',
            SUN_SHADOW,
          )}
        >
          <h2 className="font-display text-2xl">{t('summary')}</h2>
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4 text-base text-ardosia">
              <span>{t('subtotal', { count: picked.length })}</span>
              <span className="tabular-nums">{formatCurrency(total, { locale })}</span>
            </div>
            <Separator />
            <div className="flex items-end justify-between gap-4">
              <span className="text-lg font-semibold">{t('total')}</span>
              <span className="text-4xl leading-none font-bold tabular-nums">
                {formatCurrency(total, { locale })}
              </span>
            </div>
          </div>
          {picked.length > 0 ? (
            <Link
              href={checkoutHref}
              className={cn(buttonVariants({ size: 'lg' }), 'h-12 w-full font-bold')}
            >
              {t('checkout')}
            </Link>
          ) : (
            <>
              <Button
                type="button"
                size="lg"
                disabled
                className="h-12 w-full font-bold"
              >
                {t('checkout')}
              </Button>
              <p className="sr-only" role="status">
                {t('noneSelected')}
              </p>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}

function CartRow({
  item,
  locale,
  onSelect,
  onRemove,
}: {
  item: CartItem
  locale: string
  onSelect: (selected: boolean) => void
  onRemove: () => void
}) {
  const t = useTranslations('cartPage')
  const selected = isSelected(item)
  const free = item.priceCents === 0
  const hasOldPrice = (item.compareAtCents ?? 0) > item.priceCents && !free
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  // Copia o link do produto; se o navegador não deixar, o texto não muda.
  async function share() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/products/${item.slug}`,
      )
    } catch {
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }

  return (
    <li className="flex flex-col gap-4 border-b border-foreground/12 pt-6 pb-9 md:flex-row md:gap-6">
      <div className="h-32 w-full shrink-0 overflow-hidden md:h-36 md:w-44">
        <CardMedia seed={item.slug} coverUrl={item.coverUrl} fill>
          <span className="absolute top-3 left-3 z-10 grid size-7 place-items-center rounded-md bg-white shadow-sm">
            <Checkbox
              checked={selected}
              onCheckedChange={(next) => onSelect(next === true)}
              aria-label={t('include', { title: item.title })}
              className="size-5"
            />
          </span>
        </CardMedia>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Link
            href={`/products/${item.slug}`}
            className="rounded-sm text-lg leading-tight font-normal wrap-anywhere outline-none hover:text-azul focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-azul-claro"
          >
            {item.title}
          </Link>
          {item.description ? (
            <p className="line-clamp-1 text-sm leading-5 text-ardosia">
              {item.description}
            </p>
          ) : null}
          {item.sellerName ? (
            <div className="mt-2.5 flex min-w-0 items-center gap-2 text-sm">
              <span className="shrink-0 text-xs text-ardosia">{t('soldBy')}</span>
              <ProducerAvatar
                name={item.sellerName}
                url={item.sellerAvatarUrl}
                className="size-5 shrink-0"
                initialsClassName="text-[0.5rem]"
              />
              {item.sellerSlug ? (
                <Link
                  href={`/stores/${item.sellerSlug}`}
                  className="truncate rounded-sm text-azul underline-offset-3 outline-none hover:underline focus-visible:underline dark:text-azul-claro"
                >
                  {item.sellerName}
                </Link>
              ) : (
                <span className="truncate">{item.sellerName}</span>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={share}
            aria-label={t('shareLabel', { title: item.title })}
            className="min-h-6 rounded-sm text-ardosia outline-none hover:text-azul focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-azul-claro"
          >
            {copied ? t('copied') : t('share')}
          </button>
          <span aria-hidden className="h-3 w-[0.5px] bg-ardosia/30" />
          <button
            type="button"
            onClick={onRemove}
            aria-label={t('remove', { title: item.title })}
            className="min-h-6 rounded-sm text-ardosia outline-none hover:text-azul focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-azul-claro"
          >
            {t('delete')}
          </button>
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col items-start md:w-36 md:items-end">
        {hasOldPrice ? (
          <s className="text-xs leading-4 text-ardosia tabular-nums">
            {formatCurrency(item.compareAtCents ?? 0, { locale })}
          </s>
        ) : null}
        <span className="text-lg font-bold tabular-nums">
          {free ? t('free') : formatCurrency(item.priceCents, { locale })}
        </span>
      </div>
    </li>
  )
}
