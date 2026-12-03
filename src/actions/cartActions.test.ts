import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getPublishedCardsBySlugs = vi.fn()

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('@/server/queries/storefrontQueries', () => ({ getPublishedCardsBySlugs }))

const { getCartItemDetailsAction } = await import('./cartActions')

beforeEach(() => {
  vi.resetAllMocks()
})

describe('getCartItemDetailsAction', () => {
  test('devolve descrição e produtor de cada slug, sem preço nem outros campos', async () => {
    getPublishedCardsBySlugs.mockResolvedValue([
      {
        slug: 'plexi',
        title: 'Plexi 68',
        description: 'Timbre clássico',
        priceCents: 2990,
        sellerName: 'Davi Timbres',
        sellerSlug: 'davi-timbres',
        sellerAvatarUrl: 'https://cdn.test/a.webp',
        coverUrl: 'https://cdn.test/c.webp',
      },
    ])

    const result = await getCartItemDetailsAction(['plexi'])

    expect(getPublishedCardsBySlugs).toHaveBeenCalledWith(['plexi'])
    expect(result).toEqual({
      success: true,
      data: [
        {
          slug: 'plexi',
          description: 'Timbre clássico',
          sellerName: 'Davi Timbres',
          sellerSlug: 'davi-timbres',
          sellerAvatarUrl: 'https://cdn.test/a.webp',
          coverUrl: 'https://cdn.test/c.webp',
        },
      ],
    })
  })

  test('entrada inválida falha sem consultar o banco', async () => {
    const tooMany = Array.from({ length: 51 }, (_, index) => `p${index}`)

    expect((await getCartItemDetailsAction(tooMany)).success).toBe(false)
    expect((await getCartItemDetailsAction([''])).success).toBe(false)
    expect(getPublishedCardsBySlugs).not.toHaveBeenCalled()
  })
})
