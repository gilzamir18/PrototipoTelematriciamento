import { CircleAlertIcon, LogInIcon } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useServico } from '@/contexto-servico'
import { useSessao } from '@/contexto-sessao'
import { FaixaPrototipo } from '@/layout/FaixaPrototipo'
import { Logo } from '@/layout/Logo'
import { INICIO_DO_PERFIL } from '@/navegacao/perfis'
import type { Erro } from '@/servico'
import { PainelContasDeDemonstracao } from './PainelContasDeDemonstracao'

interface EstadoDaNavegacao {
  /** Endereço pedido antes do login (ex.: link recebido); volta para ele depois de entrar. */
  de?: string
}

/** Login por e-mail e senha (US 1, 3, 4) e painel "Contas de demonstração" (US 2). */
export function TelaEntrar() {
  const servico = useServico()
  const { conta, entrar, aviso: avisoDaSessao } = useSessao()
  const estado = (useLocation().state ?? {}) as EstadoDaNavegacao
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<Erro | null>(null)

  const identificacao = servico.sistema.identificar()
  if (!identificacao.ok) throw new Error(identificacao.erro.mensagem)
  const { nome, slogan, aviso } = identificacao.dados

  useEffect(() => {
    document.documentElement.dataset.lado = 'ubs'
  }, [])

  if (conta) return <Navigate to={estado.de ?? INICIO_DO_PERFIL[conta.perfil]} replace />

  function tentar(emailInformado: string, senhaInformada: string) {
    const resultado = entrar(emailInformado, senhaInformada)
    setErro(resultado.ok ? null : resultado.erro)
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    tentar(email, senha)
  }

  const erroDoCampo = (campo: string) => erro?.campos?.[campo]

  return (
    <div className="flex min-h-svh flex-col bg-muted">
      <header>
        <FaixaPrototipo aviso={aviso} />
      </header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-start gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="gap-4">
            <div className="w-fit rounded-xl bg-sidebar p-3 text-sidebar-foreground">
              <Logo nome={nome} slogan={slogan} />
            </div>
            <h1 className="text-2xl font-bold">Entrar</h1>
            <CardDescription>Use o e-mail e a senha da sua Conta.</CardDescription>
          </CardHeader>
          <CardContent>
            <p role="status" className={avisoDaSessao && !erro ? 'mb-4 rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground' : 'sr-only'}>
              {!erro && avisoDaSessao}
            </p>
            <form noValidate onSubmit={enviar} className="space-y-4">
              {erro && (
                <Alert variant="destructive">
                  <CircleAlertIcon aria-hidden="true" />
                  <AlertDescription>{erro.mensagem}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={erroDoCampo('email') ? true : undefined}
                  aria-describedby={erroDoCampo('email') ? 'erro-email' : undefined}
                />
                {erroDoCampo('email') && (
                  <p id="erro-email" className="text-sm text-destructive">
                    {erroDoCampo('email')}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="senha">Senha</Label>
                <Input
                  id="senha"
                  type="password"
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  aria-invalid={erroDoCampo('senha') ? true : undefined}
                  aria-describedby={erroDoCampo('senha') ? 'erro-senha' : undefined}
                />
                {erroDoCampo('senha') && (
                  <p id="erro-senha" className="text-sm text-destructive">
                    {erroDoCampo('senha')}
                  </p>
                )}
              </div>
              <Button type="submit" size="lg" className="w-full">
                <LogInIcon aria-hidden="true" />
                Entrar
              </Button>
            </form>
          </CardContent>
        </Card>
        <PainelContasDeDemonstracao
          onEntrar={(emailDaConta, senhaDaConta) => {
            setEmail(emailDaConta)
            setSenha(senhaDaConta)
            tentar(emailDaConta, senhaDaConta)
          }}
        />
      </main>
    </div>
  )
}
