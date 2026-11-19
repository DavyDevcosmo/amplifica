// Alturas (em %) de uma forma de onda decorativa, sempre iguais para a mesma
// semente: cada produto ou produtor tem o seu desenho fixo.
export function waveformHeights(seed: string, bars: number): number[] {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return Array.from({ length: bars }, (_, index) => {
    const wave = Math.abs(Math.sin((index + (hash % 97)) * 0.6))
    return Math.round((wave * 0.75 + 0.15) * 100)
  })
}
