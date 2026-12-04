import { describe, expect, it } from 'vitest'
import { decidirDominio, dominiosConfigurados, urlDaCalmarca, urlDoNegocioPadrao } from '@/lib/negocio/dominios'

const ENV = { NEXT_PUBLIC_BASE_URL: 'https://calmarca.com', URL_NEGOCIO_PADRAO: 'https://agenda.mtrm.tech' }
const dominios = dominiosConfigurados(ENV)

function decidir(host: string, caminho: string, metodo = 'GET', busca = '') {
  return decidirDominio(host, caminho, busca, metodo, dominios)
}

describe('dois endereços no mesmo servidor', () => {
  it('sem URL_NEGOCIO_PADRAO (ou igual ao da Calmarca) nada muda', () => {
    expect(dominiosConfigurados({ NEXT_PUBLIC_BASE_URL: 'https://agenda.mtrm.tech' })).toBeNull()
    expect(dominiosConfigurados({ ...ENV, URL_NEGOCIO_PADRAO: 'https://calmarca.com/' })).toBeNull()
    expect(decidirDominio('agenda.mtrm.tech', '/', '', 'GET', null)).toEqual({ tipo: 'seguir' })
  })

  it('a raiz de calmarca.com abre a página da Calmarca', () => {
    expect(decidir('calmarca.com', '/')).toEqual({ tipo: 'reescrever', caminho: '/calmarca' })
    expect(decidir('calmarca.com:443', '/')).toEqual({ tipo: 'reescrever', caminho: '/calmarca' })
  })

  it('calmarca.com atende login, painel, termos e as páginas dos negócios', () => {
    for (const caminho of ['/admin', '/auth/login', '/termos', '/estudio-luz', '/estudio-luz/agendar', '/calmarca']) {
      expect(decidir('calmarca.com', caminho)).toEqual({ tipo: 'seguir' })
    }
  })

  it('páginas do negócio padrão sem nome, abertas em calmarca.com, vão para o endereço dele', () => {
    expect(decidir('calmarca.com', '/agendar', 'GET', '?d=1')).toEqual({
      tipo: 'redirecionar',
      url: 'https://agenda.mtrm.tech/agendar?d=1',
      status: 307,
    })
    expect(decidir('calmarca.com', '/portal/abc')).toMatchObject({ url: 'https://agenda.mtrm.tech/portal/abc' })
  })

  it('www.calmarca.com vai para calmarca.com', () => {
    expect(decidir('www.calmarca.com', '/termos')).toEqual({
      tipo: 'redirecionar',
      url: 'https://calmarca.com/termos',
      status: 308,
    })
  })

  it('a Casa continua na raiz de agenda.mtrm.tech, com os endereços de sempre', () => {
    for (const caminho of ['/', '/agendar', '/agendamento/abc', '/privacidade', '/portal/x', '/icon.png']) {
      expect(decidir('agenda.mtrm.tech', caminho)).toEqual({ tipo: 'seguir' })
    }
  })

  it('os links antigos da Calmarca em agenda.mtrm.tech levam para calmarca.com', () => {
    expect(decidir('agenda.mtrm.tech', '/calmarca')).toEqual({ tipo: 'redirecionar', url: 'https://calmarca.com/', status: 307 })
    expect(decidir('agenda.mtrm.tech', '/admin/agenda')).toMatchObject({ url: 'https://calmarca.com/admin/agenda' })
    expect(decidir('agenda.mtrm.tech', '/auth/login', 'GET', '?x=1')).toMatchObject({ url: 'https://calmarca.com/auth/login?x=1' })
    expect(decidir('agenda.mtrm.tech', '/termos/privacidade')).toMatchObject({ url: 'https://calmarca.com/termos/privacidade' })
    expect(decidir('agenda.mtrm.tech', '/estudio-luz/agendar/2026-12-10')).toMatchObject({
      url: 'https://calmarca.com/estudio-luz/agendar/2026-12-10',
    })
  })

  it('envios de formulário (POST) são atendidos onde chegaram', () => {
    expect(decidir('agenda.mtrm.tech', '/estudio-luz/agendar', 'POST')).toEqual({ tipo: 'seguir' })
    expect(decidir('calmarca.com', '/agendar', 'POST')).toEqual({ tipo: 'seguir' })
    expect(decidir('www.calmarca.com', '/', 'POST')).toEqual({ tipo: 'seguir' })
  })

  it('outros endereços (localhost, IP) seguem como estão', () => {
    expect(decidir('localhost:3000', '/admin')).toEqual({ tipo: 'seguir' })
    expect(decidirDominio(null, '/', '', 'GET', dominios)).toEqual({ tipo: 'seguir' })
  })

  it('endereço do negócio padrão e da Calmarca, sem barra no fim', () => {
    expect(urlDoNegocioPadrao({ ...ENV, URL_NEGOCIO_PADRAO: 'https://agenda.mtrm.tech/' })).toBe('https://agenda.mtrm.tech')
    expect(urlDoNegocioPadrao({ NEXT_PUBLIC_BASE_URL: 'https://calmarca.com' })).toBe('https://calmarca.com')
    expect(urlDaCalmarca({ NEXT_PUBLIC_BASE_URL: 'https://calmarca.com/' })).toBe('https://calmarca.com')
    expect(urlDaCalmarca({})).toBe('http://localhost:3000')
  })
})
