'use client'

import { use, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useCaminho } from '@/components/negocio/PrefixoNegocio'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { Logo } from '@/components/shared/Logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cancelarAgendamento } from '@/lib/actions/booking'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'

interface Props {
  params: Promise<{ token: string }>
}

export default function CancelarPage({ params }: Props) {
  const { token } = use(params)
  const router = useRouter()
  const caminho = useCaminho()
  const [erro, setErro] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [cancelado, setCancelado] = useState(false)

  const handleCancelar = () => {
    startTransition(async () => {
      const resultado = await cancelarAgendamento(token)
      if (resultado.erro) {
        setErro(resultado.erro)
      } else {
        setCancelado(true)
        setTimeout(() => router.push(caminho(`/agendamento/${token}`)), 2000)
      }
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="text-center mb-8">
          <Logo size="sm" href="/" />
        </div>

        <Card>
          <CardContent className="p-8 text-center space-y-4">
            {cancelado ? (
              <>
                <CheckCircle2 className="mx-auto h-8 w-8 text-brand" aria-hidden="true" />
                <h2 className="text-xl font-semibold text-gray-800">
                  Agendamento cancelado
                </h2>
                <p className="text-sm text-gray-500">Redirecionando...</p>
              </>
            ) : (
              <>
                <AlertTriangle className="h-12 w-12 text-brand-warning mx-auto" />
                <h2 className="text-xl font-serif font-semibold text-brand-dark">
                  Cancelar agendamento?
                </h2>
                <p className="text-sm text-gray-500">
                  Esta ação não pode ser desfeita. Você receberá a confirmação
                  do cancelamento por e-mail.
                </p>

                {erro && (
                  <div role="alert" className="rounded-lg bg-brand-error/10 border border-brand-error/30 p-3 text-sm text-brand-error">
                    {erro}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <Button
                    variant="outline"
                    size="lg"
                    className="flex-1 px-4"
                    disabled={isPending}
                    asChild
                  >
                    <Link href={`/agendamento/${token}`}>Voltar</Link>
                  </Button>
                  <Button
                    variant="destructive"
                    size="lg"
                    className="flex-1 px-4"
                    onClick={handleCancelar}
                    disabled={isPending}
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Cancelando...
                      </>
                    ) : (
                      'Sim, cancelar'
                    )}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
        <RodapePublico className="mt-2" />
      </div>
    </div>
  )
}
