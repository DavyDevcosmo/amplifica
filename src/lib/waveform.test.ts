import { describe, expect, test } from 'vitest'
import { waveformHeights } from './waveform'

describe('waveformHeights', () => {
  test('devolve uma altura por barra', () => {
    expect(waveformHeights('davi', 96)).toHaveLength(96)
    expect(waveformHeights('davi', 1)).toHaveLength(1)
    expect(waveformHeights('davi', 0)).toEqual([])
  })

  test('é determinística: mesma semente, mesmo desenho', () => {
    expect(waveformHeights('plexi-68', 40)).toEqual(waveformHeights('plexi-68', 40))
  })

  test('sementes diferentes dão desenhos diferentes', () => {
    expect(waveformHeights('davi', 40)).not.toEqual(waveformHeights('tiago', 40))
  })

  test('mais barras estendem o mesmo desenho (prefixo igual)', () => {
    expect(waveformHeights('davi', 96).slice(0, 20)).toEqual(
      waveformHeights('davi', 20),
    )
  })

  test.each(['', 'a', 'davi', 'Érico Ñandú', 'x'.repeat(500), '🎸 timbre'])(
    'alturas inteiras entre 15 e 90 (semente %j)',
    (seed) => {
      for (const h of waveformHeights(seed, 200)) {
        expect(Number.isInteger(h)).toBe(true)
        expect(h).toBeGreaterThanOrEqual(15)
        expect(h).toBeLessThanOrEqual(90)
      }
    },
  )
})
