import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderWithIntl } from '@/test/renderWithIntl'
import { PublicPageLink } from './PublicPageLink'

const url = 'https://amplifica.test/stores/loja-teste'

function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('PublicPageLink', () => {
  test('mostra o endereço e o link Abrir', () => {
    renderWithIntl(<PublicPageLink url={url} />)
    expect(screen.getByText(url)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', url)
  })

  test('copiar chama o clipboard e avisa', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    mockClipboard(writeText)
    renderWithIntl(<PublicPageLink url={url} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }))
    expect(writeText).toHaveBeenCalledWith(url)
    expect(await screen.findByRole('status')).toHaveTextContent('Link copiado')
  })

  test('avisa quando não consegue copiar', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('negado')))
    renderWithIntl(<PublicPageLink url={url} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não deu para copiar. Selecione o endereço e copie.',
    )
    expect(screen.getByText(url)).toBeInTheDocument()
  })

  test('sem navigator.clipboard também avisa', async () => {
    renderWithIntl(<PublicPageLink url={url} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Não deu para copiar')
  })
})
