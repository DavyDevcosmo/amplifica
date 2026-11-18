import { describe, expect, test } from 'vitest'
import { pageWindow } from '@/components/catalog/pageWindow'

describe('pageWindow', () => {
  test('poucas páginas: todas, sem reticências', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3])
  })

  test('começo: 1 2 3 … 12', () => {
    expect(pageWindow(2, 12)).toEqual([1, 2, 3, 'gap', 12])
  })

  test('meio: 1 … 5 6 7 … 12', () => {
    expect(pageWindow(6, 12)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12])
  })

  test('fim: 1 … 10 11 12', () => {
    expect(pageWindow(12, 12)).toEqual([1, 'gap', 11, 12])
  })

  test('vizinha da primeira não gera reticências', () => {
    expect(pageWindow(3, 12)).toEqual([1, 2, 3, 4, 'gap', 12])
  })

  test('uma página só', () => {
    expect(pageWindow(1, 1)).toEqual([1])
  })
})
