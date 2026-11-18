import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const refresh = vi.fn()
const router = { refresh }
vi.mock('next/navigation', () => ({ useRouter: () => router }))

const { PaymentStatusPoller } = await import('./PaymentStatusPoller')

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('PaymentStatusPoller', () => {
  test('não renderiza nada e não atualiza antes de 2,5 s', () => {
    const { container } = render(<PaymentStatusPoller />)
    expect(container).toBeEmptyDOMElement()
    vi.advanceTimersByTime(2499)
    expect(refresh).not.toHaveBeenCalled()
  })

  test('chama router.refresh a cada 2,5 s', () => {
    render(<PaymentStatusPoller />)
    vi.advanceTimersByTime(2500)
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  test('para depois de 24 atualizações', () => {
    render(<PaymentStatusPoller />)
    vi.advanceTimersByTime(2500 * 24)
    expect(refresh).toHaveBeenCalledTimes(24)
    vi.advanceTimersByTime(2500 * 10)
    expect(refresh).toHaveBeenCalledTimes(24)
  })

  test('ao desmontar, para de atualizar', () => {
    const { unmount } = render(<PaymentStatusPoller />)
    vi.advanceTimersByTime(2500)
    unmount()
    vi.advanceTimersByTime(2500 * 5)
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
