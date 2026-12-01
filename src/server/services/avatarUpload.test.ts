import { beforeEach, describe, expect, test, vi } from 'vitest'

const user = { findUniqueOrThrow: vi.fn(), update: vi.fn() }
const flags = { cloudinaryEnabled: true, r2Enabled: true }
const envValues = {
  R2_PUBLIC_BUCKET: 'public-bucket',
  R2_PUBLIC_URL: 'https://cdn.test',
}
const r2 = {
  createPresignedPutUrl: vi.fn(),
  headObject: vi.fn(),
  deleteObject: vi.fn(),
  publicUrlFor: vi.fn((key: string) => `https://cdn.test/${key}`),
}
const cloud = {
  signImageUpload: vi.fn((publicId: string) => ({
    url: 'https://api.test/upload',
    fields: { public_id: publicId, signature: 's' },
  })),
  getImage: vi.fn(),
  destroyImage: vi.fn(),
  cloudinaryUrl: vi.fn((id: string) => `https://res.test/x/v1/${id}`),
}

vi.mock('@/lib/prisma', () => ({ prisma: { user } }))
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

const { confirmAvatar, createAvatarUpload, MAX_AVATAR_BYTES } = await import(
  './avatarService'
)

const UUID = '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b'
const ID = `amplifica/avatars/u1/${UUID}`
const OLD_ID = 'amplifica/avatars/u1/11111111-2222-3333-4444-555555555555'

beforeEach(() => {
  vi.clearAllMocks()
  flags.cloudinaryEnabled = true
  r2.createPresignedPutUrl.mockResolvedValue('https://r2.test/put?sig=1')
  r2.headObject.mockResolvedValue({ contentLength: 1000, contentType: 'image/png' })
  r2.deleteObject.mockResolvedValue(undefined)
  cloud.getImage.mockResolvedValue({ bytes: 1000, format: 'png' })
  cloud.destroyImage.mockResolvedValue(undefined)
  user.findUniqueOrThrow.mockResolvedValue({ image: null })
  user.update.mockResolvedValue({})
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('createAvatarUpload', () => {
  test('com Cloudinary: POST assinado com public ID do usuário', async () => {
    const target = await createAvatarUpload('u1', 'image/png', 1000)
    expect(target.method).toBe('POST')
    expect(target.key).toMatch(/^amplifica\/avatars\/u1\/[0-9a-f-]{36}$/)
    expect(target.url).toBe('https://api.test/upload')
    expect(r2.createPresignedPutUrl).not.toHaveBeenCalled()
  })

  test('sem Cloudinary: PUT no R2, como antes', async () => {
    flags.cloudinaryEnabled = false
    const target = await createAvatarUpload('u1', 'image/png', 1000)
    expect(target).toEqual({
      method: 'PUT',
      url: 'https://r2.test/put?sig=1',
      key: expect.stringMatching(/^avatars\/u1\/[0-9a-f-]{36}\.png$/),
    })
  })
})

describe('confirmAvatar (Cloudinary)', () => {
  test.each([
    `amplifica/avatars/u2/${UUID}`,
    'amplifica/avatars/u1/../u2/x',
    `${ID}.png`,
  ])('recusa chave alheia ou forjada (%s) sem tocar o Cloudinary', async (key) => {
    await expect(confirmAvatar('u1', key)).rejects.toThrow()
    expect(cloud.getImage).not.toHaveBeenCalled()
    expect(cloud.destroyImage).not.toHaveBeenCalled()
    expect(user.update).not.toHaveBeenCalled()
  })

  test.each([
    [{ bytes: 2 * 1024 * 1024 + 1, format: 'png' }],
    [{ bytes: 1000, format: 'gif' }],
  ])('imagem fora da regra (%o) é apagada e nada é salvo', async (image) => {
    cloud.getImage.mockResolvedValue(image)
    await expect(confirmAvatar('u1', ID)).rejects.toThrow()
    expect(cloud.destroyImage).toHaveBeenCalledWith(ID)
    expect(user.update).not.toHaveBeenCalled()
  })

  test('upload que não existe: recusa sem apagar', async () => {
    cloud.getImage.mockResolvedValue(null)
    await expect(confirmAvatar('u1', ID)).rejects.toThrow()
    expect(cloud.destroyImage).not.toHaveBeenCalled()
  })

  test('caminho feliz salva a URL do Cloudinary', async () => {
    expect(MAX_AVATAR_BYTES).toBe(2 * 1024 * 1024)
    const url = await confirmAvatar('u1', ID)
    expect(cloud.cloudinaryUrl).toHaveBeenCalledWith(
      ID,
      'c_fill,g_face,w_336,h_336/f_auto,q_auto',
    )
    expect(user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { image: `https://res.test/x/v1/${ID}` },
    })
    expect(url).toBe(`https://res.test/x/v1/${ID}`)
  })

  test('foto anterior do Cloudinary sai do Cloudinary', async () => {
    user.findUniqueOrThrow.mockResolvedValue({
      image: `https://res.cloudinary.com/demo/image/upload/c_fill/v1/${OLD_ID}`,
    })
    await confirmAvatar('u1', ID)
    expect(cloud.destroyImage).toHaveBeenCalledWith(OLD_ID)
    expect(r2.deleteObject).not.toHaveBeenCalled()
  })

  test('foto anterior do R2 sai do R2', async () => {
    user.findUniqueOrThrow.mockResolvedValue({
      image: 'https://cdn.test/avatars/u1/old.png',
    })
    await confirmAvatar('u1', ID)
    expect(r2.deleteObject).toHaveBeenCalledWith('public-bucket', 'avatars/u1/old.png')
    expect(cloud.destroyImage).not.toHaveBeenCalled()
  })

  test.each([
    [
      'foto de outro usuário no Cloudinary',
      'https://res.cloudinary.com/demo/image/upload/v1/amplifica/avatars/u2/11111111-2222-3333-4444-555555555555',
    ],
    [
      'prévia de áudio de outro vendedor no R2',
      'https://cdn.test/products/p9/PREVIEW_AUDIO/x.mp3',
    ],
    ['foto de outro usuário no R2', 'https://cdn.test/avatars/u2/old.png'],
  ])('user.image adulterado (%s) nunca apaga nada', async (_name, image) => {
    user.findUniqueOrThrow.mockResolvedValue({ image })
    await confirmAvatar('u1', ID)
    expect(cloud.destroyImage).not.toHaveBeenCalled()
    expect(r2.deleteObject).not.toHaveBeenCalled()
  })

  test('foto do Google não é apagada', async () => {
    user.findUniqueOrThrow.mockResolvedValue({
      image: 'https://lh3.googleusercontent.com/a/xyz',
    })
    await confirmAvatar('u1', ID)
    expect(cloud.destroyImage).not.toHaveBeenCalled()
    expect(r2.deleteObject).not.toHaveBeenCalled()
  })
})

describe('confirmAvatar (R2, sem Cloudinary)', () => {
  test('continua conferindo no R2 e salvando a URL pública', async () => {
    flags.cloudinaryEnabled = false
    const url = await confirmAvatar('u1', 'avatars/u1/new.png')
    expect(r2.headObject).toHaveBeenCalledWith('public-bucket', 'avatars/u1/new.png')
    expect(url).toBe('https://cdn.test/avatars/u1/new.png')
    expect(cloud.getImage).not.toHaveBeenCalled()
  })

  test('ID do Cloudinary sem Cloudinary configurado: recusa sem tocar R2 nem banco', async () => {
    flags.cloudinaryEnabled = false
    await expect(confirmAvatar('u1', ID)).rejects.toThrow()
    expect(r2.headObject).not.toHaveBeenCalled()
    expect(cloud.getImage).not.toHaveBeenCalled()
    expect(user.update).not.toHaveBeenCalled()
  })

  test('chave do R2 de outro usuário: recusa sem consultar o bucket', async () => {
    flags.cloudinaryEnabled = false
    await expect(confirmAvatar('u1', 'avatars/u2/x.png')).rejects.toThrow()
    expect(r2.headObject).not.toHaveBeenCalled()
    expect(user.update).not.toHaveBeenCalled()
  })

  test('objeto no R2 acima de 2 MB: apaga e não salva', async () => {
    flags.cloudinaryEnabled = false
    r2.headObject.mockResolvedValue({
      contentLength: 2 * 1024 * 1024 + 1,
      contentType: 'image/png',
    })
    await expect(confirmAvatar('u1', 'avatars/u1/big.png')).rejects.toThrow()
    expect(r2.deleteObject).toHaveBeenCalledWith('public-bucket', 'avatars/u1/big.png')
    expect(user.update).not.toHaveBeenCalled()
  })

  test('objeto que não chegou ao R2: recusa sem apagar', async () => {
    flags.cloudinaryEnabled = false
    r2.headObject.mockResolvedValue(null)
    await expect(confirmAvatar('u1', 'avatars/u1/new.png')).rejects.toThrow()
    expect(r2.deleteObject).not.toHaveBeenCalled()
    expect(user.update).not.toHaveBeenCalled()
  })
})
