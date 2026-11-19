import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import ui from '@/messages/pt-BR/ui.json'
import { renderWithIntl } from '@/test/renderWithIntl'

const saveProductReviewAction = vi.fn()
const refresh = vi.fn()
vi.mock('@/actions/productReviewActions', () => ({ saveProductReviewAction }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

const { ReviewForm } = await import('./ReviewForm')

const copy = ui.product.reviews.form
const TEXT = 'Timbre excelente no meu Helix.'

beforeEach(() => {
  vi.resetAllMocks()
})

describe('ReviewForm', () => {
  test('título fixo e sem nota o botão fica desabilitado; escolher a estrela habilita', async () => {
    const user = userEvent.setup()
    renderWithIntl(<ReviewForm slug="plexi" />)

    expect(
      screen.getByRole('heading', { name: 'Avalie este pack' }),
    ).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'Enviar' })
    expect(submit).toBeDisabled()
    expect(screen.getAllByRole('radio')).toHaveLength(5)

    await user.click(screen.getByRole('radio', { name: '4 estrelas' }))
    expect(submit).toBeEnabled()
  })

  test('envia slug, nota e texto à action; mostra "Avaliação enviada." e atualiza a página', async () => {
    saveProductReviewAction.mockResolvedValue({ success: true, data: null })
    const user = userEvent.setup()
    renderWithIntl(<ReviewForm slug="plexi" />)

    await user.click(screen.getByRole('radio', { name: '5 estrelas' }))
    await user.type(screen.getByLabelText(copy.text), TEXT)
    await user.click(screen.getByRole('button', { name: copy.submit }))

    expect(saveProductReviewAction).toHaveBeenCalledWith({
      productSlug: 'plexi',
      rating: 5,
      text: TEXT,
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Avaliação enviada.')
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('depois de enviar, os campos ficam vazios', async () => {
    saveProductReviewAction.mockResolvedValue({ success: true, data: null })
    const user = userEvent.setup()
    renderWithIntl(<ReviewForm slug="plexi" />)

    await user.click(screen.getByRole('radio', { name: '5 estrelas' }))
    await user.type(screen.getByLabelText(copy.text), TEXT)
    await user.click(screen.getByRole('button', { name: copy.submit }))

    await screen.findByRole('status')
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
    expect(screen.getByLabelText(copy.text)).toHaveValue('')
    expect(screen.getByRole('button', { name: copy.submit })).toBeDisabled()
  })

  test('erro da action aparece em role=alert, não mostra "enviada" e mantém os campos', async () => {
    saveProductReviewAction.mockResolvedValue({
      success: false,
      error: 'Só quem comprou este pack pode avaliar.',
    })
    const user = userEvent.setup()
    renderWithIntl(<ReviewForm slug="plexi" />)

    await user.click(screen.getByRole('radio', { name: '3 estrelas' }))
    await user.type(screen.getByLabelText(copy.text), TEXT)
    await user.click(screen.getByRole('button', { name: copy.submit }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Só quem comprou este pack pode avaliar.',
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.getByRole('radio', { name: '3 estrelas' })).toBeChecked()
    expect(screen.getByLabelText(copy.text)).toHaveValue(TEXT)
  })

  test('nova tentativa limpa o erro anterior', async () => {
    saveProductReviewAction
      .mockResolvedValueOnce({ success: false, error: 'Falhou.' })
      .mockResolvedValueOnce({ success: true, data: null })
    const user = userEvent.setup()
    renderWithIntl(<ReviewForm slug="plexi" />)

    await user.click(screen.getByRole('radio', { name: '4 estrelas' }))
    await user.click(screen.getByRole('button', { name: copy.submit }))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: copy.submit }))

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(await screen.findByRole('status')).toBeInTheDocument()
  })
})
