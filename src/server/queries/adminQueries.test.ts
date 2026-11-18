import { beforeEach, describe, expect, test, vi } from 'vitest'

const getSession = vi.fn()
const findUnique = vi.fn()

vi.mock('@/lib/auth', () => ({ getSession }))
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique } } }))
vi.mock('@/lib/env', () => ({ env: {}, r2Enabled: false }))
vi.mock('@/lib/r2', () => ({ publicUrlFor: (key: string) => `https://cdn/${key}` }))

const { getAdminUser } = await import('./adminQueries')

function session(role: 'USER' | 'ADMIN') {
  return { user: { id: 'u1', role, status: 'ACTIVE' } }
}

describe('getAdminUser', () => {
  beforeEach(() => {
    getSession.mockReset()
    findUnique.mockReset()
  })

  test('sem sessão → null, sem ir ao banco', async () => {
    getSession.mockResolvedValue(null)
    expect(await getAdminUser()).toBeNull()
    expect(findUnique).not.toHaveBeenCalled()
  })

  test('cookie diz ADMIN mas o banco diz USER → null (acesso tirado agora)', async () => {
    getSession.mockResolvedValue(session('ADMIN'))
    findUnique.mockResolvedValue({ id: 'u1', role: 'USER', status: 'ACTIVE' })
    expect(await getAdminUser()).toBeNull()
  })

  test('admin suspenso → null', async () => {
    getSession.mockResolvedValue(session('ADMIN'))
    findUnique.mockResolvedValue({ id: 'u1', role: 'ADMIN', status: 'SUSPENDED' })
    expect(await getAdminUser()).toBeNull()
  })

  test('cookie desatualizado diz USER mas o banco diz ADMIN ativo → admin', async () => {
    getSession.mockResolvedValue(session('USER'))
    findUnique.mockResolvedValue({ id: 'u1', role: 'ADMIN', status: 'ACTIVE' })
    expect(await getAdminUser()).toEqual({ id: 'u1' })
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1' } }),
    )
  })

  test('usuário apagado entre o cookie e o banco → null', async () => {
    getSession.mockResolvedValue(session('ADMIN'))
    findUnique.mockResolvedValue(null)
    expect(await getAdminUser()).toBeNull()
  })
})
