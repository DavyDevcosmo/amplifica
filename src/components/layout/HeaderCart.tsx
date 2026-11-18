'use client'

import { ShoppingCartIcon } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { buttonVariants } from '@/components/ui/button'
import { useCart } from '@/hooks/useCart'
import { cn } from '@/lib/utils'

// Carrinho do cabeçalho: ícone com o nome embaixo (a partir de lg) e a
// contagem num selo azul quando há itens. A contagem vem do carrinho local.
export function HeaderCart({ className }: { className?: string }) {
  const t = useTranslations('nav')
  const { count } = useCart()

  return (
    <Link
      href="/cart"
      aria-label={t('cartCount', { count })}
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'lg' }),
        'relative h-11 min-w-11 px-2 text-xs font-medium lg:h-14 lg:min-w-16 lg:flex-col lg:gap-1',
        className,
      )}
    >
      <ShoppingCartIcon aria-hidden className="size-5.5" />
      <span className="hidden lg:inline">{t('cart')}</span>
      {count > 0 && (
        <span
          aria-hidden
          className="absolute top-0.5 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-azul px-1 text-[0.6875rem] leading-none font-bold text-white tabular-nums lg:top-1.5 lg:right-3"
        >
          {count}
        </span>
      )}
    </Link>
  )
}
