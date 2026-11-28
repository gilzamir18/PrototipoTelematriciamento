import { CircleCheckIcon, PencilIcon, UserPlusIcon, UserXIcon, UsersIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { ContaGerenciada } from '@/servico/contas/area'
import { DialogoDaConta } from './DialogoDaConta'
import { DialogoInativar } from './DialogoInativar'

/**
 * Contas mantidas pela Conta logada (US 16, 17, 19, 21, 22): o Administrador do sistema mantém
 * Profissionais da UBS e Coordenadores da RAPS; o Coordenador da RAPS, Profissionais de Referência.
 */
export function TelaContas() {
  const servico = useServico()
  const { sessao } = useSessaoAutenticada()
  const [aviso, setAviso] = useState('')
  const [, setVersao] = useState(0)

  const opcoes = servico.contas.opcoesDoFormulario(sessao)
  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const lista = servico.contas.listar(sessao)
  if (!lista.ok) return <ErroDoServico erro={lista.erro} />

  function atualizar(mensagem: string) {
    setAviso(mensagem)
    setVersao((versao) => versao + 1)
  }

  const rotulos = opcoes.dados.perfis.map((p) => p.rotulo)
  const grupos = opcoes.dados.perfis.map((p) => ({
    ...p,
    contas: lista.dados.filter((conta) => conta.perfil === p.perfil),
  }))

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="titulo-contas"
        className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-conteudo-topo p-6 sm:p-8"
      >
        <div className="space-y-2">
          <h1 id="titulo-contas" className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
            <UsersIcon aria-hidden="true" className="size-8 shrink-0" />
            Contas
          </h1>
          <p className="text-muted-foreground">
            Cadastre, altere e inative as Contas de {rotulos.join(' e de ')}. Contas são inativadas, nunca excluídas.
          </p>
        </div>
        <DialogoDaConta
          opcoes={opcoes.dados}
          gatilho={
            <Button>
              <UserPlusIcon aria-hidden="true" />
              Nova Conta
            </Button>
          }
          aoSalvar={(conta) =>
            atualizar(`Conta de ${conta.nome} cadastrada. Ela já pode entrar com a senha de demonstração.`)
          }
        />
      </section>

      <p
        role="status"
        className={aviso ? 'flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground' : 'sr-only'}
      >
        {aviso && <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0" />}
        {aviso}
      </p>

      {grupos.map((grupo) => (
        <Card key={grupo.perfil} role="region" aria-labelledby={`grupo-${grupo.perfil}`}>
          <CardHeader>
            <h2 id={`grupo-${grupo.perfil}`} className="text-xl font-bold">
              {grupo.rotulo} ({grupo.contas.length})
            </h2>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {grupo.contas.map((conta) => (
                <ItemDaConta
                  key={conta.id}
                  conta={conta}
                  acoes={
                    conta.ativa && (
                      <>
                        <DialogoDaConta
                          opcoes={opcoes.dados}
                          conta={conta}
                          gatilho={
                            <Button variant="outline" size="sm" aria-label={`Alterar a Conta de ${conta.nome}`}>
                              <PencilIcon aria-hidden="true" />
                              Alterar
                            </Button>
                          }
                          aoSalvar={(alterada) => atualizar(`Conta de ${alterada.nome} alterada.`)}
                        />
                        <DialogoInativar
                          conta={conta}
                          gatilho={
                            <Button variant="outline" size="sm" className="text-destructive" aria-label={`Inativar a Conta de ${conta.nome}`}>
                              <UserXIcon aria-hidden="true" />
                              Inativar
                            </Button>
                          }
                          aoInativar={(inativada) =>
                            atualizar(`Conta de ${inativada.nome} inativada. Ela não entra mais no protótipo.`)
                          }
                        />
                      </>
                    )
                  }
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function ItemDaConta({ conta, acoes }: { conta: ContaGerenciada; acoes: ReactNode }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{conta.nome}</span>
          {conta.ativa ? (
            <Badge className="bg-success-soft text-success-soft-foreground">Ativa</Badge>
          ) : (
            <Badge variant="outline">Inativada</Badge>
          )}
        </p>
        <p className="text-sm break-all text-muted-foreground">{conta.email}</p>
        <p className="text-sm">
          {conta.categoriaProfissional}
          {conta.vinculo && ` · ${conta.vinculo}`}
        </p>
        {!conta.ativa && <p className="text-sm text-muted-foreground">Motivo: {conta.motivoInativacao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </li>
  )
}
