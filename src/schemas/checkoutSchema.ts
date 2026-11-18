import * as z from 'zod'

// O cliente só manda QUAIS produtos quer comprar (pelo slug). Preço, comissão
// e vendedor são sempre lidos do banco no servidor — nunca confie no navegador.
export const checkoutSchema = z.object({
  items: z
    .array(z.object({ productSlug: z.string().trim().min(1).max(120) }))
    .min(1)
    .max(20),
})

export type CheckoutInput = z.infer<typeof checkoutSchema>
