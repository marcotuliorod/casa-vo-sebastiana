'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, X, Copy, Loader2, Check } from 'lucide-react'
import { salvarHorariosPorFaixa, toggleHorarioGrade } from '@/lib/actions/admin'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils/cn'
import {
  DURACOES,
  NOMES_DIAS,
  OPCOES_HORA,
  ORDEM_DIAS,
  erroDasFaixas,
  faixasDaGrade,
  gradeBateComFaixas,
  textoDuracao,
  horariosDasFaixas,
  hora,
  minutos,
  type Faixa,
  type LinhaGrade,
} from '@/lib/agendamento/faixas'

interface Props {
  grade: LinhaGrade[]
  /** Agenda por profissional: de quem é a grade (vazio = do negócio) */
  profissionalId?: string
}

type Semana = Record<number, { atende: boolean; faixas: Faixa[] }>

const FAIXAS_PADRAO: Faixa[] = [
  { inicio: '09:00', fim: '12:00' },
  { inicio: '14:00', fim: '18:00' },
]

function semanaDaGrade(grade: LinhaGrade[]): { duracao: number; semana: Semana } {
  const { duracao, dias } = faixasDaGrade(grade)
  const semana: Semana = {}
  for (const d of ORDEM_DIAS) {
    semana[d] = dias[d]?.length ? { atende: true, faixas: dias[d] } : { atende: false, faixas: [] }
  }
  return { duracao, semana }
}

/** Opções de hora, incluindo a atual quando ela não cai na meia hora (ex.: 12:20). */
function opcoesCom(valor: string): string[] {
  return OPCOES_HORA.includes(valor) ? OPCOES_HORA : [...OPCOES_HORA, valor].sort()
}

const classeSelect =
  'h-11 md:h-9 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-800 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function HorariosPorFaixa({ grade, profissionalId }: Props) {
  const router = useRouter()
  const inicial = semanaDaGrade(grade)
  const [duracao, setDuracao] = useState(inicial.duracao)
  const [semana, setSemana] = useState<Semana>(inicial.semana)
  const [alterado, setAlterado] = useState(false)
  const bate = gradeBateComFaixas(grade)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [salvando, startSalvar] = useTransition()
  const [trocando, startTrocar] = useTransition()

  const duracoes = (DURACOES as readonly number[]).includes(duracao) ? DURACOES : [...DURACOES, duracao].sort((a, b) => a - b)

  const mudar = (fn: (s: Semana) => Semana) => {
    setSemana((s) => fn(structuredClone(s)))
    setAlterado(true)
    setMensagem(null)
  }

  const ligarDia = (dia: number, atende: boolean) =>
    mudar((s) => {
      // Ao ligar um dia, ele começa com as faixas do dia ligado mais próximo antes dele
      const modelo = ORDEM_DIAS.slice(0, ORDEM_DIAS.indexOf(dia as (typeof ORDEM_DIAS)[number]))
        .reverse()
        .map((d) => s[d])
        .find((d) => d.atende && d.faixas.length)
      s[dia] = {
        atende,
        faixas: atende
          ? structuredClone(s[dia].faixas.length ? s[dia].faixas : modelo?.faixas ?? FAIXAS_PADRAO)
          : s[dia].faixas,
      }
      return s
    })

  const mudarFaixa = (dia: number, i: number, campo: keyof Faixa, valor: string) =>
    mudar((s) => {
      s[dia].faixas[i][campo] = valor
      return s
    })

  const adicionarFaixa = (dia: number) =>
    mudar((s) => {
      const ultima = s[dia].faixas[s[dia].faixas.length - 1]
      const inicio = ultima ? Math.min(minutos(ultima.fim) + 60, 22 * 60) : 9 * 60
      s[dia].faixas.push({ inicio: hora(inicio), fim: hora(Math.min(inicio + 3 * 60, 23 * 60 + 30)) })
      return s
    })

  const removerFaixa = (dia: number, i: number) =>
    mudar((s) => {
      s[dia].faixas.splice(i, 1)
      if (s[dia].faixas.length === 0) s[dia].atende = false
      return s
    })

  const copiarParaTodos = (dia: number) =>
    mudar((s) => {
      for (const d of ORDEM_DIAS) {
        if (d !== dia && s[d].atende) s[d].faixas = structuredClone(s[dia].faixas)
      }
      return s
    })

  const erros: Record<number, string | null> = {}
  for (const d of ORDEM_DIAS) erros[d] = semana[d].atende ? erroDasFaixas(semana[d].faixas, duracao) : null
  const temErro = ORDEM_DIAS.some((d) => erros[d])

  const salvar = () => {
    startSalvar(async () => {
      const dias = ORDEM_DIAS.filter((d) => semana[d].atende && semana[d].faixas.length).map((d) => ({
        dia: d,
        faixas: semana[d].faixas,
      }))
      const r = await salvarHorariosPorFaixa({ duracao, dias }, profissionalId)
      if (r.erro) {
        setMensagem({ tipo: 'erro', texto: r.erro })
        return
      }
      setAlterado(false)
      setMensagem({ tipo: 'ok', texto: `Horários salvos: ${r.total} por semana.` })
      router.refresh()
    })
  }

  // Horários já salvos, para ligar e desligar um a um
  const salvosPorDia = new Map<number, LinhaGrade[]>()
  for (const g of [...grade].sort((a, b) => minutos(a.hora_inicio) - minutos(b.hora_inicio))) {
    salvosPorDia.set(g.dia_semana, [...(salvosPorDia.get(g.dia_semana) ?? []), g])
  }

  const alternarHorario = (g: LinhaGrade) => {
    if (!g.id) return
    startTrocar(async () => {
      const r = await toggleHorarioGrade(g.id!, !g.ativo)
      if (r.erro) setMensagem({ tipo: 'erro', texto: r.erro })
      else router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-white p-4">
        <label htmlFor="duracao" className="block text-sm font-medium text-gray-800">
          Duração de cada atendimento
        </label>
        <p className="mt-0.5 text-sm text-gray-600">
          Os horários começam um logo após o outro, dentro de cada intervalo.
        </p>
        <select
          id="duracao"
          value={duracao}
          onChange={(e) => {
            setDuracao(Number(e.target.value))
            setAlterado(true)
            setMensagem(null)
          }}
          className={cn(classeSelect, 'mt-2 w-full sm:w-48')}
        >
          {duracoes.map((d) => (
            <option key={d} value={d}>
              {textoDuracao(d)}
            </option>
          ))}
        </select>
      </div>

      {!bate && (
        <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Seus horários salvos têm durações diferentes entre si. Ao salvar por aqui, todos passam a
          seguir a duração escolhida acima. Confira os dias antes de salvar.
        </p>
      )}

      <ul className="space-y-3">
        {ORDEM_DIAS.map((dia) => {
          const { atende, faixas } = semana[dia]
          const nome = NOMES_DIAS[dia]
          const previstos = atende ? horariosDasFaixas(faixas, duracao) : []
          const salvos = salvosPorDia.get(dia) ?? []
          return (
            <li key={dia} className="rounded-xl border bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 id={`dia-${dia}`} className="font-semibold text-gray-900">
                  {nome}
                </h3>
                <button
                  type="button"
                  role="switch"
                  aria-checked={atende}
                  aria-label={`${nome}: atende`}
                  onClick={() => ligarDia(dia, !atende)}
                  className="flex min-h-11 items-center gap-2 text-sm text-gray-700"
                >
                  <span aria-hidden="true">{atende ? 'Atende' : 'Não atende'}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'relative inline-flex h-6 w-11 rounded-full transition-colors',
                      atende ? 'bg-brand' : 'bg-gray-300'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                        atende ? 'translate-x-5' : 'translate-x-0.5'
                      )}
                    />
                  </span>
                </button>
              </div>

              {atende && (
                <div className="mt-2 space-y-2">
                  {faixas.map((f, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`${nome}, início do intervalo ${i + 1}`}
                        value={f.inicio}
                        onChange={(e) => mudarFaixa(dia, i, 'inicio', e.target.value)}
                        className={classeSelect}
                      >
                        {opcoesCom(f.inicio).map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                      <span className="text-sm text-gray-600">às</span>
                      <select
                        aria-label={`${nome}, fim do intervalo ${i + 1}`}
                        value={f.fim}
                        onChange={(e) => mudarFaixa(dia, i, 'fim', e.target.value)}
                        className={classeSelect}
                      >
                        {opcoesCom(f.fim).map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removerFaixa(dia, i)}
                        aria-label={`Tirar o intervalo das ${f.inicio} às ${f.fim} de ${nome.toLowerCase()}`}
                        className="ml-auto flex h-11 w-11 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 sm:ml-0 md:h-9 md:w-9"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}

                  {erros[dia] && (
                    <p role="alert" className="text-sm text-red-700">
                      {erros[dia]}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-x-4">
                    <button
                      type="button"
                      onClick={() => adicionarFaixa(dia)}
                      className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand md:min-h-9"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Adicionar intervalo
                    </button>
                    <button
                      type="button"
                      onClick={() => copiarParaTodos(dia)}
                      className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand md:min-h-9"
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Copiar para os outros dias de atendimento
                    </button>
                  </div>

                  {alterado ? (
                    <p className="text-sm text-gray-600">
                      {previstos.length === 0
                        ? 'Nenhum horário cabe nesses intervalos.'
                        : `${previstos.length} horário${previstos.length > 1 ? 's' : ''}: ${previstos.map((h) => h.inicio).join(', ')}. O último termina às ${previstos[previstos.length - 1].fim}.`}
                    </p>
                  ) : (
                    salvos.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-600">Toque em um horário para desligar só ele.</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {salvos.map((g) => (
                            <button
                              key={g.id ?? g.hora_inicio}
                              type="button"
                              aria-pressed={g.ativo}
                              disabled={trocando}
                              onClick={() => alternarHorario(g)}
                              aria-label={`${g.hora_inicio.slice(0, 5)}, ${g.ativo ? 'ligado' : 'desligado'}`}
                              className={cn(
                                'min-h-11 rounded-md border px-3 text-sm tabular-nums md:min-h-8',
                                g.ativo
                                  ? 'border-brand/30 bg-brand-light text-brand-dark'
                                  : 'border-dashed border-gray-300 bg-white text-gray-500 line-through'
                              )}
                            >
                              {g.hora_inicio.slice(0, 5)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {/* Barra de salvar: fica acima da barra de navegação do celular */}
      <div className="sticky bottom-20 z-20 rounded-xl border bg-white p-3 shadow-md md:bottom-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            className={cn(
              'text-sm',
              mensagem?.tipo === 'erro' ? 'text-red-700' : mensagem ? 'text-brand-dark' : 'text-gray-600'
            )}
          >
            {mensagem ? mensagem.texto : alterado ? 'Há mudanças não salvas.' : 'Tudo salvo.'}
          </p>
          <Button
            type="button"
            onClick={salvar}
            disabled={!alterado || temErro || salvando}
            className={cn(
              'w-full sm:w-auto',
              alterado
                ? 'bg-brand hover:bg-brand-hover'
                : 'border border-brand/30 bg-white text-brand disabled:opacity-100'
            )}
          >
            {salvando ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            Salvar horários
          </Button>
        </div>
      </div>
    </div>
  )
}
