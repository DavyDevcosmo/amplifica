import { describe, expect, test } from 'vitest'
import { contentDisposition } from './contentDisposition'

describe('contentDisposition', () => {
  test('força o download com o nome original', () => {
    expect(contentDisposition('plexi-68.zip')).toBe(
      `attachment; filename="plexi-68.zip"; filename*=UTF-8''plexi-68.zip`,
    )
  })

  test('aspas e barras não quebram o cabeçalho', () => {
    const header = contentDisposition('pack "final"\\v2.zip')
    expect(header).toContain('filename="pack _final__v2.zip"')
    expect(header).toContain(`filename*=UTF-8''pack%20%22final%22%5Cv2.zip`)
  })

  test('acentos vão como _ no nome simples e codificados no filename*', () => {
    const header = contentDisposition('timbre ção.zip')
    expect(header).toContain('filename="timbre __o.zip"')
    expect(header).toContain(`filename*=UTF-8''timbre%20%C3%A7%C3%A3o.zip`)
  })

  test('nome vazio vira "arquivo"', () => {
    expect(contentDisposition('')).toContain('filename="arquivo"')
  })
})
