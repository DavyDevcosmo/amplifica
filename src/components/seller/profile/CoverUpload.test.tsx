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

const upload = vi.hoisted(() => ({ sendUpload: vi.fn() }))
vi.mock('@/lib/uploadTarget', () => upload)
const sendMock = upload.sendUpload
const KEY = 'seller-covers/s1/novo.webp'
const NEW_URL = `https://cdn.test/${KEY}`
const TARGET = {
  method: 'POST' as const,
  url: 'https://api.test/upload',
  key: KEY,
  fields: { public_id: KEY, signature: 's' },
}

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
  actions.requestSellerCoverUploadAction.mockResolvedValue({
    success: true,
    data: TARGET,
  })
  sendMock.mockResolvedValue(undefined)
  actions.confirmSellerCoverAction.mockResolvedValue({
    success: true,
    data: { coverUrl: NEW_URL },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CoverUpload', () => {
  test('sem capa: mostra o lápis "Alterar capa" e a dica de formato', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Alterar capa' })).toHaveAttribute(
      'title',
      'Alterar capa',
    )
    expect(screen.queryByRole('button', { name: 'Adicionar capa' })).toBeNull()
    expect(screen.getByText(/PNG, JPG ou WEBP de até 5 MB/)).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })

  test('com capa: mostra a imagem atual e o mesmo lápis', () => {
    setup('https://cdn.test/atual.webp')
    expect(screen.getByRole('button', { name: 'Alterar capa' })).toBeInTheDocument()
    expect(document.querySelector('img')).toHaveAttribute(
      'src',
      'https://cdn.test/atual.webp',
    )
  })

  test('o seletor aceita só png, jpeg e webp', () => {
    setup()
    expect(fileInput()).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp')
  })

  test('o lápis abre o seletor de arquivo', async () => {
    const { user } = setup()
    const click = vi.spyOn(fileInput(), 'click')
    await user.click(screen.getByRole('button', { name: 'Alterar capa' }))
    expect(click).toHaveBeenCalled()
  })

  test('tipo inválido: mostra toast de erro e não chama nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ type: 'image/gif' }))
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(actions.requestSellerCoverUploadAction).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
    expect(actions.confirmSellerCoverAction).not.toHaveBeenCalled()
  })

  test('maior que 5 MB: toast com a mensagem do limite e não chama nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ size: SELLER_COVER_MAX_BYTES + 1 }))
    expect(toast.error).toHaveBeenCalledWith(errors.coverTooLarge)
    expect(actions.requestSellerCoverUploadAction).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
  })

  test('fluxo feliz: request → envio direto → confirm, troca a prévia e atualiza a página', async () => {
    const { user } = setup()
    const file = imageFile({ size: 2048 })
    await user.upload(fileInput(), file)

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Capa atualizada.'))

    expect(actions.requestSellerCoverUploadAction).toHaveBeenCalledWith({
      contentType: 'image/webp',
      size: 2048,
    })
    expect(sendMock).toHaveBeenCalledWith(TARGET, file, 'image/webp')
    expect(actions.confirmSellerCoverAction).toHaveBeenCalledWith({ key: KEY })

    const [request] = actions.requestSellerCoverUploadAction.mock.invocationCallOrder
    const [put] = sendMock.mock.invocationCallOrder
    const [confirm] = actions.confirmSellerCoverAction.mock.invocationCallOrder
    expect(request).toBeLessThan(put)
    expect(put).toBeLessThan(confirm)

    expect(refresh).toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Alterar capa' })).toBeEnabled()
    expect(document.querySelector('img')).toHaveAttribute('src', NEW_URL)
  })

  test('enquanto envia, o botão fica desabilitado com "Enviando…"', async () => {
    let finishPut: () => void = () => undefined
    sendMock.mockReturnValue(
      new Promise<void>((resolve) => {
        finishPut = resolve
      }),
    )
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    expect(await screen.findByRole('button', { name: /Enviando/ })).toBeDisabled()
    finishPut()
    expect(await screen.findByRole('button', { name: 'Alterar capa' })).toBeEnabled()
  })

  test('falha ao pedir a URL: mostra o erro da action e não envia', async () => {
    actions.requestSellerCoverUploadAction.mockResolvedValue({
      success: false,
      error: 'Sessão expirada',
    })
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Sessão expirada'))
    expect(sendMock).not.toHaveBeenCalled()
    expect(actions.confirmSellerCoverAction).not.toHaveBeenCalled()
  })

  test('envio falha: avisa e não confirma', async () => {
    sendMock.mockRejectedValue(new Error('400'))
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
