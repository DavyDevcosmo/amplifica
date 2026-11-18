import { beforeEach, describe, expect, test, vi } from 'vitest'

// Nunca chama a Stripe de verdade: `getStripe()` devolve um client falso.
const findUnique = vi.fn()
const updateMany = vi.fn()
const update = vi.fn()
const accountsCreate = vi.fn()
const accountsRetrieve = vi.fn()
const accountLinksCreate = vi.fn()
const createLoginLink = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: { sellerProfile: { findUnique, updateMany, update } },
}))
vi.mock('@/lib/env', () => ({ env: { BETTER_AUTH_URL: 'https://amplifica.test' } }))
vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    v2: {
      core: {
        accounts: { create: accountsCreate, retrieve: accountsRetrieve },
        accountLinks: { create: accountLinksCreate },
      },
    },
    accounts: { createLoginLink },
  }),
}))

const {
  toStripeAccountStatus,
  createOnboardingLink,
  syncStripeAccountStatus,
  createDashboardLink,
  SellerNotFoundError,
} = await import('./stripeConnectService')

function seller(stripeAccountId: string | null) {
  return {
    id: 's1',
    displayName: 'Tiago Tones',
    stripeAccountId,
    user: { email: 'tiago@example.com' },
  }
}

function accountWithTransfers(status: string | undefined) {
  return {
    id: 'acct_1',
    configuration: {
      recipient: {
        capabilities: {
          stripe_balance: { stripe_transfers: status ? { status } : undefined },
        },
      },
    },
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  accountLinksCreate.mockResolvedValue({
    url: 'https://connect.stripe.test/onboarding',
  })
})

describe('toStripeAccountStatus', () => {
  test.each([
    ['active', 'VERIFIED'],
    ['restricted', 'RESTRICTED'],
    ['rejected', 'RESTRICTED'],
    ['unsupported', 'RESTRICTED'],
    ['pending', 'PENDING'],
    [undefined, 'PENDING'],
  ] as const)('%s -> %s', (status, expected) => {
    expect(toStripeAccountStatus(status)).toBe(expected)
  })
})

describe('createOnboardingLink', () => {
  test('sem conta: cria a conta v2 com idempotency key por vendedor e grava só se vazio', async () => {
    findUnique
      .mockResolvedValueOnce(seller(null))
      .mockResolvedValueOnce(seller('acct_new'))
    accountsCreate.mockResolvedValue({ id: 'acct_new' })

    const url = await createOnboardingLink('s1')

    expect(url).toBe('https://connect.stripe.test/onboarding')
    expect(accountsCreate).toHaveBeenCalledTimes(1)
    const [params, options] = accountsCreate.mock.calls[0]
    expect(options).toEqual({ idempotencyKey: 'seller-account-s1' })
    expect(params).toMatchObject({
      contact_email: 'tiago@example.com',
      display_name: 'Tiago Tones',
      identity: { country: 'br' },
      configuration: {
        recipient: {
          capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
        },
      },
    })
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 's1', stripeAccountId: null },
      data: { stripeAccountId: 'acct_new', stripeAccountStatus: 'PENDING' },
    })
    expect(accountLinksCreate).toHaveBeenCalledWith({
      account: 'acct_new',
      use_case: {
        type: 'account_onboarding',
        account_onboarding: {
          collection_options: { fields: 'eventually_due' },
          refresh_url: 'https://amplifica.test/api/seller/stripe/onboarding',
          return_url: 'https://amplifica.test/api/seller/stripe/return',
        },
      },
    })
  })

  test('com conta já gravada: não cria outra, só gera o link', async () => {
    findUnique.mockResolvedValue(seller('acct_old'))

    await createOnboardingLink('s1')

    expect(accountsCreate).not.toHaveBeenCalled()
    expect(updateMany).not.toHaveBeenCalled()
    expect(accountLinksCreate).toHaveBeenCalledWith(
      expect.objectContaining({ account: 'acct_old' }),
    )
  })

  test('corrida: se outra aba gravou primeiro, usa o id gravado', async () => {
    findUnique
      .mockResolvedValueOnce(seller(null))
      .mockResolvedValueOnce(seller('acct_winner'))
    accountsCreate.mockResolvedValue({ id: 'acct_loser' })
    updateMany.mockResolvedValue({ count: 0 })

    await createOnboardingLink('s1')

    expect(accountLinksCreate).toHaveBeenCalledWith(
      expect.objectContaining({ account: 'acct_winner' }),
    )
  })

  test('vendedor inexistente: SellerNotFoundError, sem chamar a Stripe', async () => {
    findUnique.mockResolvedValue(null)
    await expect(createOnboardingLink('s1')).rejects.toBeInstanceOf(SellerNotFoundError)
    expect(accountsCreate).not.toHaveBeenCalled()
    expect(accountLinksCreate).not.toHaveBeenCalled()
  })
})

describe('syncStripeAccountStatus', () => {
  test('sem stripeAccountId: NOT_STARTED sem chamar a Stripe nem gravar', async () => {
    findUnique.mockResolvedValue(seller(null))
    expect(await syncStripeAccountStatus('s1')).toBe('NOT_STARTED')
    expect(accountsRetrieve).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  test.each([
    ['active', 'VERIFIED'],
    ['pending', 'PENDING'],
    ['restricted', 'RESTRICTED'],
    [undefined, 'PENDING'],
  ] as const)('capability %s -> grava %s', async (capability, expected) => {
    findUnique.mockResolvedValue(seller('acct_1'))
    accountsRetrieve.mockResolvedValue(accountWithTransfers(capability))

    expect(await syncStripeAccountStatus('s1')).toBe(expected)
    expect(accountsRetrieve).toHaveBeenCalledWith('acct_1', {
      include: ['configuration.recipient'],
    })
    expect(update).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { stripeAccountStatus: expected },
    })
  })

  test('conta sem configuration (resposta sem include) vira PENDING', async () => {
    findUnique.mockResolvedValue(seller('acct_1'))
    accountsRetrieve.mockResolvedValue({ id: 'acct_1' })
    expect(await syncStripeAccountStatus('s1')).toBe('PENDING')
  })

  test('erro da Stripe propaga e nada é gravado', async () => {
    findUnique.mockResolvedValue(seller('acct_1'))
    accountsRetrieve.mockRejectedValue(new Error('stripe down'))
    await expect(syncStripeAccountStatus('s1')).rejects.toThrow('stripe down')
    expect(update).not.toHaveBeenCalled()
  })
})

describe('createDashboardLink', () => {
  test('com conta: devolve a URL do login link', async () => {
    findUnique.mockResolvedValue(seller('acct_1'))
    createLoginLink.mockResolvedValue({ url: 'https://connect.stripe.test/express' })
    expect(await createDashboardLink('s1')).toBe('https://connect.stripe.test/express')
    expect(createLoginLink).toHaveBeenCalledWith('acct_1')
  })

  test('sem conta: lança e não chama a Stripe', async () => {
    findUnique.mockResolvedValue(seller(null))
    await expect(createDashboardLink('s1')).rejects.toBeInstanceOf(SellerNotFoundError)
    expect(createLoginLink).not.toHaveBeenCalled()
  })
})
