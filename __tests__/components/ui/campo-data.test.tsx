import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CampoData, CampoHora, brParaIso, isoParaBr, mascaraData, mascaraHora } from '@/components/ui/campo-data'

describe('conversões de data', () => {
  it('converte entre aaaa-mm-dd e dd/mm/aaaa', () => {
    expect(isoParaBr('2026-12-09')).toBe('09/12/2026')
    expect(isoParaBr('')).toBe('')
    expect(brParaIso('09/12/2026')).toBe('2026-12-09')
  })

  it('recusa data incompleta ou inexistente', () => {
    expect(brParaIso('09/12/26')).toBe('')
    expect(brParaIso('31/02/2026')).toBe('')
    expect(brParaIso('29/02/2028')).toBe('2028-02-29')
  })

  it('põe barras e dois-pontos enquanto a pessoa digita', () => {
    expect(mascaraData('0912')).toBe('09/12')
    expect(mascaraData('09122026999')).toBe('09/12/2026')
    expect(mascaraHora('0930')).toBe('09:30')
    expect(mascaraHora('9:30')).toBe('09:30')
    expect(mascaraHora('9:')).toBe('09')
    expect(mascaraData('9/12/2026')).toBe('09/12/2026')
    expect(mascaraData('09/1')).toBe('09/1')
  })
})

describe('CampoData', () => {
  it('mostra dd/mm/aaaa e envia aaaa-mm-dd no formulário', () => {
    const { container } = render(
      <form>
        <CampoData id="d" name="data" defaultValue="2026-12-09" />
      </form>
    )
    expect(screen.getByRole('textbox')).toHaveValue('09/12/2026')
    expect(container.querySelector('input[type="hidden"][name="data"]')).toHaveValue('2026-12-09')
  })

  it('avisa a data completa digitada', () => {
    const aoMudar = vi.fn()
    render(<CampoData value="" onChange={aoMudar} aria-label="Data" />)
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '24122026' } })
    expect(screen.getByLabelText('Data')).toHaveValue('24/12/2026')
    expect(aoMudar).toHaveBeenLastCalledWith('2026-12-24')
  })

  it('volta ao valor inicial quando o formulário é limpo', () => {
    const { container } = render(
      <form>
        <CampoData name="data" />
      </form>
    )
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '01/01/2027' } })
    fireEvent.reset(container.querySelector('form')!)
    expect(screen.getByRole('textbox')).toHaveValue('')
  })
})

describe('CampoHora', () => {
  it('mostra a hora em 24 horas', () => {
    render(<CampoHora name="hora" defaultValue="14:30:00" />)
    expect(screen.getByRole('textbox')).toHaveValue('14:30')
  })
})
