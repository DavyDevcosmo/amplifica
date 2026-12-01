'use client'

import { useEffect } from 'react'
import { useCartStore } from '@/stores/cartStore'

// Não renderiza nada: depois de uma compra paga, tira do carrinho local o que
// foi comprado. Espera o localStorage ser lido, senão o carrinho salvo ainda
// não está no store e nada seria removido.
export function ClearPurchasedFromCart({ slugs }: { slugs: string[] }) {
  const key = slugs.join('|')

  useEffect(() => {
    const purchased = new Set(key ? key.split('|') : [])
    function clear() {
      const { items, remove } = useCartStore.getState()
      for (const item of items) if (purchased.has(item.slug)) remove(item.id)
    }
    const { persist } = useCartStore
    if (persist.hasHydrated()) {
      clear()
      return
    }
    return persist.onFinishHydration(clear)
  }, [key])
  return null
}
