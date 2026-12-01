import 'server-only'
import { after } from 'next/server'
import { sendEmail } from '@/lib/email'
import { env } from '@/lib/env'

export type RevisionDecisionEmail = {
  to: string
  productTitle: string
  productSlug: string
  productId: string
  decision: 'APPROVED' | 'REJECTED'
  reason?: string
  /** Recusa de edição: a versão anterior segue no ar. */
  stillLive: boolean
}

const STILL_LIVE = 'A versão que já está na loja continua publicada.'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildRevisionDecisionEmail(input: RevisionDecisionEmail) {
  const title = input.productTitle

  if (input.decision === 'APPROVED') {
    const url = `${env.BETTER_AUTH_URL}/products/${input.productSlug}`
    const line = `“${title}” foi aprovado e já está publicado na loja.`
    return {
      subject: 'Seu produto foi aprovado — Amplifica',
      html: `<p>${escapeHtml(line)}</p><p><a href="${url}">Ver o produto na loja</a></p>`,
      text: `${line}\n\nVer o produto na loja: ${url}`,
    }
  }

  const url = `${env.BETTER_AUTH_URL}/seller/products/${input.productId}/edit`
  const line = `“${title}” precisa de ajuste antes de ser publicado. Motivo: ${input.reason ?? ''}`
  const extra = input.stillLive ? STILL_LIVE : null
  return {
    subject: 'Seu produto precisa de ajuste — Amplifica',
    html: `<p>${escapeHtml(line)}</p>${extra ? `<p>${extra}</p>` : ''}<p><a href="${url}">Ajustar o produto</a></p>`,
    text: `${line}${extra ? `\n\n${extra}` : ''}\n\nAjustar o produto: ${url}`,
  }
}

/**
 * Avisa o produtor que a análise terminou. Roda em `after()`: a resposta não
 * espera o Resend, e uma falha de envio não desfaz a decisão (só vai pro log).
 */
export function notifyRevisionDecision(input: RevisionDecisionEmail) {
  const mail = buildRevisionDecisionEmail(input)
  after(() =>
    sendEmail({ to: input.to, ...mail }).catch((error) =>
      console.error('[email]', error),
    ),
  )
}
