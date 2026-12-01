import { beforeEach, describe, expect, test, vi } from 'vitest'

const sellerProfile = { findUniqueOrThrow: vi.fn(), update: vi.fn() }
const r2 = {
  createPresignedPutUrl: vi.fn(),
  headObject: vi.fn(),
  deleteObject: vi.fn(),
  publicUrlFor: vi.fn((key: string) => `https://cdn.test/${key}`),
}
const envValues: { R2_PUBLIC_BUCKET?: string } = { R2_PUBLIC_BUCKET: 'public-bucket' }
const flags = { cloudinaryEnabled: false }
const cloud = {
  signImageUpload: vi.fn((publicId: string) => ({
    url: 'https://api.test/upload',
    fields: { public_id: publicId },
  })),
  getImage: vi.fn(),
  destroyImage: vi.fn(),
  cloudinaryUrl: vi.fn((id: string, t: string) => `https://res.test/${t}/${id}`),
}

vi.mock('@/lib/prisma', () => ({ prisma: { sellerProfile } }))
vi.mock('@/lib/env', () => ({
  env: envValues,
  r2Enabled: true,
  get cloudinaryEnabled() {
    return flags.cloudinaryEnabled
  },
}))
vi.mock('@/lib/r2', () => r2)
vi.mock('@/lib/cloudinary', () => cloud)

const { confirmSellerCover, coverKeyPrefix, createSellerCoverUpload } = await import(
  './sellerCoverService'
)
const { SELLER_COVER_MAX_BYTES } = await import('@/schemas/sellerSchema')

const KEY = 'seller-covers/s1/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b.webp'

beforeEach(() => {
  vi.clearAllMocks()
  envValues.R2_PUBLIC_BUCKET = 'public-bucket'
  flags.cloudinaryEnabled = false
  cloud.getImage.mockResolvedValue({ bytes: 1000, format: 'webp' })
  cloud.destroyImage.mockResolvedValue(undefined)
  r2.createPresignedPutUrl.mockResolvedValue('https://r2.test/put?sig=1')
  r2.headObject.mockResolvedValue({ contentLength: 1000, contentType: 'image/webp' })
  r2.deleteObject.mockResolvedValue(undefined)
  sellerProfile.findUniqueOrThrow.mockResolvedValue({ coverKey: null })
  sellerProfile.update.mockResolvedValue({})
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('coverKeyPrefix', () => {
  test('é por vendedor e termina em barra', () => {
    expect(coverKeyPrefix('s1')).toBe('seller-covers/s1/')
  })
})

describe('createSellerCoverUpload', () => {
  test.each([
    ['image/png', 'png'],
    ['image/jpeg', 'jpg'],
    ['image/webp', 'webp'],
  ] as const)('%s gera chave seller-covers/<id>/<uuid>.%s', async (type, ext) => {
    const target = await createSellerCoverUpload('s1', type, 1234)
    const { key } = target
    expect(target.method).toBe('PUT')
    expect(key).toMatch(new RegExp(`^seller-covers/s1/[0-9a-f-]{36}\\.${ext}$`))
    expect(target.url).toBe('https://r2.test/put?sig=1')
    expect(r2.createPresignedPutUrl).toHaveBeenCalledWith(
      'public-bucket',
      key,
      type,
      1234,
    )
  })

  test('cada pedido gera uma chave nova', async () => {
    const a = await createSellerCoverUpload('s1', 'image/png', 1)
    const b = await createSellerCoverUpload('s1', 'image/png', 1)
    expect(a.key).not.toBe(b.key)
  })

  test('não grava nada no banco', async () => {
    await createSellerCoverUpload('s1', 'image/png', 1)
    expect(sellerProfile.update).not.toHaveBeenCalled()
  })

  test('sem bucket público configurado lança e não assina URL', async () => {
    envValues.R2_PUBLIC_BUCKET = undefined
    await expect(createSellerCoverUpload('s1', 'image/png', 1)).rejects.toThrow(
      /R2 não configurado/,
    )
    expect(r2.createPresignedPutUrl).not.toHaveBeenCalled()
  })
})

describe('confirmSellerCover', () => {
  test.each([
    ['de outro vendedor', 'seller-covers/s2/x.webp'],
    ['de outro prefixo', 'avatars/s1/x.webp'],
    ['sem a barra do prefixo (s10 não é s1)', 'seller-covers/s10/x.webp'],
  ])('recusa chave %s sem tocar no R2 nem no banco', async (_name, key) => {
    await expect(confirmSellerCover('s1', key)).rejects.toThrow(/não pertence/)
    expect(r2.headObject).not.toHaveBeenCalled()
    expect(r2.deleteObject).not.toHaveBeenCalled()
    expect(sellerProfile.update).not.toHaveBeenCalled()
  })

  test('upload ausente no R2: recusa sem apagar e sem gravar', async () => {
    r2.headObject.mockResolvedValue(null)
    await expect(confirmSellerCover('s1', KEY)).rejects.toThrow(/não encontrado/)
    expect(r2.deleteObject).not.toHaveBeenCalled()
    expect(sellerProfile.update).not.toHaveBeenCalled()
  })

  test('arquivo vazio: recusa e apaga o objeto', async () => {
    r2.headObject.mockResolvedValue({ contentLength: 0 })
    await expect(confirmSellerCover('s1', KEY)).rejects.toThrow()
    expect(r2.deleteObject).toHaveBeenCalledWith('public-bucket', KEY)
    expect(sellerProfile.update).not.toHaveBeenCalled()
  })

  test('arquivo maior que 5 MB: recusa e apaga o objeto', async () => {
    r2.headObject.mockResolvedValue({ contentLength: SELLER_COVER_MAX_BYTES + 1 })
    await expect(confirmSellerCover('s1', KEY)).rejects.toThrow(/maior que o limite/)
    expect(r2.headObject).toHaveBeenCalledWith('public-bucket', KEY)
    expect(r2.deleteObject).toHaveBeenCalledWith('public-bucket', KEY)
    expect(sellerProfile.update).not.toHaveBeenCalled()
  })

  test('falha ao apagar o upload rejeitado não troca o erro de recusa', async () => {
    r2.headObject.mockResolvedValue({ contentLength: SELLER_COVER_MAX_BYTES + 1 })
    r2.deleteObject.mockRejectedValue(new Error('R2 fora'))
    await expect(confirmSellerCover('s1', KEY)).rejects.toThrow(/maior que o limite/)
  })

  test('exatamente 5 MB é aceito', async () => {
    r2.headObject.mockResolvedValue({ contentLength: SELLER_COVER_MAX_BYTES })
    await expect(confirmSellerCover('s1', KEY)).resolves.toBe(`https://cdn.test/${KEY}`)
  })

  test('primeira capa: grava coverKey, não apaga nada e devolve a URL pública', async () => {
    const url = await confirmSellerCover('s1', KEY)
    expect(url).toBe(`https://cdn.test/${KEY}`)
    expect(sellerProfile.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 's1' },
      select: { coverKey: true },
    })
    expect(sellerProfile.update).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { coverKey: KEY },
    })
    expect(r2.deleteObject).not.toHaveBeenCalled()
  })

  test('troca de capa: apaga a anterior depois de gravar a nova', async () => {
    const order: string[] = []
    sellerProfile.findUniqueOrThrow.mockResolvedValue({
      coverKey: 'seller-covers/s1/velha.png',
    })
    sellerProfile.update.mockImplementation(async () => {
      order.push('update')
      return {}
    })
    r2.deleteObject.mockImplementation(async () => {
      order.push('delete')
    })

    await confirmSellerCover('s1', KEY)
    expect(r2.deleteObject).toHaveBeenCalledTimes(1)
    expect(r2.deleteObject).toHaveBeenCalledWith(
      'public-bucket',
      'seller-covers/s1/velha.png',
    )
    expect(order).toEqual(['update', 'delete'])
  })

  test('confirmar a mesma chave de novo não apaga a capa atual', async () => {
    sellerProfile.findUniqueOrThrow.mockResolvedValue({ coverKey: KEY })
    await confirmSellerCover('s1', KEY)
    expect(r2.deleteObject).not.toHaveBeenCalled()
  })

  test('falha ao apagar a capa antiga não derruba a confirmação', async () => {
    sellerProfile.findUniqueOrThrow.mockResolvedValue({
      coverKey: 'seller-covers/s1/velha.png',
    })
    r2.deleteObject.mockRejectedValue(new Error('R2 fora'))
    await expect(confirmSellerCover('s1', KEY)).resolves.toBe(`https://cdn.test/${KEY}`)
    expect(sellerProfile.update).toHaveBeenCalled()
  })
})

describe('confirmSellerCover — formato da chave', () => {
  test.each([
    'seller-covers/s1/../s2/x.webp',
    'seller-covers/s1/sub/x.webp',
    'seller-covers/s1/x.gif',
    'seller-covers/s1/',
  ])('recusa %s sem tocar no R2', async (key) => {
    await expect(confirmSellerCover('s1', key)).rejects.toThrow(/não pertence/)
  })
})

describe('capa no Cloudinary', () => {
  const UUID = '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b'
  const ID = `amplifica/seller-covers/s1/${UUID}`

  beforeEach(() => {
    flags.cloudinaryEnabled = true
  })

  test('pedido devolve POST assinado com public ID do vendedor', async () => {
    const target = await createSellerCoverUpload('s1', 'image/png', 1234)
    expect(target.method).toBe('POST')
    expect(target.key).toMatch(/^amplifica\/seller-covers\/s1\/[0-9a-f-]{36}$/)
    expect(r2.createPresignedPutUrl).not.toHaveBeenCalled()
  })

  test.each([
    `amplifica/seller-covers/s2/${UUID}`,
    `${ID}.webp`,
    'amplifica/seller-covers/s1/../s2/x',
  ])('recusa %s sem tocar o Cloudinary', async (key) => {
    await expect(confirmSellerCover('s1', key)).rejects.toThrow(/não pertence/)
    expect(cloud.getImage).not.toHaveBeenCalled()
    expect(cloud.destroyImage).not.toHaveBeenCalled()
  })

  test.each([
    [{ bytes: SELLER_COVER_MAX_BYTES + 1, format: 'png' }],
    [{ bytes: 1000, format: 'gif' }],
  ])('imagem fora da regra (%o) é apagada e nada é salvo', async (image) => {
    cloud.getImage.mockResolvedValue(image)
    await expect(confirmSellerCover('s1', ID)).rejects.toThrow()
    expect(cloud.destroyImage).toHaveBeenCalledWith(ID)
    expect(sellerProfile.update).not.toHaveBeenCalled()
  })

  test('caminho feliz grava o public ID e devolve a URL da variante sellerCover', async () => {
    const url = await confirmSellerCover('s1', ID)
    expect(sellerProfile.update).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { coverKey: ID },
    })
    expect(url).toBe(`https://res.test/c_fill,g_auto,w_2400,h_750/f_auto,q_auto/${ID}`)
  })

  test('capa anterior do R2 sai do R2', async () => {
    sellerProfile.findUniqueOrThrow.mockResolvedValue({
      coverKey: 'seller-covers/s1/velha.png',
    })
    await confirmSellerCover('s1', ID)
    expect(r2.deleteObject).toHaveBeenCalledWith(
      'public-bucket',
      'seller-covers/s1/velha.png',
    )
    expect(cloud.destroyImage).not.toHaveBeenCalled()
  })

  test('capa anterior do Cloudinary sai do Cloudinary', async () => {
    const old = 'amplifica/seller-covers/s1/11111111-2222-3333-4444-555555555555'
    sellerProfile.findUniqueOrThrow.mockResolvedValue({ coverKey: old })
    await confirmSellerCover('s1', ID)
    expect(cloud.destroyImage).toHaveBeenCalledWith(old)
  })
})
