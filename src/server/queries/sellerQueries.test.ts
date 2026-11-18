import { beforeEach, describe, expect, test, vi } from 'vitest'

const syncStripeAccountStatus = vi.fn()
const flags = { stripeEnabled: true }

vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/auth', () => ({ getSession: vi.fn(), requireUser: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/env', () => ({
  env: {},
  get stripeEnabled() {
    return flags.stripeEnabled
  },
}))
vi.mock('@/server/services/stripeConnectService', () => ({ syncStripeAccountStatus }))
vi.mock('@/server/services/walletService', () => ({ walletSummary: vi.fn() }))
vi.mock('./salesQueries', () => ({ getSellerItems: vi.fn() }))

const { getPayoutAccountStatus } = await import('./sellerQueries')

type Status = 'NOT_STARTED' | 'PENDING' | 'VERIFIED' | 'RESTRICTED'

function seller(stripeAccountId: string | null, stripeAccountStatus: Status) {
  return { id: 's1', stripeAccountId, stripeAccountStatus }
}

describe('getPayoutAccountStatus', () => {
  beforeEach(() => {
    syncStripeAccountStatus.mockReset()
    flags.stripeEnabled = true
  })

  test('Stripe desligada: devolve o status salvo sem sincronizar', async () => {
    flags.stripeEnabled = false
    expect(await getPayoutAccountStatus(seller('acct_1', 'PENDING'))).toBe('PENDING')
    expect(syncStripeAccountStatus).not.toHaveBeenCalled()
  })

  test('sem conta na Stripe: devolve o salvo (NOT_STARTED) sem sincronizar', async () => {
    expect(await getPayoutAccountStatus(seller(null, 'NOT_STARTED'))).toBe(
      'NOT_STARTED',
    )
    expect(syncStripeAccountStatus).not.toHaveBeenCalled()
  })

  test('já VERIFIED: não chama a Stripe', async () => {
    expect(await getPayoutAccountStatus(seller('acct_1', 'VERIFIED'))).toBe('VERIFIED')
    expect(syncStripeAccountStatus).not.toHaveBeenCalled()
  })

  test.each(['PENDING', 'RESTRICTED'] as const)(
    '%s: sincroniza e devolve o status novo',
    async (saved) => {
      syncStripeAccountStatus.mockResolvedValue('VERIFIED')
      expect(await getPayoutAccountStatus(seller('acct_1', saved))).toBe('VERIFIED')
      expect(syncStripeAccountStatus).toHaveBeenCalledWith('s1')
    },
  )

  test('Stripe falha: devolve o último status salvo', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    syncStripeAccountStatus.mockRejectedValue(new Error('stripe down'))
    expect(await getPayoutAccountStatus(seller('acct_1', 'PENDING'))).toBe('PENDING')
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })
})
