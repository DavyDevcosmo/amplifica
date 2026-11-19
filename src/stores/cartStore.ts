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
  /** Conta dona do carrinho (null = visitante). */
  ownerId: string | null
  /** Adiciona se não está no carrinho, remove se está. */
  toggle: (item: CartItem) => void
  remove: (id: string) => void
  clear: () => void
  /**
   * Liga o carrinho à conta logada. O localStorage é do navegador, não da
   * conta: ao trocar de usuário (ou sair) o carrinho antigo é descartado.
   * Itens de visitante passam para quem entrar em seguida.
   */
  syncOwner: (userId: string | null) => void
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      ownerId: null,
      toggle: (item) =>
        set((state) =>
          state.items.some((entry) => entry.id === item.id)
            ? { items: state.items.filter((entry) => entry.id !== item.id) }
            : { items: [...state.items, item] },
        ),
      remove: (id) =>
        set((state) => ({ items: state.items.filter((entry) => entry.id !== id) })),
      clear: () => set({ items: [] }),
      syncOwner: (userId) =>
        set((state) => {
          if (state.ownerId === userId) return state
          if (state.ownerId === null) return { ownerId: userId }
          return { ownerId: userId, items: [] }
        }),
    }),
    {
      name: 'amplifica-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, ownerId: state.ownerId }),
    },
  ),
)
