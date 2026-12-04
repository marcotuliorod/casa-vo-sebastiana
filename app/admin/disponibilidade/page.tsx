// Gerenciamento da grade de horários
import Link from 'next/link'
import { and, asc, eq, gte, isNull, or } from 'drizzle-orm'
import { formatInTimeZone } from 'date-fns-tz'
import { db } from '@/lib/db'
import { gradeHorarios, datasBloqueadas } from '@/lib/db/schema'
import { GradeHorariosEditor } from './GradeHorariosEditor'
import { BloqueiosLista } from './BloqueiosLista'
import type { GradeHorario, DataBloqueada } from '@/types/database'
import { doNegocio } from '@/lib/negocio/contexto'
import { agendaPorProfissional } from '@/lib/negocio/agenda'
import { listarMediuns } from '@/lib/queries/mediuns'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { cn } from '@/lib/utils/cn'

export const metadata = {
  title: 'Disponibilidade',
}

interface Props {
  searchParams: Promise<{ profissional?: string }>
}

export default async function DisponibilidadePage({ searchParams }: Props) {
  const { profissional: profissionalPedido } = await searchParams

  // Agenda por profissional: a tela mostra a agenda de uma pessoa por vez
  const porProfissional = await agendaPorProfissional()
  const [profissionais, { termos }] = porProfissional
    ? await Promise.all([listarMediuns().then((l) => l.filter((m) => m.ativo)), getIdentidade()])
    : [[], (await getIdentidade())]
  const profissional = porProfissional
    ? (profissionais.find((m) => m.id === profissionalPedido) ?? profissionais[0] ?? null)
    : null

  if (porProfissional && !profissional) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-serif font-bold text-gray-900">Disponibilidade</h1>
        <p className="text-sm text-gray-600">
          A agenda está separada por {termos.profissional}. Cadastre {termos.profissionais} em{' '}
          <Link href="/admin/profissionais" className="text-brand underline">{maiuscula(termos.profissionais)}</Link> para montar
          a grade de cada um.
        </p>
      </div>
    )
  }

  const daGrade = profissional ? eq(gradeHorarios.mediumId, profissional.id) : isNull(gradeHorarios.mediumId)
  const dosBloqueios = profissional
    ? or(isNull(datasBloqueadas.mediumId), eq(datasBloqueadas.mediumId, profissional.id))
    : isNull(datasBloqueadas.mediumId)

  const [linhasGrade, linhasBloqueios] = await Promise.all([
    db
      .select()
      .from(gradeHorarios)
      .where(and(doNegocio(gradeHorarios), daGrade))
      .orderBy(asc(gradeHorarios.diaSemana), asc(gradeHorarios.horaInicio)),
    db
      .select()
      .from(datasBloqueadas)
      .where(
        and(
          doNegocio(datasBloqueadas),
          dosBloqueios,
          gte(datasBloqueadas.dataBloqueada, formatInTimeZone(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'))
        )
      )
      .orderBy(asc(datasBloqueadas.dataBloqueada)),
  ])

  const grade: GradeHorario[] = linhasGrade.map((g) => ({
    id: g.id,
    dia_semana: g.diaSemana,
    hora_inicio: g.horaInicio,
    hora_fim: g.horaFim,
    ativo: g.ativo,
  }))

  const bloqueios: DataBloqueada[] = linhasBloqueios.map((b) => ({
    id: b.id,
    data_bloqueada: b.dataBloqueada,
    hora_inicio: b.horaInicio,
    hora_fim: b.horaFim,
    motivo: b.motivo,
    medium_id: b.mediumId,
    criado_em: b.criadoEm.toISOString(),
  }))

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Disponibilidade</h1>
        <p className="text-sm text-gray-500 mt-1">
          Gerencie a grade de horários e datas bloqueadas.
        </p>
      </div>

      {profissional && (
        <nav aria-label={`Agenda de cada ${termos.profissional}`} className="flex flex-wrap gap-2">
          {profissionais.map((m) => (
            <Link
              key={m.id}
              href={`/admin/disponibilidade?profissional=${m.id}`}
              aria-current={m.id === profissional.id ? 'page' : undefined}
              className={cn(
                'rounded-full border px-4 py-1.5 text-sm transition-colors',
                m.id === profissional.id
                  ? 'bg-brand text-white border-brand'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-brand-muted'
              )}
            >
              {m.nome}
            </Link>
          ))}
        </nav>
      )}

      {/* Grade semanal */}
      <section>
        <h2 className="text-lg font-semibold text-gray-800 mb-3">
          Grade semanal{profissional && <> de {profissional.nome}</>}
        </h2>
        <GradeHorariosEditor key={profissional?.id} grade={grade} profissionalId={profissional?.id} />
      </section>

      {/* Bloqueios */}
      <section>
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Datas / horários bloqueados</h2>
        <BloqueiosLista
          key={profissional?.id}
          bloqueios={bloqueios}
          profissional={profissional ? { id: profissional.id, nome: profissional.nome } : undefined}
        />
      </section>
    </div>
  )
}
