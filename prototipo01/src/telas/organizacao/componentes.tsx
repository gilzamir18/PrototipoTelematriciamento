import { CircleAlertIcon, PencilIcon, PowerOffIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Erro, Resultado } from '@/servico'
import type { UltimaAlteracao } from '@/servico/organizacao/cadastros'

/** Título da tela de cadastro, com a ação principal ao lado (embaixo, no celular). */
export function CabecalhoDoCadastro({ titulo, descricao, acao }: { titulo: string; descricao: string; acao: ReactNode }) {
  return (
    <section
      aria-labelledby="titulo-cadastro"
      className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-conteudo-topo p-6 sm:p-8"
    >
      <div className="min-w-0 space-y-2">
        <h1 id="titulo-cadastro" className="text-2xl font-bold text-primary sm:text-3xl">
          {titulo}
        </h1>
        <p className="text-muted-foreground">{descricao}</p>
      </div>
      {acao}
    </section>
  )
}

/** "Ativa" ou "Inativa" em texto, nunca só pela cor (US 150). */
export function EstadoDoCadastro({ ativa }: { ativa: boolean }) {
  return ativa ? (
    <Badge className="bg-success-soft text-success-soft-foreground">Ativa</Badge>
  ) : (
    <Badge variant="outline">Inativa</Badge>
  )
}

/** Quem alterou por último e quando (RNF06). */
export function TextoDaUltimaAlteracao({ alteracao }: { alteracao: UltimaAlteracao | null }) {
  if (!alteracao) return null
  const data = new Date(alteracao.em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return (
    <span className="block text-sm text-muted-foreground">
      Última alteração: {alteracao.por}, em {data}
    </span>
  )
}

/** Confirmação depois de salvar: sempre no DOM, para o leitor de tela anunciar a mudança. */
export function AvisoDoCadastro({ aviso }: { aviso: string | null }) {
  return (
    <p
      role="status"
      className={aviso ? 'rounded-lg bg-success-soft px-4 py-2 font-medium text-success-soft-foreground' : 'sr-only'}
    >
      {aviso}
    </p>
  )
}

/** Botões "Alterar" e "Inativar" de um registro, com o nome dele no rótulo acessível. */
export function AcoesDoRegistro({
  nome,
  ativa,
  onAlterar,
  onInativar,
}: {
  nome: string
  ativa: boolean
  onAlterar: () => void
  onInativar: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" aria-label={`Alterar ${nome}`} onClick={onAlterar}>
        <PencilIcon aria-hidden="true" />
        Alterar
      </Button>
      {ativa && (
        <Button variant="outline" size="sm" aria-label={`Inativar ${nome}`} onClick={onInativar}>
          <PowerOffIcon aria-hidden="true" />
          Inativar
        </Button>
      )}
    </div>
  )
}

/**
 * Pede confirmação antes de inativar (RN13: nada é excluído). Se o serviço recusar, a mensagem
 * aparece no próprio diálogo, que continua aberto.
 */
export function ConfirmarInativacao({
  nome,
  explicacao,
  onCancelar,
  onConfirmar,
}: {
  nome: string
  explicacao: string
  onCancelar: () => void
  /** Chama o serviço; devolve o resultado para o diálogo mostrar o erro, se houver. */
  onConfirmar: () => Resultado<unknown>
}) {
  const [erro, setErro] = useState<Erro | null>(null)
  return (
    <AlertDialog open onOpenChange={(aberto) => !aberto && onCancelar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Inativar {nome}?</AlertDialogTitle>
          <AlertDialogDescription>{explicacao}</AlertDialogDescription>
        </AlertDialogHeader>
        {erro && <MensagemDeErro mensagem={erro.mensagem} />}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button
            onClick={() => {
              const resultado = onConfirmar()
              if (!resultado.ok) setErro(resultado.erro)
            }}
          >
            Inativar
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function MensagemDeErro({ mensagem }: { mensagem: string }) {
  return (
    <Alert variant="destructive">
      <CircleAlertIcon aria-hidden="true" />
      <AlertDescription>{mensagem}</AlertDescription>
    </Alert>
  )
}

/** Asterisco visual; o campo leva `required`, que o leitor de tela anuncia como "obrigatório". */
export function Obrigatorio() {
  return (
    <span aria-hidden="true" className="text-destructive">
      *
    </span>
  )
}

/** Mensagem de um campo do formulário, ligada a ele por `aria-describedby`. */
export function ErroDoCampo({ id, mensagem }: { id: string; mensagem?: string }) {
  if (!mensagem) return null
  return (
    <p id={id} className="text-sm text-destructive">
      {mensagem}
    </p>
  )
}

/** Atributos de acessibilidade de um campo com erro (lido como "inválido", com a mensagem). */
export function atributosDoCampo(idDoErro: string, mensagem?: string) {
  return mensagem ? { 'aria-invalid': true as const, 'aria-describedby': idDoErro } : {}
}

/**
 * Depois de um erro de validação, leva o foco ao primeiro campo com problema, na ordem do formulário.
 * `idDoCampo` diz qual elemento recebe o foco para cada campo do serviço.
 */
export function useFocoNoPrimeiroErro(erro: Erro | null, idDoCampo: Record<string, string>) {
  const ordem = useRef(idDoCampo)
  useEffect(() => {
    if (!erro?.campos) return
    const primeiro = Object.keys(ordem.current).find((campo) => erro.campos?.[campo])
    if (primeiro) document.getElementById(ordem.current[primeiro])?.focus()
  }, [erro])
}
