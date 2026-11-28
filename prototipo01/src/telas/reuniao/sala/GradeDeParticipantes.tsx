import {
  HandIcon,
  MicIcon,
  MicOffIcon,
  MonitorUpIcon,
  UsersRoundIcon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { ParticipanteNaSala } from '@/servico/reuniao/area'

/**
 * Grade dos participantes presentes na sala do telematriciamento e barra de controles simulados
 * (pág. 24; US 109): exibe a Equipe e os participantes com Conta do Caso em discussão, com avatar
 * de iniciais, nome e Unidade, além dos botões de áudio, vídeo, tela, mão levantada e participantes
 * claramente marcados como simulados no protótipo.
 */
export function GradeDeParticipantes({
  participantes,
  contaAtualId,
  outrosParticipantes,
}: {
  participantes: ParticipanteNaSala[]
  contaAtualId: string
  outrosParticipantes?: { usuario: boolean; familia: boolean; outros: string | null }
}) {
  const [microfoneAtivo, setMicrofoneAtivo] = useState(true)
  const [cameraAtiva, setCameraAtiva] = useState(true)
  const [telaCompartilhada, setTelaCompartilhada] = useState(false)
  const [maoLevantada, setMaoLevantada] = useState(false)
  const [mostrarLista, setMostrarLista] = useState(false)
  const [anuncio, setAnuncio] = useState('')

  const outros: string[] = outrosParticipantes
    ? [
        outrosParticipantes.usuario && 'Usuário(a) do SUS',
        outrosParticipantes.familia && 'Família ou responsável',
        outrosParticipantes.outros && `Outros: ${outrosParticipantes.outros}`,
      ].filter((texto): texto is string => Boolean(texto))
    : []

  function alternar(atual: boolean, atualizar: (valor: boolean) => void, aoLigar: string, aoDesligar: string) {
    const proximo = !atual
    atualizar(proximo)
    setAnuncio(`${proximo ? aoLigar : aoDesligar} (simulado no protótipo).`)
  }

  return (
    <section
      aria-labelledby="titulo-grade-participantes"
      className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl bg-sidebar p-4 text-sidebar-foreground"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-grade-participantes" className="text-base font-bold">
            Participantes na sala ({participantes.length})
          </h2>
          <span className="rounded-full bg-sidebar-border px-2.5 py-0.5 text-xs font-medium text-sidebar-foreground">
            Vídeo simulado
          </span>
        </div>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Grade de participantes presentes">
          {participantes.map((participante) => {
            const ehVoce = participante.contaId === contaAtualId
            const microfoneLigado = ehVoce ? microfoneAtivo : true
            const cameraLigada = ehVoce ? cameraAtiva : true
            return (
              <li
                key={participante.contaId}
                className="flex min-w-0 flex-col items-center justify-between gap-2 rounded-xl border border-sidebar-border bg-sidebar-border p-3 text-center"
              >
                <div className="flex w-full items-center justify-between gap-1 text-xs">
                  <span className="rounded bg-sidebar px-2 py-0.5 font-medium text-sidebar-foreground">
                    {participante.papel === 'EQUIPE' ? 'Equipe' : 'UBS'}
                    {ehVoce ? ' · Você' : ''}
                  </span>
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {ehVoce && maoLevantada && <HandIcon className="size-4" />}
                    {microfoneLigado ? <MicIcon className="size-4" /> : <MicOffIcon className="size-4" />}
                    {cameraLigada ? <VideoIcon className="size-4" /> : <VideoOffIcon className="size-4" />}
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="flex size-14 items-center justify-center rounded-full bg-sidebar-primary text-lg font-bold text-sidebar-primary-foreground"
                >
                  {participante.iniciais}
                </div>

                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold break-words">{participante.nome}</p>
                  <p className="text-xs break-words text-sidebar-foreground">({participante.unidade})</p>
                  <p className="text-xs break-words text-sidebar-foreground">{participante.categoriaProfissional}</p>
                  {ehVoce && (
                    <p className="text-xs font-medium">
                      {maoLevantada ? 'Mão levantada · ' : ''}
                      {microfoneLigado ? 'Áudio ligado' : 'Áudio silenciado'} · {cameraLigada ? 'Vídeo ligado' : 'Vídeo desligado'}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        {telaCompartilhada && (
          <p className="rounded-lg border border-sidebar-border bg-sidebar-border px-3 py-2 text-sm font-medium">
            Compartilhamento de tela ativo (simulado no protótipo).
          </p>
        )}

        {mostrarLista && (
          <div className="space-y-2 rounded-xl border border-sidebar-border bg-sidebar-border p-3 text-sm">
            <h3 className="font-semibold">Lista de presentes ({participantes.length})</h3>
            <ul className="space-y-1">
              {participantes.map((participante) => (
                <li key={participante.contaId}>
                  <span className="font-medium">{participante.nome}</span> — {participante.unidade} ({participante.categoriaProfissional})
                </li>
              ))}
            </ul>
            {outros.length > 0 && (
              <div className="border-t border-sidebar pt-2">
                <p className="font-semibold">Participação sem Conta prevista no Caso</p>
                <p>{outros.join(' · ')}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-sidebar-border pt-3">
        <p className="text-xs text-sidebar-foreground">
          Controles simulados no protótipo (áudio, vídeo e tela não transmitem mídia real).
        </p>
        <div role="toolbar" aria-label="Controles simulados da chamada" className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={microfoneAtivo}
            onClick={() => alternar(microfoneAtivo, setMicrofoneAtivo, 'Áudio ligado', 'Áudio silenciado')}
          >
            {microfoneAtivo ? <MicIcon aria-hidden="true" /> : <MicOffIcon aria-hidden="true" />}
            <span>{microfoneAtivo ? 'Áudio' : 'Mudo'}</span>
            <span className="sr-only"> (controle simulado)</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={cameraAtiva}
            onClick={() => alternar(cameraAtiva, setCameraAtiva, 'Vídeo ligado', 'Vídeo desligado')}
          >
            {cameraAtiva ? <VideoIcon aria-hidden="true" /> : <VideoOffIcon aria-hidden="true" />}
            <span>Vídeo</span>
            <span className="sr-only"> (controle simulado)</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={telaCompartilhada}
            onClick={() =>
              alternar(telaCompartilhada, setTelaCompartilhada, 'Compartilhamento de tela iniciado', 'Compartilhamento de tela encerrado')
            }
          >
            <MonitorUpIcon aria-hidden="true" />
            <span>Tela</span>
            <span className="sr-only"> (compartilhar tela, controle simulado)</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={maoLevantada}
            onClick={() => alternar(maoLevantada, setMaoLevantada, 'Mão levantada', 'Mão abaixada')}
          >
            <HandIcon aria-hidden="true" />
            <span>Mão</span>
            <span className="sr-only"> (levantar mão, controle simulado)</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={mostrarLista}
            onClick={() => alternar(mostrarLista, setMostrarLista, 'Lista de participantes aberta', 'Lista de participantes fechada')}
          >
            <UsersRoundIcon aria-hidden="true" />
            <span>Participantes ({participantes.length})</span>
            <span className="sr-only"> (controle simulado)</span>
          </Button>
        </div>
        <p role="status" className="sr-only">
          {anuncio}
        </p>
      </div>
    </section>
  )
}
