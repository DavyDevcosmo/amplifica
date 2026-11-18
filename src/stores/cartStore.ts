import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// Carrinho = rascunho local do navegador, nunca a fonte de verdade do pedido
// (isso é o Prisma). Guarda só o que a tela precisa mostrar; preço, vendedor
// e disponibilidade são conferidos no servidor ao finalizar. Sem quantidade:
// produto digital, um de cada.
export type CartItem = {
  id: string
  slug: string
  title: string
  priceCents: number
  coverUrl?: string
}

type CartState = {
  items: CartItem[]
  /** Adiciona se não está no carrinho, remove se está. */
  toggle: (item: CartItem) => void
  remove: (id: string) => void
  clear: () => void
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      toggle: (item) =>
        set((state) =>
          state.items.some((entry) => entry.id === item.id)
            ? { items: state.items.filter((entry) => entry.id !== item.id) }
            : { items: [...state.items, item] },
        ),
      remove: (id) =>
        set((state) => ({ items: state.items.filter((entry) => entry.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'amplifica-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
)
