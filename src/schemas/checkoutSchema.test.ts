import { describe, expect, test } from 'vitest'
import { checkoutSchema } from './checkoutSchema'

const items = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ productSlug: `produto-${i}` }))

describe('checkoutSchema', () => {
  test('aceita 1 item', () => {
    expect(checkoutSchema.safeParse({ items: items(1) }).success).toBe(true)
  })

  test('aceita 20 itens e recusa 21', () => {
    expect(checkoutSchema.safeParse({ items: items(20) }).success).toBe(true)
    expect(checkoutSchema.safeParse({ items: items(21) }).success).toBe(false)
  })

  test('recusa lista vazia e entrada sem items', () => {
    expect(checkoutSchema.safeParse({ items: [] }).success).toBe(false)
    expect(checkoutSchema.safeParse({}).success).toBe(false)
    expect(checkoutSchema.safeParse(null).success).toBe(false)
  })

  test('slug: 1 a 120 caracteres, com trim', () => {
    const slug = (productSlug: string) =>
      checkoutSchema.safeParse({ items: [{ productSlug }] })
    expect(slug('a'.repeat(120)).success).toBe(true)
    expect(slug('a'.repeat(121)).success).toBe(false)
    expect(slug('').success).toBe(false)
    expect(slug('   ').success).toBe(false)
    const trimmed = slug('  meu-slug  ')
    expect(trimmed.success && trimmed.data.items[0].productSlug).toBe('meu-slug')
  })

  test('recusa slug que não é string', () => {
    expect(checkoutSchema.safeParse({ items: [{ productSlug: 1 }] }).success).toBe(
      false,
    )
  })

  test('campos extras (preço vindo do navegador) são descartados', () => {
    const r = checkoutSchema.safeParse({
      items: [{ productSlug: 'a', priceCents: 1 }],
    })
    expect(r.success && r.data.items[0]).toEqual({ productSlug: 'a' })
  })
})
