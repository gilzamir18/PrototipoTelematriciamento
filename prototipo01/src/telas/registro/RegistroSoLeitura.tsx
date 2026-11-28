import { CheckCircle2Icon, LinkIcon, PaperclipIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { MaterialSugerido, SecoesDoRegistro, SituacaoDaSecao } from '@/servico/registro/area'
import { formatarData } from '@/telas/solicitacao/formato'
import {
  CONSTRUIR_PTS,
  FORMAS,
  NOVO_MATRICIAMENTO,
  RESPONSAVEIS,
  rotuloDe,
  SIM_OU_NAO,
  tamanhoDoArquivo,
  TIPOS_DE_ACAO,
} from './rotulos'

const texto = (valor: string) => (valor.trim() ? valor : '—')

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-semibold">{rotulo}</dt>
      <dd className="break-words whitespace-pre-line">{children}</dd>
    </div>
  )
}

function Secao({ situacao, children }: { situacao: SituacaoDaSecao; children: ReactNode }) {
  const id = `leitura-${situacao.secao}`
  return (
    <section aria-labelledby={id} className="space-y-3 rounded-xl border p-4">
      <h3 id={id} className="flex items-center gap-2 text-lg font-bold">
        {situacao.concluida && <CheckCircle2Icon aria-hidden="true" className="size-5 shrink-0 text-success-soft-foreground" />}
        {situacao.titulo}
        {!situacao.obrigatoria && <span className="text-sm font-normal text-muted-foreground">(não obrigatório)</span>}
      </h3>
      <dl className="grid gap-3 sm:grid-cols-2">{children}</dl>
    </section>
  )
}

function Material({ material }: { material: MaterialSugerido }) {
  if (material.tipo === 'LINK') {
    return (
      <li className="flex min-w-0 items-center gap-2">
        <LinkIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <a href={material.url} target="_blank" rel="noreferrer" className="break-all text-primary underline underline-offset-4">
          {material.url}
          <span className="sr-only"> (abre em outra aba)</span>
        </a>
      </li>
    )
  }
  return (
    <li className="flex min-w-0 items-center gap-2">
      <PaperclipIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
      <span className="break-all">
        {material.nome} ({tamanhoDoArquivo(material.tamanho)})
      </span>
    </li>
  )
}

/** O Registro do encontro inteiro, só para leitura (US 127, 129): depois de encerrado o Caso, ou para quem não edita. */
export function RegistroSoLeitura({ secoes, situacao }: { secoes: SecoesDoRegistro; situacao: SituacaoDaSecao[] }) {
  const { discussao, apoio, encaminhamentos, participacao, proximosPassos, encerramento } = secoes
  const de = (secao: SituacaoDaSecao['secao']) => situacao.find((item) => item.secao === secao)!
  const quemValidou = [
    encaminhamentos.validacao.usuario && 'Usuário',
    encaminhamentos.validacao.familia && 'Familiar/responsável',
    encaminhamentos.validacao.outro !== null && `Outro: ${encaminhamentos.validacao.outro}`,
  ].filter(Boolean)

  return (
    <div className="space-y-4">
      <Secao situacao={de('discussao')}>
        <Campo rotulo="Síntese da situação discutida no encontro">{texto(discussao.sintese)}</Campo>
        <Campo rotulo="Principais consensos e definições da equipe">{texto(discussao.consensos)}</Campo>
      </Secao>

      <Secao situacao={de('apoio')}>
        <Campo rotulo="Ações discutidas / pactuadas">{texto(apoio.acoes)}</Campo>
        <Campo rotulo="Tipo de ação">
          {apoio.tiposDeAcao.length === 0
            ? '—'
            : apoio.tiposDeAcao
                .map((tipo) => (tipo === 'OUTRO' ? `Outro: ${apoio.outroTipo}` : rotuloDe(TIPOS_DE_ACAO, tipo)))
                .join('; ')}
        </Campo>
        <Campo rotulo="Materiais / recursos sugeridos">
          {apoio.materiais.length === 0 ? (
            '—'
          ) : (
            <ul className="space-y-1">
              {apoio.materiais.map((material, posicao) => (
                <Material key={posicao} material={material} />
              ))}
            </ul>
          )}
        </Campo>
      </Secao>

      <Secao situacao={de('encaminhamentos')}>
        <div className="sm:col-span-2">
          <dt className="text-sm font-semibold">Encaminhamentos pactuados</dt>
          <dd>
            {encaminhamentos.itens.length === 0 ? (
              '—'
            ) : (
              <ol className="mt-1 space-y-2">
                {encaminhamentos.itens.map((item, posicao) => (
                  <li key={posicao} className="rounded-lg bg-muted p-3">
                    <p className="font-semibold">{rotuloDe(RESPONSAVEIS, item.responsavel)}</p>
                    <p className="break-words">{texto(item.acao)}</p>
                    <p className="text-sm">Prazo: {formatarData(item.prazo)}</p>
                  </li>
                ))}
              </ol>
            )}
          </dd>
        </div>
        <Campo rotulo="Compartilhado/validado com o usuário">{rotuloDe(SIM_OU_NAO, encaminhamentos.compartilhadoComUsuario)}</Campo>
        {encaminhamentos.compartilhadoComUsuario === 'SIM' && (
          <Campo rotulo="Quem participou da validação">{quemValidou.length > 0 ? quemValidou.join('; ') : '—'}</Campo>
        )}
      </Secao>

      <Secao situacao={de('participacao')}>
        <Campo rotulo="O usuário participou do telematriciamento?">{rotuloDe(SIM_OU_NAO, participacao.participou)}</Campo>
        <Campo rotulo="Forma de participação">
          {participacao.formas.length === 0 ? '—' : participacao.formas.map((forma) => rotuloDe(FORMAS, forma)).join('; ')}
        </Campo>
        <Campo rotulo="Principais contribuições do usuário">{texto(participacao.contribuicoes)}</Campo>
        <Campo rotulo="Houve pactuação de condutas com o usuário?">{rotuloDe(SIM_OU_NAO, participacao.pactuacao)}</Campo>
        <Campo rotulo="Observações">{texto(participacao.observacoes)}</Campo>
      </Secao>

      <Secao situacao={de('proximosPassos')}>
        <Campo rotulo="Próximos passos">{texto(proximosPassos.texto)}</Campo>
      </Secao>

      <Secao situacao={de('encerramento')}>
        <Campo rotulo="Construir um PTS para este caso?">{rotuloDe(CONSTRUIR_PTS, encerramento.construirPts)}</Campo>
        <Campo rotulo="Agendar novo matriciamento?">{rotuloDe(NOVO_MATRICIAMENTO, encerramento.novoMatriciamento)}</Campo>
      </Secao>
    </div>
  )
}
