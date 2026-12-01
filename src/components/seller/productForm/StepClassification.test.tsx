import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { renderWithIntl } from '@/test/renderWithIntl'
import { StepClassification } from './StepClassification'
import { toWizardDraft, type WizardDraft } from './wizardSteps'

function renderStep(initial: Partial<WizardDraft> = {}) {
  const onChange = vi.fn()
  renderWithIntl(
    <StepClassification
      draft={{ ...toWizardDraft(undefined), ...initial }}
      onChange={onChange}
    />,
  )
  return onChange
}

// Controlado de verdade, para digitar vários caracteres.
function Harness({ onChange }: { onChange: (patch: Partial<WizardDraft>) => void }) {
  const [draft, setDraft] = useState<WizardDraft>(toWizardDraft(undefined))
  return (
    <StepClassification
      draft={draft}
      onChange={(patch) => {
        onChange(patch)
        setDraft((old) => ({ ...old, ...patch }))
      }}
    />
  )
}

describe('StepClassification: pedaleira e firmware', () => {
  test('clicar no chip "Helix" marca a pedaleira', async () => {
    const onChange = renderStep()
    await userEvent.click(screen.getByRole('button', { name: 'Helix' }))
    expect(onChange).toHaveBeenCalledWith({ compatibility: ['LINE6_HELIX'] })
  })

  test('clicar em um chip marcado desmarca', async () => {
    const onChange = renderStep({ compatibility: ['LINE6_HELIX', 'KEMPER'] })
    const helix = screen.getByRole('button', { name: 'Helix' })
    expect(helix).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(helix)
    expect(onChange).toHaveBeenCalledWith({ compatibility: ['KEMPER'] })
  })

  test('com 5 marcados, os demais chips ficam desabilitados', () => {
    renderStep({
      compatibility: ['LINE6_HELIX', 'KEMPER', 'TONEX', 'FRACTAL', 'BOSS'],
    })
    expect(screen.getByRole('button', { name: 'Zoom' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Outra' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Helix' })).toBeEnabled()
  })

  test('digitar no campo Firmware avisa o formulário', async () => {
    const onChange = vi.fn()
    renderWithIntl(<Harness onChange={onChange} />)
    await userEvent.type(screen.getByLabelText(/Firmware/), '3.80')
    expect(onChange).toHaveBeenLastCalledWith({ firmware: '3.80' })
  })
})
