import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { renderWithIntl } from '@/test/renderWithIntl'

const approveRevisionAction = vi.fn()
const rejectRevisionAction = vi.fn()
const push = vi.fn()

vi.mock('@/actions/reviewActions', () => ({
  approveRevisionAction,
  rejectRevisionAction,
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const { ReviewDecision } = await import('./ReviewDecision')

describe('ReviewDecision', () => {
  beforeEach(() => {
    approveRevisionAction.mockReset()
    rejectRevisionAction.mockReset()
    push.mockReset()
  })

  test('aprovar chama a action com a versão e volta para a fila', async () => {
    approveRevisionAction.mockResolvedValue({ success: true, data: null })
    renderWithIntl(<ReviewDecision revisionId="r1" />)

    await userEvent.click(screen.getByRole('button', { name: 'Aprovar e publicar' }))

    expect(approveRevisionAction).toHaveBeenCalledWith('r1')
    expect(push).toHaveBeenCalledWith('/admin/products')
  })

  test('motivo com menos de 10 caracteres deixa "Enviar rejeição" desabilitado', async () => {
    renderWithIntl(<ReviewDecision revisionId="r1" />)

    await userEvent.click(screen.getByRole('button', { name: 'Rejeitar' }))
    const reason = screen.getByLabelText('Motivo da rejeição')
    await userEvent.type(reason, 'curto')
    expect(screen.getByRole('button', { name: 'Enviar rejeição' })).toBeDisabled()

    await userEvent.type(reason, ' demais, falta a prévia')
    expect(screen.getByRole('button', { name: 'Enviar rejeição' })).toBeEnabled()
  })

  test('erro da action aparece na tela e não sai da página', async () => {
    approveRevisionAction.mockResolvedValue({
      success: false,
      error: 'Esta versão já foi analisada. Atualize a página para ver o resultado.',
      code: 'ALREADY_REVIEWED',
    })
    renderWithIntl(<ReviewDecision revisionId="r1" />)

    await userEvent.click(screen.getByRole('button', { name: 'Aprovar e publicar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('já foi analisada')
    expect(push).not.toHaveBeenCalled()
  })
})
