import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'
import { renderWithIntl } from '@/test/renderWithIntl'
import { AvatarUpload } from './AvatarUpload'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}))

const actions = vi.hoisted(() => ({
  requestAvatarUploadAction: vi.fn(),
  confirmAvatarAction: vi.fn(),
}))
vi.mock('@/actions/userActions', () => actions)

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

const upload = vi.hoisted(() => ({ sendUpload: vi.fn() }))
vi.mock('@/lib/uploadTarget', () => upload)
const sendMock = upload.sendUpload

const AVATAR_MAX_BYTES = 2 * 1024 * 1024
const KEY = 'avatars/u1/novo.webp'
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
  const file = new File(['foto'], 'foto.webp', { type })
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
  return file
}

// O input de arquivo fica escondido atrás do botão; o upload acontece nele.
function fileInput() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('input de arquivo não encontrado')
  return input
}

// O AvatarImage do Radix só monta o <img> depois que a imagem carrega (o que
// não acontece no jsdom), então a prévia não é verificável pelo DOM; o
// `onUploaded` é o sinal observável da URL nova.
function setup({
  image = null,
  variant,
}: {
  image?: string | null
  variant?: 'default' | 'pencil'
} = {}) {
  const onUploaded = vi.fn()
  // applyAccept: false para simular um arquivo que escapou do filtro do
  // seletor (o navegador não garante o `accept`); a validação é do componente.
  const user = userEvent.setup({ applyAccept: false })
  const view = renderWithIntl(
    <AvatarUpload
      user={{ name: 'Ana Souza', image }}
      variant={variant}
      onUploaded={onUploaded}
    />,
  )
  return { user, onUploaded, ...view }
}

beforeEach(() => {
  vi.clearAllMocks()
  actions.requestAvatarUploadAction.mockResolvedValue({ success: true, data: TARGET })
  sendMock.mockResolvedValue(undefined)
  actions.confirmAvatarAction.mockResolvedValue({
    success: true,
    data: { imageUrl: NEW_URL },
  })
})

describe('AvatarUpload', () => {
  test('padrão: mostra as iniciais, o botão "Trocar foto" e a dica', () => {
    setup()
    expect(screen.getByText('AS')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trocar foto' })).toBeEnabled()
    expect(screen.getByText('PNG, JPEG ou WEBP até 2 MB.')).toBeInTheDocument()
  })

  test('variante lápis: botão com rótulo acessível "Mudar foto"', () => {
    setup({ variant: 'pencil' })
    expect(screen.getByRole('button', { name: 'Mudar foto' })).toBeEnabled()
  })

  test('o seletor aceita só png, jpeg e webp', () => {
    setup()
    expect(fileInput()).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp')
  })

  test('o botão abre o seletor de arquivo', async () => {
    const { user } = setup()
    const click = vi.spyOn(fileInput(), 'click')
    await user.click(screen.getByRole('button', { name: 'Trocar foto' }))
    expect(click).toHaveBeenCalled()
  })

  test('tipo inválido: mostra toast de erro e não chama nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ type: 'image/gif' }))
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(actions.requestAvatarUploadAction).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
    expect(actions.confirmAvatarAction).not.toHaveBeenCalled()
  })

  test('maior que 2 MB: toast com a mensagem do limite e não chama nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ size: AVATAR_MAX_BYTES + 1 }))
    expect(toast.error).toHaveBeenCalledWith(errors.avatarTooLarge)
    expect(actions.requestAvatarUploadAction).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
    expect(actions.confirmAvatarAction).not.toHaveBeenCalled()
  })

  test('exatamente 2 MB passa na validação', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ size: AVATAR_MAX_BYTES }))
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(actions.requestAvatarUploadAction).toHaveBeenCalledWith({
      contentType: 'image/webp',
      size: AVATAR_MAX_BYTES,
    })
  })

  test('fluxo feliz: request → envio direto → confirm, avisa a URL nova e atualiza a página', async () => {
    const { user, onUploaded } = setup()
    const file = imageFile({ size: 2048 })
    await user.upload(fileInput(), file)

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Foto atualizada'))

    expect(actions.requestAvatarUploadAction).toHaveBeenCalledWith({
      contentType: 'image/webp',
      size: 2048,
    })
    expect(sendMock).toHaveBeenCalledWith(TARGET, file, 'image/webp')
    expect(actions.confirmAvatarAction).toHaveBeenCalledWith({ key: KEY })

    const [request] = actions.requestAvatarUploadAction.mock.invocationCallOrder
    const [send] = sendMock.mock.invocationCallOrder
    const [confirm] = actions.confirmAvatarAction.mock.invocationCallOrder
    expect(request).toBeLessThan(send)
    expect(send).toBeLessThan(confirm)

    expect(onUploaded).toHaveBeenCalledWith(NEW_URL)
    expect(refresh).toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Trocar foto' })).toBeEnabled()
  })

  test('aceita o alvo PUT (fallback R2) sem mudar o fluxo', async () => {
    const putTarget = {
      method: 'PUT' as const,
      url: 'https://r2.test/signed',
      key: KEY,
    }
    actions.requestAvatarUploadAction.mockResolvedValue({
      success: true,
      data: putTarget,
    })
    const { user } = setup()
    const file = imageFile({ type: 'image/png', size: 1024 })
    await user.upload(fileInput(), file)

    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(sendMock).toHaveBeenCalledWith(putTarget, file, 'image/png')
    expect(actions.confirmAvatarAction).toHaveBeenCalledWith({ key: KEY })
  })

  test('enquanto envia, o botão fica desabilitado com "Enviando…"', async () => {
    let finishSend: () => void = () => undefined
    sendMock.mockReturnValue(
      new Promise<void>((resolve) => {
        finishSend = resolve
      }),
    )
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    expect(await screen.findByRole('button', { name: /Enviando/ })).toBeDisabled()
    finishSend()
    expect(await screen.findByRole('button', { name: 'Trocar foto' })).toBeEnabled()
  })

  test('variante lápis: botão desabilitado durante o envio', async () => {
    let finishSend: () => void = () => undefined
    sendMock.mockReturnValue(
      new Promise<void>((resolve) => {
        finishSend = resolve
      }),
    )
    const { user } = setup({ variant: 'pencil' })
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mudar foto' })).toBeDisabled(),
    )
    finishSend()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mudar foto' })).toBeEnabled(),
    )
  })

  test('falha ao pedir o upload: mostra o erro da action e não envia', async () => {
    actions.requestAvatarUploadAction.mockResolvedValue({
      success: false,
      error: 'Sessão expirada',
    })
    const { user, onUploaded } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Sessão expirada'))
    expect(sendMock).not.toHaveBeenCalled()
    expect(actions.confirmAvatarAction).not.toHaveBeenCalled()
    expect(onUploaded).not.toHaveBeenCalled()
  })

  test('envio falha: avisa e não confirma', async () => {
    sendMock.mockRejectedValue(new Error('400'))
    const { user, onUploaded } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Falha ao enviar a imagem'),
    )
    expect(actions.confirmAvatarAction).not.toHaveBeenCalled()
    expect(onUploaded).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Trocar foto' })).toBeEnabled()
  })

  test('confirmação recusada: mostra o erro e não avisa URL nova', async () => {
    actions.confirmAvatarAction.mockResolvedValue({
      success: false,
      error: errors.actionFailed,
    })
    const { user, onUploaded } = setup({ image: 'https://cdn.test/atual.webp' })
    await user.upload(fileInput(), imageFile())

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(errors.actionFailed))
    expect(toast.success).not.toHaveBeenCalled()
    expect(onUploaded).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  })
})
