import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

type Cron = { path: string; schedule: string }

const root = process.cwd()
const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
  crons?: Cron[]
}
const crons = config.crons ?? []

describe('vercel.json crons', () => {
  it('agenda a limpeza diária de cadastros não verificados', () => {
    expect(crons).toContainEqual({
      path: '/api/cron/cleanupUnverifiedUsers',
      schedule: '0 6 * * *',
    })
  })

  it('cada path de cron tem uma rota existente', () => {
    for (const { path } of crons) {
      expect(existsSync(join(root, 'src/app', path, 'route.ts')), path).toBe(true)
    }
  })
})
