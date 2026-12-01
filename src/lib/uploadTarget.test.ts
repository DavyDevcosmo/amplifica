import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { sendUpload } from './uploadTarget'

class FakeXhr {
  static last: FakeXhr
  method = ''
  url = ''
  headers: Record<string, string> = {}
  body: unknown
  status = 200
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor() {
    FakeXhr.last = this
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }
  send(body: unknown) {
    this.body = body
  }
}

const file = new File(['abc'], 'capa.png', { type: 'image/png' })

beforeEach(() => {
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sendUpload', () => {
  test('PUT manda o arquivo cru com o Content-Type', async () => {
    const done = sendUpload(
      { method: 'PUT', url: 'https://r2.test/put', key: 'k' },
      file,
      'image/png',
    )
    const xhr = FakeXhr.last
    expect(xhr.method).toBe('PUT')
    expect(xhr.url).toBe('https://r2.test/put')
    expect(xhr.headers['Content-Type']).toBe('image/png')
    expect(xhr.body).toBe(file)
    xhr.onload?.()
    await expect(done).resolves.toBeUndefined()
  })

  test('POST manda FormData com os campos assinados e o arquivo, sem Content-Type manual', async () => {
    const done = sendUpload(
      {
        method: 'POST',
        url: 'https://api.test/upload',
        key: 'amplifica/x',
        fields: { public_id: 'amplifica/x', signature: 's' },
      },
      file,
      'image/png',
    )
    const xhr = FakeXhr.last
    expect(xhr.method).toBe('POST')
    expect(xhr.headers).toEqual({})
    const body = xhr.body as FormData
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('public_id')).toBe('amplifica/x')
    expect(body.get('signature')).toBe('s')
    expect((body.get('file') as File).name).toBe('capa.png')
    xhr.onload?.()
    await expect(done).resolves.toBeUndefined()
  })

  test('status fora de 2xx rejeita com o código', async () => {
    const done = sendUpload({ method: 'PUT', url: 'u', key: 'k' }, file, 'image/png')
    FakeXhr.last.status = 400
    FakeXhr.last.onload?.()
    await expect(done).rejects.toThrow('400')
  })

  test('erro de rede rejeita com network', async () => {
    const done = sendUpload({ method: 'PUT', url: 'u', key: 'k' }, file, 'image/png')
    FakeXhr.last.onerror?.()
    await expect(done).rejects.toThrow('network')
  })

  test('progresso em porcentagem', () => {
    const onProgress = vi.fn()
    sendUpload({ method: 'PUT', url: 'u', key: 'k' }, file, 'image/png', onProgress)
    FakeXhr.last.upload.onprogress?.({
      lengthComputable: true,
      loaded: 5,
      total: 10,
    } as ProgressEvent)
    expect(onProgress).toHaveBeenCalledWith(50)
  })
})
