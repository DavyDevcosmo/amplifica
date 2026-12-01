import { existsSync, globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { FOOTER_GROUPS } from '@/components/layout/SiteFooter'

const root = process.cwd()
const appDir = path.join(root, 'src', 'app')

// Rota "/a/b" existe se houver src/app/**/a/b/page.tsx, ignorando route groups.
function routeExists(route: string) {
  if (route === '/') {
    return globSync('**/page.tsx', { cwd: appDir }).some(
      (f) => f.replace(/\([^/\\]+\)[/\\]/g, '') === 'page.tsx',
    )
  }
  const wanted = route.replace(/^\//, '')
  return globSync('**/page.tsx', { cwd: appDir }).some((file) => {
    const normalized = file
      .split(/[/\\]/)
      .filter((seg) => !/^\(.*\)$/.test(seg))
      .join('/')
    return normalized === `${wanted}/page.tsx`
  })
}

const links: { key: string; href: string }[] = FOOTER_GROUPS.flatMap((group) => [
  ...group.links,
])

describe('SiteFooter', () => {
  it('nenhum grupo fica vazio', () => {
    for (const group of FOOTER_GROUPS) {
      expect(group.links.length).toBeGreaterThan(0)
    }
  })

  it.each(links.map((l) => [l.href]))('o link %s tem página', (href) => {
    const [pathname] = href.split('#')
    expect(routeExists(pathname)).toBe(true)
  })

  it('a âncora de /sell existe no SellLanding', () => {
    const anchored = links.filter((l) => l.href.includes('#'))
    const landing = readFileSync(
      path.join(root, 'src', 'components', 'seller', 'SellLanding.tsx'),
      'utf8',
    )
    expect(existsSync(appDir)).toBe(true)
    for (const link of anchored) {
      const id = link.href.split('#')[1]
      expect(landing).toContain(`id="${id}"`)
    }
  })
})
