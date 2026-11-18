'use client'

import { useSyncExternalStore } from 'react'
import { type CartItem, useCartStore } from '@/stores/cartStore'

const EMPTY: CartItem[] = []

function subscribe(onChange: () => void) {
  return useCartStore.persist.onFinishHydration(onChange)
}

/**
 * Carrinho pronto pra tela. Antes do persist (localStorage) ser lido no
 * client, o servidor e a primeira renderização veem um carrinho vazio, então
 * contagem e "já está no carrinho" só aparecem depois da hidratação (sem
 * diferença entre o HTML do servidor e o do cliente).
 */
export function useCart() {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => useCartStore.persist.hasHydrated(),
    () => false,
  )
  const stored = useCartStore((state) => state.items)
  const toggle = useCartStore((state) => state.toggle)
  const items = hydrated ? stored : EMPTY

  return {
    items,
    count: items.length,
    has: (id: string) => items.some((item) => item.id === id),
    toggle,
  }
}
