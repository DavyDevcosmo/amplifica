'use client'

import { useEffect } from 'react'
import { useCartStore } from '@/stores/cartStore'

// Não renderiza nada: amarra o carrinho local à conta logada. Espera o
// localStorage ser lido antes, senão o `ownerId` salvo ainda não existe.
export function CartOwnerSync({ userId }: { userId: string | null }) {
  useEffect(() => {
    const { persist, getState } = useCartStore
    if (persist.hasHydrated()) {
      getState().syncOwner(userId)
      return
    }
    return persist.onFinishHydration(() => getState().syncOwner(userId))
  }, [userId])
  return null
}
