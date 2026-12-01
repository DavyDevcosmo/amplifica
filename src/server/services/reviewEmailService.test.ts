import { beforeEach, describe, expect, test, vi } from 'vitest'

const { afterMock, sendEmailMock } = vi.hoisted(() => ({
  afterMock: vi.fn<(task: () => unknown) => void>(),
  sendEmailMock: vi.fn<(message: Record<string, string>) => Promise<void>>(),
}))

vi.mock('next/server', () => ({ after: afterMock }))
vi.mock('@/lib/email', () => ({ sendEmail: sendEmailMock }))
vi.mock('@/lib/env', () => ({ env: { BETTER_AUTH_URL: 'https://amplifica.test' } }))

import {
  buildRevisionDecisionEmail,
  notifyRevisionDecision,
  type RevisionDecisionEmail,
} from './reviewEmailService'

const base: RevisionDecisionEmail = {
  to: 'maria@example.com',
  productTitle: 'Plexi 68',
  productSlug: 'plexi-68-abc123',
  productId: 'p1',
  decision: 'APPROVED',
  stillLive: false,
}

describe('buildRevisionDecisionEmail', () => {
  test('aprovado: assunto, texto e link da loja', () => {
    const mail = buildRevisionDecisionEmail(base)

    expect(mail.subject).toBe('Seu produto foi aprovado — Amplifica')
    expect(mail.html).toContain('https://amplifica.test/products/plexi-68-abc123')
    expect(mail.text).toContain('https://amplifica.test/products/plexi-68-abc123')
    expect(mail.text).toContain('“Plexi 68” foi aprovado e já está publicado na loja.')
  })

  test('recusado: assunto, motivo e link de edição', () => {
    const mail = buildRevisionDecisionEmail({
      ...base,
      decision: 'REJECTED',
      reason: 'Falta a prévia de áudio.',
    })

    expect(mail.subject).toBe('Seu produto precisa de ajuste — Amplifica')
    expect(mail.html).toContain('https://amplifica.test/seller/products/p1/edit')
    expect(mail.text).toContain('https://amplifica.test/seller/products/p1/edit')
    expect(mail.text).toContain(
      '“Plexi 68” precisa de ajuste antes de ser publicado. Motivo: Falta a prévia de áudio.',
    )
    expect(mail.text).not.toContain('continua publicada')
  })

  test('motivo é escapado no HTML e literal no texto', () => {
    const mail = buildRevisionDecisionEmail({
      ...base,
      decision: 'REJECTED',
      reason: '<b>x</b> & y',
    })

    expect(mail.html).toContain('&lt;b&gt;x&lt;/b&gt; &amp; y')
    expect(mail.html).not.toContain('<b>x</b>')
    expect(mail.text).toContain('<b>x</b> & y')
  })

  test('título também é escapado no HTML', () => {
    const mail = buildRevisionDecisionEmail({
      ...base,
      productTitle: '<script>1</script>',
    })
    expect(mail.html).not.toContain('<script>')
    expect(mail.html).toContain('&lt;script&gt;')
  })

  test('stillLive avisa que a versão no ar continua publicada', () => {
    const mail = buildRevisionDecisionEmail({
      ...base,
      decision: 'REJECTED',
      reason: 'x',
      stillLive: true,
    })

    expect(mail.html).toContain('A versão que já está na loja continua publicada.')
    expect(mail.text).toContain('A versão que já está na loja continua publicada.')
  })
})

describe('notifyRevisionDecision', () => {
  beforeEach(() => {
    afterMock.mockReset()
    sendEmailMock.mockReset()
    sendEmailMock.mockResolvedValue(undefined)
  })

  test('agenda em after() e envia ao produtor', async () => {
    notifyRevisionDecision(base)
    expect(afterMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock).not.toHaveBeenCalled()

    await afterMock.mock.calls[0][0]()
    expect(sendEmailMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock.mock.calls[0][0].to).toBe('maria@example.com')
  })

  test('falha no envio só vai pro log', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failure = new Error('resend fora do ar')
    sendEmailMock.mockRejectedValue(failure)

    notifyRevisionDecision(base)
    await expect(afterMock.mock.calls[0][0]()).resolves.toBeUndefined()

    expect(consoleError).toHaveBeenCalledWith('[email]', failure)
    consoleError.mockRestore()
  })
})
