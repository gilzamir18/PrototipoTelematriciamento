import { CircleAlertIcon, InfoIcon, PlusIcon, UploadIcon, type LucideIcon } from 'lucide-react'
import { useId, useRef, useState, type ChangeEvent } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import { FORMATOS_ACEITOS, TAMANHO_MAXIMO_DO_ANEXO, type CategoriaDoAnexo } from '@/servico/anexo/area'
import { cn } from '@/lib/utils'
import { ListaDeAnexos } from './ListaDeAnexos'
import { formatarTamanho } from './formato'

/** `accept` do seletor de arquivos, a partir dos formatos do serviço (o serviço valida de novo). */
const ACEITOS = Object.values(FORMATOS_ACEITOS)
  .flatMap(({ extensoes, tipos }) => [...extensoes.map((extensao) => `.${extensao}`), ...tipos])
  .join(',')

const FORMATOS = `Formatos: ${Object.keys(FORMATOS_ACEITOS).join(', ')} (até ${formatarTamanho(TAMANHO_MAXIMO_DO_ANEXO)}).`

/**
 * Cartão de Anexos da Solicitação (US 55–58): o botão que escolhe o arquivo, os formatos aceitos, a
 * mensagem de formato ou tamanho inválidos (RNF07) e a lista "Arquivos anexados". Na etapa 4 há um
 * cartão para o genograma e outro para o ecomapa (pág. 14); na etapa 6, o de todos os Anexos (pág. 16).
 * As regras ficam no serviço: a tela só repassa nome, tipo e tamanho do arquivo escolhido.
 */
export function AnexosDaSolicitacao({
  casoId,
  categoria,
  titulo,
  descricao,
  rotuloDoBotao,
  icone: Icone,
  somenteDaCategoria = false,
  className,
  aoAnexar,
}: {
  casoId: string
  /** Categoria de quem é anexado por este cartão. */
  categoria: CategoriaDoAnexo
  titulo: string
  descricao: string
  rotuloDoBotao: string
  icone: LucideIcon
  /** Etapa 4: lista só os Anexos desta categoria. Etapa 6: lista todos. */
  somenteDaCategoria?: boolean
  className?: string
  /** Depois de anexar: a tela atualiza o carimbo de alteração. */
  aoAnexar?: () => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const seletor = useRef<HTMLInputElement>(null)
  const [, setVersao] = useState(0)
  const [recusa, setRecusa] = useState<Erro | null>(null)
  const [anexado, setAnexado] = useState<string | null>(null)
  const id = useId()

  const lista = servico.anexo.anexosDoCaso(sessao, casoId)
  if (!lista.ok) return <ErroDoServico erro={lista.erro} />
  const anexos = somenteDaCategoria ? lista.dados.filter((anexo) => anexo.categoria === categoria) : lista.dados

  function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = '' // permite escolher o mesmo arquivo de novo
    if (!arquivo) return
    const resultado = servico.anexo.anexarNaSolicitacao(sessao, {
      casoId,
      categoria,
      arquivo: { nome: arquivo.name, tipo: arquivo.type, tamanho: arquivo.size },
    })
    if (!resultado.ok) {
      setAnexado(null)
      return setRecusa(resultado.erro)
    }
    setRecusa(null)
    setAnexado(resultado.dados.nome)
    setVersao((versao) => versao + 1)
    aoAnexar?.()
  }

  // Sessão terminada: volta ao login, como nas outras telas. As demais recusas aparecem no cartão.
  const recusaDoArquivo = recusa !== null && recusa.codigo !== CODIGOS.SESSAO_INVALIDA

  return (
    <section aria-labelledby={`${id}-titulo`} className={cn('flex min-w-0 gap-3 rounded-xl border p-4', className)}>
      <Icone aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <h3 id={`${id}-titulo`} className="text-base font-semibold">
            {titulo} <span className="font-normal">(opcional)</span>
          </h3>
          <p className="text-sm text-muted-foreground">{descricao}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <input
            ref={seletor}
            id={`${id}-arquivo`}
            type="file"
            accept={ACEITOS}
            hidden
            onChange={escolher}
          />
          <Button
            type="button"
            variant="outline"
            aria-describedby={`${id}-formatos${recusaDoArquivo ? ` ${id}-recusa` : ''}`}
            onClick={() => seletor.current?.click()}
          >
            {categoria === 'OUTRO' ? <UploadIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
            {rotuloDoBotao}
          </Button>
          <p id={`${id}-formatos`} className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {FORMATOS}
          </p>
        </div>

        {recusa &&
          (recusaDoArquivo ? (
            <Alert id={`${id}-recusa`} variant="destructive">
              <CircleAlertIcon aria-hidden="true" />
              <AlertDescription>{recusa.mensagem}</AlertDescription>
            </Alert>
          ) : (
            <ErroDoServico erro={recusa} />
          ))}
        <p role="status" className={anexado ? 'text-sm font-medium text-success-soft-foreground' : 'sr-only'}>
          {anexado && `Arquivo "${anexado}" anexado.`}
        </p>

        <ListaDeAnexos anexos={anexos} mostrarCategoria={!somenteDaCategoria} />
      </div>
    </section>
  )
}
