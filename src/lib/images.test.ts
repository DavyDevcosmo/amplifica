import { beforeEach, describe, expect, test, vi } from 'vitest'

const flags = { cloudinaryEnabled: true, r2Enabled: true }
const envValues = { R2_PUBLIC_BUCKET: 'public-bucket' }
const r2 = {
  deleteObject: vi.fn(),
  publicUrlFor: vi.fn((key: string) => `https://cdn.test/${key}`),
}
const cloud = {
  cloudinaryUrl: vi.fn((id: string, t: string) => `https://res.test/${t}/${id}`),
  destroyImage: vi.fn(),
  getImage: vi.fn(),
}

vi.mock('@/lib/env', () => ({
  env: envValues,
  get cloudinaryEnabled() {
    return flags.cloudinaryEnabled
  },
  get r2Enabled() {
    return flags.r2Enabled
  },
}))
vi.mock('@/lib/r2', () => r2)
vi.mock('@/lib/cloudinary', () => cloud)

const {
  checkUploadedImage,
  deleteStoredImage,
  imageUrlFor,
  isCloudinaryId,
  isOwnedCloudinaryId,
} = await import('./images')

const ID = 'amplifica/avatars/u1/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b'

beforeEach(() => {
  vi.clearAllMocks()
  flags.cloudinaryEnabled = true
  flags.r2Enabled = true
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('isCloudinaryId', () => {
  test('só o que começa com amplifica/', () => {
    expect(isCloudinaryId(ID)).toBe(true)
    expect(isCloudinaryId('avatars/u1/x.png')).toBe(false)
  })
})

describe('imageUrlFor', () => {
  test('ID do Cloudinary usa a transformação da variante', () => {
    expect(imageUrlFor(ID, 'avatar')).toBe(
      `https://res.test/c_fill,g_face,w_336,h_336/f_auto,q_auto/${ID}`,
    )
    imageUrlFor(ID, 'sellerCover')
    expect(cloud.cloudinaryUrl).toHaveBeenLastCalledWith(
      ID,
      'c_fill,g_auto,w_2400,h_750/f_auto,q_auto',
    )
    imageUrlFor(ID, 'productCover')
    expect(cloud.cloudinaryUrl).toHaveBeenLastCalledWith(
      ID,
      'c_limit,w_1200/f_auto,q_auto',
    )
  })

  test('chave do R2 usa a URL pública do R2', () => {
    expect(imageUrlFor('seller-covers/s1/x.webp', 'sellerCover')).toBe(
      'https://cdn.test/seller-covers/s1/x.webp',
    )
  })

  test('sem chave ou sem o serviço configurado, nada', () => {
    expect(imageUrlFor(null, 'avatar')).toBeUndefined()
    expect(imageUrlFor(undefined, 'avatar')).toBeUndefined()
    flags.cloudinaryEnabled = false
    expect(imageUrlFor(ID, 'avatar')).toBeUndefined()
    flags.r2Enabled = false
    expect(imageUrlFor('avatars/u1/x.png', 'avatar')).toBeUndefined()
  })
})

describe('deleteStoredImage', () => {
  test('ID do Cloudinary vai para destroyImage', async () => {
    await deleteStoredImage(ID)
    expect(cloud.destroyImage).toHaveBeenCalledWith(ID)
    expect(r2.deleteObject).not.toHaveBeenCalled()
  })

  test('chave do R2 vai para o bucket público', async () => {
    await deleteStoredImage('avatars/u1/x.png')
    expect(r2.deleteObject).toHaveBeenCalledWith('public-bucket', 'avatars/u1/x.png')
    expect(cloud.destroyImage).not.toHaveBeenCalled()
  })

  test('falha ao apagar não lança', async () => {
    cloud.destroyImage.mockRejectedValueOnce(new Error('boom'))
    await expect(deleteStoredImage(ID)).resolves.toBeUndefined()
    expect(console.error).toHaveBeenCalled()
  })
})

describe('checkUploadedImage', () => {
  test('ok devolve bytes e formato', async () => {
    cloud.getImage.mockResolvedValue({ bytes: 100, format: 'webp' })
    await expect(checkUploadedImage(ID, 1000)).resolves.toEqual({
      ok: true,
      bytes: 100,
      format: 'webp',
    })
  })

  test.each([
    [null, 'missing'],
    [{ bytes: 1001, format: 'png' }, 'tooLarge'],
    [{ bytes: 0, format: 'png' }, 'tooLarge'],
    [{ bytes: 10, format: 'gif' }, 'typeNotAllowed'],
  ])('%o recusa com %s', async (image, reason) => {
    cloud.getImage.mockResolvedValue(image)
    await expect(checkUploadedImage(ID, 1000)).resolves.toEqual({ ok: false, reason })
  })
})

describe('isOwnedCloudinaryId', () => {
  const prefix = 'amplifica/avatars/u1/'
  test('só prefixo + uuid', () => {
    expect(isOwnedCloudinaryId(ID, prefix)).toBe(true)
    expect(isOwnedCloudinaryId(`${ID}.png`, prefix)).toBe(false)
    expect(isOwnedCloudinaryId('amplifica/avatars/u1/../u2/x', prefix)).toBe(false)
    expect(isOwnedCloudinaryId(ID.replace('/u1/', '/u2/'), prefix)).toBe(false)
  })
})
