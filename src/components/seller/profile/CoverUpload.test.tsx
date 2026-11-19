import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'
import { SELLER_COVER_MAX_BYTES } from '@/schemas/sellerSchema'
import { renderWithIntl } from '@/test/renderWithIntl'
import { CoverUpload } from './CoverUpload'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}))

const actions = vi.hoisted(() => ({
  requestSellerCoverUploadAction: vi.fn(),
  confirmSellerCoverAction: vi.fn(),
}))
vi.mock('@/actions/sellerActions', () => actions)

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

const fetchMock = vi.fn()
const KEY = 'seller-covers/s1/novo.webp'
const NEW_URL = `https://cdn.test/${KEY}`

function imageFile({
  type = 'image/webp',
  size,
}: {
  type?: string
  size?: number
} = {}) {
  const file = new File(['capa'], 'capa.webp', { type })
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
  return file
}

// O input de arquivo fica escondido atrás do botão; o upload acontece nele.
function fileInput() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('input de arquivo não encontrado')
  return input
}

// applyAccept: false para simular um arquivo que escapou do filtro do
// seletor (o navegador não garante o `accept`); a validação é do componente.
function setup(initialUrl: string | null = null) {
  const user = userEvent.setup({ applyAccept: false })
  const view = renderWithIntl(<CoverUpload initialUrl={initialUrl} />)
  return { user, ...view }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', fetchMock)
  actions.requestSellerCoverUploadAction.mockResolvedValue({
    success: true,
    data: { uploadUrl: 'https://r2.test/put?sig=1', key: KEY },
  })
  fetchMock.mockResolvedValue({ ok: true })
  actions.confirmSellerCoverAction.mockResolvedValue({
    success: true,
    data: { coverUrl: NEW_URL },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CoverUpload', () => {
  test('sem capa: mostra "Adicionar capa" e a dica de formato', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Adicionar capa' })).toBeInTheDocument()
    expect(screen.getByText(/PNG, JPG ou WEBP de até 5 MB/)).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })

  test('com capa: mostra a imagem atual e "Trocar capa"', () => {
    setup('https://cdn.test/atual.webp')
    expect(screen.getByRole('button', { name: 'Trocar capa' })).toBeInTheDocument()
    expect(document.querySelector('img')).toHaveAttribute(
      'src',
      'https://cdn.test/atual.webp',
    )
  })

  test('o seletor aceita só png, jpeg e webp', () => {
    setup()
    expect(fileInput()).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp')
  })

  test('o botão abre o seletor de arquivo', async () => {
    const { user } = setup()
    const click = vi.spyOn(fileInput(), 'click')
    await user.click(screen.getByRole('button', { name: 'Adicionar capa' }))
    expect(click).toHaveBeenCalled()
  })

  test('tipo inválido: mostra toast de erro e não chama nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ type: 'image/gif' }))
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(actions.requestSellerCoverUploadAction).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(actions.confirmSellerCoverAction).not.toHaveBeenCalled()
  })

  test('maior que 5 MB: toast com a mensagem do limite e não chama nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ size: SELLER_COVER_MAX_BYTES + 1 }))
    expect(toast.error).toHaveBeenCalledWith(errors.coverTooLarge)
    expect(actions.requestSellerCoverUploadAction).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('fluxo feliz: request → PUT no R2 → confirm, troca a prévia e atualiza a página', async () => {
    const { user } = setup()
    const file = imageFile({ size: 2048 })
    await user.upload(fileInput(), file)

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Capa atualizada.'))

    expect(actions.requestSellerCoverUploadAction).toHaveBeenCalledWith({
      contentType: 'image/webp',
      size: 2048,
    })
    expect(fetchMock).toHaveBeenCalledWith('https://r2.test/put?sig=1', {
      method: 'PUT',
      headers: { 'Content-Type': 'image/webp' },
      body: file,
    })
    expect(actions.confirmSellerCoverAction).toHaveBeenCalledWith({ key: KEY })

    const [request] = actions.requestSellerCoverUploadAction.mock.invocationCallOrder
    const [put] = fetchMock.mock.invocationCallOrder
    const [confirm] = actions.confirmSellerCoverAction.mock.invocationCallOrder
    expect(request).toBeLessThan(put)
    expect(put).toBeLessThan(confirm)

    expect(refresh).toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Trocar capa' })).toBeEnabled()
    expect(document.querySelector('img')).toHaveAttribute('src', NEW_URL)
  })

  test('enquanto envia, o botão fica desabilitado com "Enviando…"', async () => {
    let finishPut: (value: { ok: boolean }) => void = () => undefined
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        finishPut = resolve
      }),
    )
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    expect(await screen.findByRole('button', { name: /Enviando/ })).toBeDisabled()
    finishPut({ ok: true })
    expect(await screen.findByRole('button', { name: 'Trocar capa' })).toBeEnabled()
  })

  test('falha ao pedir a URL: mostra o erro da action e não envia', async () => {
    actions.requestSellerCoverUploadAction.mockResolvedValue({
      success: false,
      error: 'Sessão expirada',
    })
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Sessão expirada'))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(actions.confirmSellerCoverAction).not.toHaveBeenCalled()
  })

  test('PUT no R2 falha: avisa e não confirma', async () => {
    fetchMock.mockResolvedValue({ ok: false })
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Não deu para enviar a imagem. Tente de novo.',
      ),
    )
    expect(actions.confirmSellerCoverAction).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  })

  test('confirmação recusada: mostra o erro e mantém a capa anterior', async () => {
    actions.confirmSellerCoverAction.mockResolvedValue({
      success: false,
      error: errors.actionFailed,
    })
    const { user } = setup('https://cdn.test/atual.webp')
    await user.upload(fileInput(), imageFile())

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(errors.actionFailed))
    expect(toast.success).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(document.querySelector('img')).toHaveAttribute(
      'src',
      'https://cdn.test/atual.webp',
    )
  })
})
