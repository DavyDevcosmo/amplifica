import { beforeEach, describe, expect, test, vi } from 'vitest'

const sdk = {
  config: vi.fn(),
  utils: { api_sign_request: vi.fn(() => 'sig123') },
  api: { resource: vi.fn() },
  uploader: { destroy: vi.fn() },
  url: vi.fn(
    (id: string, opts: { raw_transformation: string }) =>
      `u:${opts.raw_transformation}:${id}`,
  ),
}

vi.mock('cloudinary', () => ({ v2: sdk }))
vi.mock('@/lib/env', () => ({
  cloudinaryEnabled: true,
  env: {
    CLOUDINARY_CLOUD_NAME: 'demo',
    CLOUDINARY_API_KEY: 'key1',
    CLOUDINARY_API_SECRET: 'secret1',
  },
}))

const { cloudinaryUrl, destroyImage, getImage, signImageUpload } = await import(
  './cloudinary'
)

beforeEach(() => {
  sdk.utils.api_sign_request.mockClear()
  sdk.api.resource.mockReset()
  sdk.uploader.destroy.mockReset()
})

describe('signImageUpload', () => {
  test('devolve URL de upload e campos assinados', () => {
    const { url, fields } = signImageUpload('amplifica/x')
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload')
    expect(fields.public_id).toBe('amplifica/x')
    expect(fields.allowed_formats).toBe('jpg,png,webp')
    expect(fields.overwrite).toBe('false')
    expect(fields.api_key).toBe('key1')
    expect(fields.signature).toBe('sig123')
    expect(fields.timestamp).toMatch(/^\d+$/)

    const [signed, secret] = sdk.utils.api_sign_request.mock.calls[0] as unknown as [
      Record<string, unknown>,
      string,
    ]
    expect(signed).not.toHaveProperty('api_key')
    expect(signed).toMatchObject({
      public_id: 'amplifica/x',
      allowed_formats: 'jpg,png,webp',
      overwrite: 'false',
    })
    expect(secret).toBe('secret1')
  })
})

describe('getImage', () => {
  test('devolve bytes e formato', async () => {
    sdk.api.resource.mockResolvedValue({ bytes: 1200, format: 'png', other: 1 })
    await expect(getImage('amplifica/x')).resolves.toEqual({
      bytes: 1200,
      format: 'png',
    })
  })

  test('recurso inexistente ou erro da API vira null', async () => {
    sdk.api.resource.mockRejectedValue(new Error('not found'))
    await expect(getImage('amplifica/x')).resolves.toBeNull()
  })
})

describe('destroyImage e cloudinaryUrl', () => {
  test('destroy invalida o cache', async () => {
    sdk.uploader.destroy.mockResolvedValue({ result: 'ok' })
    await destroyImage('amplifica/x')
    expect(sdk.uploader.destroy).toHaveBeenCalledWith('amplifica/x', {
      invalidate: true,
    })
  })

  test('url segura com a transformação crua', () => {
    expect(cloudinaryUrl('amplifica/x', 'f_auto')).toBe('u:f_auto:amplifica/x')
    expect(sdk.url).toHaveBeenCalledWith('amplifica/x', {
      secure: true,
      raw_transformation: 'f_auto',
      urlAnalytics: false,
    })
  })
})
