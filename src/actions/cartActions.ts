'use server'

import * as z from 'zod'
import { type ActionResult, ok } from '@/lib/actionResult'
import { invalidInputFailure } from '@/lib/authErrors'
import { getPublishedCardsBySlugs } from '@/server/queries/storefrontQueries'
import type { CartItem } from '@/stores/cartStore'

const slugsSchema = z.array(z.string().trim().min(1).max(120)).max(50)

export type CartItemDetails = Pick<
  CartItem,
  'slug' | 'description' | 'sellerName' | 'sellerSlug' | 'sellerAvatarUrl' | 'coverUrl'
>

/**
 * Descrição e produtor dos itens do carrinho. O carrinho local é um rascunho
 * do navegador: itens guardados antes de a linha mostrar o produtor chegam sem
 * ele, e a tela completa a partir daqui. Dado público da loja, sem login.
 */
export async function getCartItemDetailsAction(
  input: string[],
): Promise<ActionResult<CartItemDetails[]>> {
  const parsed = slugsSchema.safeParse(input)
  if (!parsed.success) return invalidInputFailure(parsed.error.issues[0]?.message)
  const cards = await getPublishedCardsBySlugs(parsed.data)
  return ok(
    cards.map((card) => ({
      slug: card.slug,
      description: card.description,
      sellerName: card.sellerName,
      sellerSlug: card.sellerSlug,
      sellerAvatarUrl: card.sellerAvatarUrl,
      coverUrl: card.coverUrl,
    })),
  )
}
