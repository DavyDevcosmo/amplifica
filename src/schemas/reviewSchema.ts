import * as z from 'zod'

// Limites do motivo de rejeição: o vendedor lê esse texto na lista
// "Meus produtos", então precisa dizer o que corrigir sem virar um ensaio.
export const REJECTION_REASON_MIN = 10
export const REJECTION_REASON_MAX = 500

// As mensagens são chaves do namespace `errors`.
export const revisionIdSchema = z.string().trim().min(1).max(64)

export const rejectRevisionSchema = z.object({
  revisionId: revisionIdSchema,
  reason: z
    .string()
    .trim()
    .min(REJECTION_REASON_MIN, 'rejectionReasonTooShort')
    .max(REJECTION_REASON_MAX, 'rejectionReasonTooLong'),
})
export type RejectRevisionInput = z.input<typeof rejectRevisionSchema>
