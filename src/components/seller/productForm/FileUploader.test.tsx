import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'
import { renderWithIntl } from '@/test/renderWithIntl'
import { FileUploader } from './FileUploader'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}))

const actions = vi.hoisted(() => ({
  requestProductUploadAction: vi.fn(),
  confirmProductUploadAction: vi.fn(),
  removeProductFileAction: vi.fn(),
}))
vi.mock('@/actions/productActions', () => actions)

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

const upload = vi.hoisted(() => ({ sendUpload: vi.fn() }))
vi.mock('@/lib/uploadTarget', () => upload)
const sendMock = upload.sendUpload

type Props = ComponentProps<typeof FileUploader>
type ProductFile = Props['files'][number]

const PRODUCT_ID = 'p1'
const COVER_MAX_BYTES = 5 * 1024 * 1024
const KEY = 'product-covers/p1/capa.webp'
const TARGET = {
  method: 'POST' as const,
  url: 'https://api.test/upload',
  key: KEY,
  fields: { public_id: KEY, signature: 's' },
}

function imageFile({
  name = 'capa.webp',
  type = 'image/webp',
  size,
}: {
  name?: string
  type?: string
  size?: number
} = {}) {
  const file = new File(['capa'], name, { type })
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
  return file
}

function fileInput() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('input de arquivo não encontrado')
  return input
}

function setup(props: Partial<Props> = {}) {
  const user = userEvent.setup({ applyAccept: false })
  const view = renderWithIntl(
    <FileUploader
      productId={PRODUCT_ID}
      kind="COVER_IMAGE"
      files={[]}
      disabled={false}
      {...props}
    />,
  )
  return { user, ...view }
}

beforeEach(() => {
  vi.clearAllMocks()
  actions.requestProductUploadAction.mockResolvedValue({ success: true, data: TARGET })
  sendMock.mockResolvedValue(undefined)
  actions.confirmProductUploadAction.mockResolvedValue({
    success: true,
    data: undefined,
  })
  actions.removeProductFileAction.mockResolvedValue({ success: true, data: undefined })
})

describe('FileUploader — capa do produto', () => {
  test('sem capa: mostra o botão de envio e o seletor aceita só jpeg, png e webp', () => {
    setup()
    expect(screen.getByRole('button', { name: /Enviar imagem 16:10/ })).toBeEnabled()
    expect(fileInput()).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp')
  })

  test('com capa: mostra a imagem e o botão de remover, sem seletor', () => {
    const cover: ProductFile = {
      id: 'f1',
      kind: 'COVER_IMAGE',
      fileName: 'capa.webp',
      sizeBytes: 1000,
      url: 'https://res.cloudinary.test/capa.webp',
    }
    setup({ files: [cover] })
    expect(screen.getByRole('img', { name: 'Capa do produto' })).toHaveAttribute(
      'src',
      'https://res.cloudinary.test/capa.webp',
    )
    expect(screen.getByRole('button', { name: 'Remover capa.webp' })).toBeEnabled()
    expect(document.querySelector('input[type="file"]')).toBeNull()
  })

  test('tipo inválido: toast e nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ name: 'capa.gif', type: 'image/gif' }))
    expect(toast.error).toHaveBeenCalledWith(errors.seller.fileTypeNotAllowed, {
      description: 'capa.gif',
    })
    expect(actions.requestProductUploadAction).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
    expect(actions.confirmProductUploadAction).not.toHaveBeenCalled()
  })

  test('maior que 5 MB: toast do limite e nenhuma action', async () => {
    const { user } = setup()
    await user.upload(fileInput(), imageFile({ size: COVER_MAX_BYTES + 1 }))
    expect(toast.error).toHaveBeenCalledWith(errors.seller.fileTooLarge, {
      description: 'capa.webp',
    })
    expect(actions.requestProductUploadAction).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
  })

  test('fluxo feliz: request → envio direto → confirm com a key e atualiza a página', async () => {
    const { user } = setup()
    const file = imageFile({ size: 2048 })
    await user.upload(fileInput(), file)

    await waitFor(() => expect(refresh).toHaveBeenCalled())

    expect(actions.requestProductUploadAction).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      kind: 'COVER_IMAGE',
      fileName: 'capa.webp',
      contentType: 'image/webp',
      sizeBytes: 2048,
    })
    expect(sendMock).toHaveBeenCalledWith(
      TARGET,
      file,
      'image/webp',
      expect.any(Function),
    )
    expect(actions.confirmProductUploadAction).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      kind: 'COVER_IMAGE',
      key: KEY,
      fileName: 'capa.webp',
    })

    const [request] = actions.requestProductUploadAction.mock.invocationCallOrder
    const [send] = sendMock.mock.invocationCallOrder
    const [confirm] = actions.confirmProductUploadAction.mock.invocationCallOrder
    expect(request).toBeLessThan(send)
    expect(send).toBeLessThan(confirm)
    expect(toast.error).not.toHaveBeenCalled()
  })

  test('mostra a barra de progresso com o percentual reportado pelo envio', async () => {
    let finishSend: () => void = () => undefined
    sendMock.mockImplementation(
      (_target, _file, _type, onProgress: (percent: number) => void) =>
        new Promise<void>((resolve) => {
          onProgress(40)
          finishSend = resolve
        }),
    )
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    const bar = await screen.findByRole('progressbar', { name: 'Enviando capa.webp' })
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '40'))
    expect(screen.getByRole('button', { name: /Enviar imagem 16:10/ })).toBeDisabled()

    finishSend()
    await waitFor(() =>
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument(),
    )
  })

  test('envio falha: avisa e não confirma nem atualiza', async () => {
    sendMock.mockRejectedValue(new Error('400'))
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Não foi possível enviar o arquivo. Tente de novo.',
        { description: 'capa.webp' },
      ),
    )
    expect(actions.confirmProductUploadAction).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  test('uploads indisponíveis: mostra o erro e trava o seletor', async () => {
    actions.requestProductUploadAction.mockResolvedValue({
      success: false,
      error: errors.seller.uploadsUnavailable,
      code: 'UPLOADS_UNAVAILABLE',
    })
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(errors.seller.uploadsUnavailable, {
        description: 'capa.webp',
      }),
    )
    expect(sendMock).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Enviar imagem 16:10/ })).toBeDisabled()
  })

  test('confirmação recusada: mostra o erro e não atualiza', async () => {
    actions.confirmProductUploadAction.mockResolvedValue({
      success: false,
      error: errors.seller.uploadMissing,
    })
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(errors.seller.uploadMissing, {
        description: 'capa.webp',
      }),
    )
    expect(refresh).not.toHaveBeenCalled()
  })

  test('action que lança: avisa a falha de envio sem quebrar', async () => {
    actions.requestProductUploadAction.mockRejectedValue(new Error('rede'))
    const { user } = setup()
    await user.upload(fileInput(), imageFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Não foi possível enviar o arquivo. Tente de novo.',
        { description: 'capa.webp' },
      ),
    )
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})

describe('FileUploader — pack (vários arquivos)', () => {
  test('um arquivo falha e o outro segue; atualiza a página uma vez', async () => {
    sendMock.mockRejectedValueOnce(new Error('400')).mockResolvedValueOnce(undefined)
    const { user } = setup({ kind: 'DELIVERABLE' })
    const a = new File(['a'], 'a.zip', { type: 'application/zip' })
    const b = new File(['b'], 'b.zip', { type: 'application/zip' })
    await user.upload(fileInput(), [a, b])

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(actions.requestProductUploadAction).toHaveBeenCalledTimes(2)
    expect(actions.confirmProductUploadAction).toHaveBeenCalledTimes(1)
    expect(actions.confirmProductUploadAction).toHaveBeenCalledWith(
      expect.objectContaining({ fileName: 'b.zip' }),
    )
    expect(toast.error).toHaveBeenCalledWith(
      'Não foi possível enviar o arquivo. Tente de novo.',
      { description: 'a.zip' },
    )
  })
})
