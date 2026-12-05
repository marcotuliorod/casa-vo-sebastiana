import { describe, expect, it } from 'vitest'
import {
  decidirDominio,
  dominiosConfigurados,
  paginaDaCalmarca,
  urlDaCalmarca,
  urlDoNegocioPadrao,
} from '@/lib/negocio/dominios'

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
    for (const caminho of ['/admin', '/auth/login', '/termos', '/estudio-luz', '/estudio-luz/agendar']) {
      expect(decidir('calmarca.com', caminho)).toEqual({ tipo: 'seguir' })
    }
  })

  it('calmarca.com/calmarca vai para a raiz, o endereço único da página da Calmarca', () => {
    expect(decidir('calmarca.com', '/calmarca', 'GET', '?utm=x')).toEqual({
      tipo: 'redirecionar',
      url: 'https://calmarca.com/?utm=x',
      status: 308,
    })
    // O envio do formulário da lista de espera continua sendo atendido onde chegou
    expect(decidir('calmarca.com', '/calmarca', 'POST')).toEqual({ tipo: 'seguir' })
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
    expect(decidir('agenda.mtrm.tech', '/suporte', 'GET', '?de=/x')).toMatchObject({ url: 'https://calmarca.com/suporte?de=/x' })
    expect(decidir('agenda.mtrm.tech', '/estudio-luz/agendar/2026-12-10')).toMatchObject({
      url: 'https://calmarca.com/estudio-luz/agendar/2026-12-10',
    })
    // Página inexistente de outro negócio: o aviso sai em calmarca.com, com a cara dele
    expect(decidir('agenda.mtrm.tech', '/estudio-luz/xyz')).toMatchObject({ url: 'https://calmarca.com/estudio-luz/xyz' })
    // Arquivos da pasta public ficam onde estão
    expect(decidir('agenda.mtrm.tech', '/icones/calmarca.svg')).toEqual({ tipo: 'seguir' })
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

describe('páginas da própria Calmarca (marca da Calmarca no layout geral)', () => {
  it('painel, login, termos e apresentação são da Calmarca em qualquer endereço', () => {
    for (const caminho of ['/admin', '/admin/negocio', '/auth/login', '/termos/privacidade', '/calmarca', '/suporte']) {
      expect(paginaDaCalmarca('agenda.mtrm.tech', caminho, dominios)).toBe(true)
      expect(paginaDaCalmarca('localhost:3000', caminho, null)).toBe(true)
    }
  })

  it('qualquer caminho sem negócio no endereço da Calmarca é dela (inclusive página não encontrada)', () => {
    for (const caminho of ['/', '/favicon.ico', '/sitemap.xml', '/mediuns']) {
      expect(paginaDaCalmarca('calmarca.com', caminho, dominios)).toBe(true)
      expect(paginaDaCalmarca('www.calmarca.com:443', caminho, dominios)).toBe(true)
    }
  })

  it('a Casa em agenda.mtrm.tech, e um endereço só sem domínio próprio, seguem com o negócio padrão', () => {
    for (const caminho of ['/', '/agendar', '/privacidade', '/favicon.ico']) {
      expect(paginaDaCalmarca('agenda.mtrm.tech', caminho, dominios)).toBe(false)
      expect(paginaDaCalmarca('agenda.mtrm.tech', caminho, null)).toBe(false)
    }
  })

  it('páginas públicas do negócio padrão (envios antigos em calmarca.com) não ganham a marca da Calmarca', () => {
    expect(paginaDaCalmarca('calmarca.com', '/agendar', dominios)).toBe(false)
    expect(paginaDaCalmarca('calmarca.com', '/agendamento/abc', dominios)).toBe(false)
  })
})
