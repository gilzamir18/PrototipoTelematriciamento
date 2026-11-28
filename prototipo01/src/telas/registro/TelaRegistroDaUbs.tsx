import { ArrowLeftIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CabecalhoDoCaso } from '@/telas/caso/CabecalhoDoCaso'
import { RegistroDoEncontro } from './RegistroDoEncontro'

/**
 * O Registro do encontro pela UBS (US 112–120, 127, 128): na Reunião presencial, o Profissional da
 * UBS que participa do Caso preenche o Registro com a Equipe enquanto o Caso está em discussão;
 * depois, qualquer Profissional da UBS do Caso o lê. Encerrar o Caso cabe à Equipe da Reunião.
 */
export function TelaRegistroDaUbs() {
  const { id = '' } = useParams()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aviso, setAviso] = useState('')
  const caso = servico.caso.abrirCasoDaUbs(sessao, id)
  if (!caso.ok) return <ErroDoServico erro={caso.erro} />

  return (
    <section aria-labelledby="titulo-registro-da-ubs" className="space-y-4">
      <Link
        to={`/solicitacoes/${id}/caso`}
        className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        Voltar para o Caso
      </Link>
      <div className="space-y-1 rounded-2xl bg-conteudo-topo p-6">
        <h1 id="titulo-registro-da-ubs" className="text-2xl font-bold text-primary sm:text-3xl">
          Registro do encontro
        </h1>
        <p className="text-muted-foreground">Protocolo: {caso.dados.protocolo ?? '—'}</p>
      </div>
      <CabecalhoDoCaso caso={caso.dados} />
      <p role="status" className={aviso ? 'rounded-lg bg-success-soft px-4 py-2 font-medium text-success-soft-foreground' : 'sr-only'}>
        {aviso}
      </p>
      <RegistroDoEncontro casoId={id} aoEncerrar={setAviso} />
    </section>
  )
}
