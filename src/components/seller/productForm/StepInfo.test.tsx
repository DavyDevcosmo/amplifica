import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test } from 'vitest'
import { PRODUCT_TITLE_MAX } from '@/schemas/productSchema'
import { renderWithIntl } from '@/test/renderWithIntl'
import { StepInfo } from './StepInfo'
import { toWizardDraft, type WizardDraft } from './wizardSteps'

// StepInfo é controlado: este wrapper guarda o rascunho como o ProductWizard.
function Harness() {
  const [draft, setDraft] = useState<WizardDraft>(toWizardDraft(undefined))
  return (
    <StepInfo
      draft={draft}
      onChange={(patch) => setDraft((old) => ({ ...old, ...patch }))}
    />
  )
}

describe('StepInfo: nome e descrição curta', () => {
  test('o nome tem limite e mostra quantos caracteres já usou', async () => {
    renderWithIntl(<Harness />)
    const title = screen.getByLabelText('Nome do produto')

    expect(title).toHaveAttribute('maxlength', String(PRODUCT_TITLE_MAX))
    expect(screen.getByText(`0 de ${PRODUCT_TITLE_MAX} caracteres`)).toBeInTheDocument()

    await userEvent.type(title, 'Plexi')
    expect(screen.getByText(`5 de ${PRODUCT_TITLE_MAX} caracteres`)).toBeInTheDocument()
  })

  test('a descrição curta quebra de linha no campo e não aceita Enter', async () => {
    renderWithIntl(<Harness />)
    const short = screen.getByLabelText('Descrição curta')

    expect(short.tagName).toBe('TEXTAREA')
    await userEvent.type(short, 'Plexi{Enter}completo')
    expect(short).toHaveValue('Plexi completo')
  })
})
