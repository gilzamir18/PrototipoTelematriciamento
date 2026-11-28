import { CircleAlertIcon } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@/components/ui/native-select'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import type { Erro } from '@/servico'
import type { CamposDaConta, ContaGerenciada, OpcoesDoFormulario } from '@/servico/contas/area'

interface Props {
  opcoes: OpcoesDoFormulario
  /** Conta a alterar; sem ela, o diálogo cadastra uma Conta nova. */
  conta?: ContaGerenciada
  /** Botão que abre o diálogo (o foco volta para ele ao fechar). */
  gatilho: ReactNode
  aoSalvar(conta: ContaGerenciada, acao: 'cadastrada' | 'alterada'): void
}

function camposIniciais(opcoes: OpcoesDoFormulario, conta?: ContaGerenciada): CamposDaConta {
  if (conta) {
    return {
      perfil: conta.perfil,
      nome: conta.nome,
      email: conta.email,
      categoriaProfissional: conta.categoriaProfissional,
      ubsId: conta.ubsId ?? '',
      esfId: conta.esfId ?? '',
      capsId: conta.capsId ?? '',
      equipeId: conta.equipeId ?? '',
    }
  }
  const perfil = opcoes.perfis.length === 1 ? opcoes.perfis[0].perfil : ''
  return { perfil, nome: '', email: '', categoriaProfissional: '', ubsId: '', esfId: '', capsId: '', equipeId: '' }
}

/** Cadastro e alteração de Conta (US 16, 17, 21, 22). Quem valida é o serviço. */
export function DialogoDaConta({ opcoes, conta, gatilho, aoSalvar }: Props) {
  const servico = useServico()
  const { sessao } = useSessaoAutenticada()
  const [aberto, setAberto] = useState(false)
  const [campos, setCampos] = useState<CamposDaConta>(() => camposIniciais(opcoes, conta))
  const [erro, setErro] = useState<Erro | null>(null)
  const prefixo = useId()

  function abrirOuFechar(abrir: boolean) {
    setAberto(abrir)
    if (abrir) {
      setCampos(camposIniciais(opcoes, conta))
      setErro(null)
    }
  }

  function mudar(campo: keyof CamposDaConta, valor: string) {
    setCampos((atual) => ({ ...atual, [campo]: valor, ...(campo === 'ubsId' ? { esfId: '' } : {}) }))
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const resultado = conta ? servico.contas.alterar(sessao, conta.id, campos) : servico.contas.cadastrar(sessao, campos)
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    setAberto(false)
    aoSalvar(resultado.dados, conta ? 'alterada' : 'cadastrada')
  }

  const id = (campo: string) => `${prefixo}-${campo}`
  const erroDo = (campo: string) => erro?.campos?.[campo]
  const atributosDeErro = (campo: string) =>
    erroDo(campo) ? { 'aria-invalid': true, 'aria-describedby': id(`erro-${campo}`) } : {}
  const mensagemDeErro = (campo: string) =>
    erroDo(campo) && (
      <p id={id(`erro-${campo}`)} className="text-sm text-destructive">
        {erroDo(campo)}
      </p>
    )

  const perfil = campos.perfil
  const ubsEscolhida = opcoes.ubs.find((ubs) => ubs.id === campos.ubsId)
  const regioesDe = <T extends { regiao: string }>(lista: T[]) => [...new Set(lista.map((item) => item.regiao))]
  const rotuloDoPerfil = opcoes.perfis.find((p) => p.perfil === perfil)?.rotulo ?? conta?.perfilRotulo

  return (
    <Dialog open={aberto} onOpenChange={abrirOuFechar}>
      <DialogTrigger asChild>{gatilho}</DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {conta ? `Alterar a Conta de ${conta.nome}` : 'Nova Conta'}
          </DialogTitle>
          <DialogDescription>
            {conta
              ? 'O Perfil da Conta não muda. O e-mail precisa continuar único.'
              : 'A Conta nasce ativa, com a senha de demonstração. Use um e-mail fictício, como nome@exemplo.org.'}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={enviar} className="space-y-4">
          {erro && (
            <Alert variant="destructive">
              <CircleAlertIcon aria-hidden="true" />
              <AlertDescription>{erro.mensagem}</AlertDescription>
            </Alert>
          )}

          {conta || opcoes.perfis.length === 1 ? (
            <p className="text-sm">
              <span className="font-semibold">Perfil: </span>
              {rotuloDoPerfil}
            </p>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor={id('perfil')}>Perfil</Label>
              <NativeSelect
                id={id('perfil')}
                className="w-full"
                value={perfil}
                onChange={(e) => mudar('perfil', e.target.value)}
                {...atributosDeErro('perfil')}
              >
                <NativeSelectOption value="">Escolha o Perfil</NativeSelectOption>
                {opcoes.perfis.map((p) => (
                  <NativeSelectOption key={p.perfil} value={p.perfil}>
                    {p.rotulo}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {mensagemDeErro('perfil')}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor={id('nome')}>Nome</Label>
            <Input
              id={id('nome')}
              autoComplete="off"
              value={campos.nome}
              onChange={(e) => mudar('nome', e.target.value)}
              {...atributosDeErro('nome')}
            />
            {mensagemDeErro('nome')}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={id('email')}>E-mail</Label>
            <Input
              id={id('email')}
              type="email"
              autoComplete="off"
              value={campos.email}
              onChange={(e) => mudar('email', e.target.value)}
              {...atributosDeErro('email')}
            />
            {mensagemDeErro('email')}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={id('categoriaProfissional')}>Categoria profissional</Label>
            <NativeSelect
              id={id('categoriaProfissional')}
              className="w-full"
              value={campos.categoriaProfissional}
              onChange={(e) => mudar('categoriaProfissional', e.target.value)}
              {...atributosDeErro('categoriaProfissional')}
            >
              <NativeSelectOption value="">Escolha a categoria</NativeSelectOption>
              {opcoes.categorias.map((categoria) => (
                <NativeSelectOption key={categoria} value={categoria}>
                  {categoria}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {mensagemDeErro('categoriaProfissional')}
          </div>

          {perfil === 'PROFISSIONAL_UBS' && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={id('ubsId')}>UBS</Label>
                <NativeSelect
                  id={id('ubsId')}
                  className="w-full"
                  value={campos.ubsId}
                  onChange={(e) => mudar('ubsId', e.target.value)}
                  {...atributosDeErro('ubsId')}
                >
                  <NativeSelectOption value="">Escolha a UBS</NativeSelectOption>
                  {regioesDe(opcoes.ubs).map((regiao) => (
                    <NativeSelectOptGroup key={regiao} label={regiao}>
                      {opcoes.ubs
                        .filter((ubs) => ubs.regiao === regiao)
                        .map((ubs) => (
                          <NativeSelectOption key={ubs.id} value={ubs.id}>
                            {ubs.nome}
                          </NativeSelectOption>
                        ))}
                    </NativeSelectOptGroup>
                  ))}
                </NativeSelect>
                {mensagemDeErro('ubsId')}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={id('esfId')}>Equipe de Saúde da Família (eSF)</Label>
                <NativeSelect
                  id={id('esfId')}
                  className="w-full"
                  value={campos.esfId}
                  onChange={(e) => mudar('esfId', e.target.value)}
                  {...atributosDeErro('esfId')}
                >
                  <NativeSelectOption value="">
                    {ubsEscolhida ? 'Escolha a eSF' : 'Escolha a UBS primeiro'}
                  </NativeSelectOption>
                  {ubsEscolhida?.esf.map((esf) => (
                    <NativeSelectOption key={esf.id} value={esf.id}>
                      {esf.nome}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {mensagemDeErro('esfId')}
              </div>
            </>
          )}

          {perfil === 'PROFISSIONAL_REFERENCIA' && (
            <div className="space-y-1.5">
              <Label htmlFor={id('capsId')}>CAPS</Label>
              <NativeSelect
                id={id('capsId')}
                className="w-full"
                value={campos.capsId}
                onChange={(e) => mudar('capsId', e.target.value)}
                {...atributosDeErro('capsId')}
              >
                <NativeSelectOption value="">Escolha o CAPS</NativeSelectOption>
                {regioesDe(opcoes.caps).map((regiao) => (
                  <NativeSelectOptGroup key={regiao} label={regiao}>
                    {opcoes.caps
                      .filter((caps) => caps.regiao === regiao)
                      .map((caps) => (
                        <NativeSelectOption key={caps.id} value={caps.id}>
                          {caps.nome}
                        </NativeSelectOption>
                      ))}
                  </NativeSelectOptGroup>
                ))}
              </NativeSelect>
              {mensagemDeErro('capsId')}
            </div>
          )}

          {erroDo('equipeId') && mensagemDeErro('equipeId')}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit">{conta ? 'Salvar alterações' : 'Cadastrar Conta'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
