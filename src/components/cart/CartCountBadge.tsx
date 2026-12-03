'use client'

import { useTranslations } from 'next-intl'
import { useCart } from '@/hooks/useCart'

// "2 itens" ao lado do título da página do carrinho. Só aparece com itens, e
// depois da hidratação (o servidor não sabe o que há no localStorage).
export function CartCountBadge() {
  const t = useTranslations('cartPage')
  const { count } = useCart()
  if (count === 0) return null
  return (
    <span className="flex h-6 items-center rounded-full bg-ardosia/10 px-2.5 text-sm font-semibold text-ardosia">
      {t('items', { count })}
    </span>
  )
}
