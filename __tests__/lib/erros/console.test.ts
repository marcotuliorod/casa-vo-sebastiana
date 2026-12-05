import { describe, it, expect } from 'vitest'
import { ETIQUETA_DO_PROJETO } from '@/lib/erros/console'

describe('etiquetas dos registros de erro', () => {
  it('pega as etiquetas do projeto e deixa de fora as das bibliotecas', () => {
    expect(ETIQUETA_DO_PROJETO.test('[E-mail] Falha ao enviar')).toBe(true)
    expect(ETIQUETA_DO_PROJETO.test('[Cron lembretes] Erro na query:')).toBe(true)
    expect(ETIQUETA_DO_PROJETO.test('[auth][error] JWTSessionError')).toBe(false)
    expect(ETIQUETA_DO_PROJETO.test('Erro qualquer')).toBe(false)
  })
})
