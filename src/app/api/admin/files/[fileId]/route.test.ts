// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from 'vitest'

const getAdminUser = vi.fn()
const getFileForAdmin = vi.fn()
const createPresignedGetUrl = vi.fn()
const envState = { r2ProductsEnabled: true }

vi.mock('@/server/queries/adminQueries', () => ({ getAdminUser, getFileForAdmin }))
vi.mock('@/lib/r2', () => ({ createPresignedGetUrl }))
vi.mock('@/lib/env', () => ({
  env: { R2_PUBLIC_BUCKET: 'publico', R2_PRIVATE_BUCKET: 'privado' },
  get r2ProductsEnabled() {
    return envState.r2ProductsEnabled
  },
}))

const { GET } = await import('./route')

function call(fileId = 'f1') {
  return GET(new Request(`http://localhost/api/admin/files/${fileId}`), {
    params: Promise.resolve({ fileId }),
  })
}

describe('GET /api/admin/files/[fileId]', () => {
  beforeEach(() => {
    getAdminUser.mockReset()
    getFileForAdmin.mockReset()
    createPresignedGetUrl.mockReset()
    envState.r2ProductsEnabled = true
  })

  test('quem não é admin recebe 403 e nada é buscado', async () => {
    getAdminUser.mockResolvedValue(null)
    const response = await call()
    expect(response.status).toBe(403)
    expect(getFileForAdmin).not.toHaveBeenCalled()
    expect(createPresignedGetUrl).not.toHaveBeenCalled()
  })

  test('sem R2 configurado responde 503', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin' })
    envState.r2ProductsEnabled = false
    expect((await call()).status).toBe(503)
  })

  test('arquivo inexistente responde 404', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin' })
    getFileForAdmin.mockResolvedValue(null)
    expect((await call('nao-existe')).status).toBe(404)
  })

  test('entregável: 302 para a URL assinada do bucket privado', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin' })
    getFileForAdmin.mockResolvedValue({
      r2Key: 'products/p1/pack.zip',
      fileName: 'pack.zip',
      kind: 'DELIVERABLE',
    })
    createPresignedGetUrl.mockResolvedValue('https://r2.example/assinada')

    const response = await call()

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('https://r2.example/assinada')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(createPresignedGetUrl).toHaveBeenCalledWith(
      'privado',
      'products/p1/pack.zip',
      'pack.zip',
    )
  })

  test('capa usa o bucket público', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin' })
    getFileForAdmin.mockResolvedValue({
      r2Key: 'covers/c.webp',
      fileName: 'c.webp',
      kind: 'COVER_IMAGE',
    })
    createPresignedGetUrl.mockResolvedValue('https://r2.example/capa')
    await call()
    expect(createPresignedGetUrl).toHaveBeenCalledWith(
      'publico',
      'covers/c.webp',
      'c.webp',
    )
  })
})
