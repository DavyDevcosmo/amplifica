import { describe, expect, test } from 'vitest'
import { REJECTION_REASON_MAX, rejectRevisionSchema } from './reviewSchema'

function parse(reason: string) {
  return rejectRevisionSchema.safeParse({ revisionId: 'r1', reason })
}

describe('rejectRevisionSchema', () => {
  test('motivo vazio, só espaços ou curto demais aponta rejectionReasonTooShort', () => {
    for (const reason of ['', '          ', 'curto']) {
      const result = parse(reason)
      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.message).toBe('rejectionReasonTooShort')
    }
  })

  test('motivo longo demais aponta rejectionReasonTooLong', () => {
    const result = parse('x'.repeat(REJECTION_REASON_MAX + 1))
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('rejectionReasonTooLong')
  })

  test('apara os espaços do motivo', () => {
    const result = parse('  motivo válido aqui  ')
    expect(result.success).toBe(true)
    expect(result.data?.reason).toBe('motivo válido aqui')
  })

  test('exige o id da versão', () => {
    expect(
      rejectRevisionSchema.safeParse({ revisionId: ' ', reason: 'motivo válido aqui' })
        .success,
    ).toBe(false)
  })
})
