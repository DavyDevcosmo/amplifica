import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getSession = vi.fn()
const createAvatarUpload = vi.fn()
const confirmAvatar = vi.fn()
const refreshSessionCache = vi.fn()

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('next/headers', () => ({ headers: vi.fn() }))
vi.mock('@/lib/auth', () => ({ auth: { api: {} }, getSession, refreshSessionCache }))
vi.mock('@/server/services/avatarService', () => ({
  createAvatarUpload,
  confirmAvatar,
}))
vi.mock('@/server/services/securityEmailService', () => ({
  notifyPasswordChanged: vi.fn(),
}))

const { confirmAvatarAction, requestAvatarUploadAction } = await import('./userActions')

const KEY = 'avatars/u1/novo'
const POST_TARGET = {
  method: 'POST',
  url: 'https://api.test/upload',
  key: KEY,
  fields: { public_id: KEY, signature: 's' },
}

beforeEach(() => {
  vi.resetAllMocks()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  createAvatarUpload.mockResolvedValue(POST_TARGET)
  confirmAvatar.mockResolvedValue(`https://cdn.test/${KEY}`)
})

describe('requestAvatarUploadAction', () => {
  const input = { contentType: 'image/webp' as const, size: 2048 }

  test('sucesso: repassa o alvo do serviço (POST do Cloudinary) com o id da sessão', async () => {
    expect(await requestAvatarUploadAction(input)).toEqual({
      success: true,
      data: POST_TARGET,
    })
    expect(createAvatarUpload).toHaveBeenCalledWith('u1', 'image/webp', 2048)
  })

  test('alvo PUT (fallback R2) também é repassado sem mudança', async () => {
    const put = { method: 'PUT', url: 'https://r2.test/put', key: KEY }
    createAvatarUpload.mockResolvedValue(put)
    expect(await requestAvatarUploadAction(input)).toEqual({ success: true, data: put })
  })

  test('maior que 2 MB: mensagem do limite e não consulta a sessão', async () => {
    const result = await requestAvatarUploadAction({
      contentType: 'image/webp',
      size: 2 * 1024 * 1024 + 1,
    })
    expect(result).toEqual({ success: false, error: errors.avatarTooLarge })
    expect(getSession).not.toHaveBeenCalled()
    expect(createAvatarUpload).not.toHaveBeenCalled()
  })

  test('tipo não permitido: falha sem chamar o serviço', async () => {
    const result = await requestAvatarUploadAction({
      contentType: 'image/gif' as never,
      size: 2048,
    })
    expect(result.success).toBe(false)
    expect(createAvatarUpload).not.toHaveBeenCalled()
  })

  test('sem sessão: SESSION_EXPIRED e não chama o serviço', async () => {
    getSession.mockResolvedValue(null)
    expect(await requestAvatarUploadAction(input)).toMatchObject({
      success: false,
      code: 'SESSION_EXPIRED',
    })
    expect(createAvatarUpload).not.toHaveBeenCalled()
  })

  test('exceção do serviço vira falha, sem lançar', async () => {
    createAvatarUpload.mockRejectedValue(new Error('boom'))
    const result = await requestAvatarUploadAction(input)
    expect(result.success).toBe(false)
  })
})

describe('confirmAvatarAction', () => {
  test('sucesso: confirma com o id da sessão e devolve a URL', async () => {
    expect(await confirmAvatarAction({ key: KEY })).toEqual({
      success: true,
      data: { imageUrl: `https://cdn.test/${KEY}` },
    })
    expect(confirmAvatar).toHaveBeenCalledWith('u1', KEY)
  })

  // A sessão fica em cache num cookie (cookieCache, 5 min): sem renovar, a foto
  // antiga volta ao atualizar a página ou navegar.
  test('sucesso: renova o cache da sessão depois de gravar a foto', async () => {
    await confirmAvatarAction({ key: KEY })
    expect(refreshSessionCache).toHaveBeenCalledTimes(1)
    const [saved] = confirmAvatar.mock.invocationCallOrder
    const [refreshed] = refreshSessionCache.mock.invocationCallOrder
    expect(saved).toBeLessThan(refreshed)
  })

  test('falha do serviço: não renova o cache da sessão', async () => {
    confirmAvatar.mockRejectedValue(new Error('Chave inválida'))
    await confirmAvatarAction({ key: KEY })
    expect(refreshSessionCache).not.toHaveBeenCalled()
  })

  test('key vazia: falha sem consultar a sessão', async () => {
    const result = await confirmAvatarAction({ key: '' })
    expect(result.success).toBe(false)
    expect(getSession).not.toHaveBeenCalled()
    expect(confirmAvatar).not.toHaveBeenCalled()
  })

  test('sem sessão: SESSION_EXPIRED e não grava', async () => {
    getSession.mockResolvedValue(null)
    expect(await confirmAvatarAction({ key: KEY })).toMatchObject({
      success: false,
      code: 'SESSION_EXPIRED',
    })
    expect(confirmAvatar).not.toHaveBeenCalled()
  })

  test('recusa do serviço (chave de outro usuário, upload ausente) vira falha', async () => {
    confirmAvatar.mockRejectedValue(new Error('Chave inválida'))
    const result = await confirmAvatarAction({ key: 'avatars/u2/x' })
    expect(result.success).toBe(false)
  })
})
