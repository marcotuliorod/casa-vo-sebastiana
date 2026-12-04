import { describe, expect, it } from 'vitest'
import { celulaCsv, paraCsv } from '@/lib/exportacao/csv'

describe('planilha CSV', () => {
  it('começa com BOM, separa com ";" e termina as linhas com CRLF', () => {
    expect(paraCsv(['Nome', 'Ativo'], [['Ana', true], ['Bia', false]])).toBe('﻿Nome;Ativo\r\nAna;sim\r\nBia;não\r\n')
  })

  it('põe aspas quando o texto tem ";", aspas ou quebra de linha', () => {
    expect(celulaCsv('a;b')).toBe('"a;b"')
    expect(celulaCsv('diz "oi"')).toBe('"diz ""oi"""')
    expect(celulaCsv('linha 1\nlinha 2')).toBe('"linha 1\nlinha 2"')
  })

  it('não deixa o Excel tratar texto digitado como fórmula', () => {
    expect(celulaCsv('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(celulaCsv('+5531')).toBe("'+5531")
    expect(celulaCsv('-1')).toBe("'-1")
    expect(celulaCsv('@soma')).toBe("'@soma")
  })

  it('vazio para null e undefined; números como texto', () => {
    expect(celulaCsv(null)).toBe('')
    expect(celulaCsv(undefined)).toBe('')
    expect(celulaCsv(10)).toBe('10')
  })
})
