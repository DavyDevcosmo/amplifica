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
  // O resto só enfeita a linha do carrinho. Itens guardados antes destes campos
  // existirem não os têm, e a tela esconde o que falta.
  description?: string
  compareAtCents?: number
  sellerName?: string
  sellerSlug?: string
  sellerAvatarUrl?: string
  /** Marcado para entrar na compra. Sem o campo, conta como marcado. */
  selected?: boolean
}

type CartState = {
  items: CartItem[]
  /** Conta dona do carrinho (null = visitante). */
  ownerId: string | null
  /** Adiciona se não está no carrinho, remove se está. */
  toggle: (item: CartItem) => void
  remove: (id: string) => void
  /** Marca ou desmarca o item para a compra, sem tirá-lo do carrinho. */
  setSelected: (id: string, selected: boolean) => void
  /** Completa itens guardados sem descrição/produtor. Nunca troca o preço. */
  fillDetails: (
    details: Array<
      Pick<
        CartItem,
        | 'slug'
        | 'description'
        | 'sellerName'
        | 'sellerSlug'
        | 'sellerAvatarUrl'
        | 'coverUrl'
      >
    >,
  ) => void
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
      setSelected: (id, selected) =>
        set((state) => ({
          items: state.items.map((entry) =>
            entry.id === id ? { ...entry, selected } : entry,
          ),
        })),
      fillDetails: (details) =>
        set((state) => ({
          items: state.items.map((entry) => {
            const found = details.find((detail) => detail.slug === entry.slug)
            if (!found) return entry
            return {
              ...entry,
              description: entry.description ?? found.description,
              sellerName: entry.sellerName ?? found.sellerName,
              sellerSlug: entry.sellerSlug ?? found.sellerSlug,
              sellerAvatarUrl: entry.sellerAvatarUrl ?? found.sellerAvatarUrl,
              coverUrl: entry.coverUrl ?? found.coverUrl,
            }
          }),
        })),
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
