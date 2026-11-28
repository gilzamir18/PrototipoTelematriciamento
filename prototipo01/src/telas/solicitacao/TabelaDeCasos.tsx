import { Link } from 'react-router'
import type { CasoDaUbs } from '@/servico/caso/area'
import { EtiquetaDoEstado } from '@/telas/caso/EtiquetaDoEstado'
import { formatarData } from './formato'

/**
 * Casos da UBS em tabela: "Minhas Solicitações" da tela inicial (pág. 10) e "Acompanhar Casos".
 * Com `detalhada`, mostra também protocolo, Usuário(a) e Equipe solicitante. Só exibição: o estado,
 * o tema e a próxima ação vêm do serviço.
 */
export function TabelaDeCasos({
  casos,
  rotulo,
  detalhada = false,
}: {
  casos: CasoDaUbs[]
  /** Nome da região rolável, para o leitor de tela e para o foco pelo teclado. */
  rotulo: string
  detalhada?: boolean
}) {
  return (
    // Rola na horizontal só a tabela, nunca a página (360 px); com foco, rola pelo teclado.
    <div role="region" aria-label={rotulo} tabIndex={0} className="relative overflow-x-auto rounded-xl border bg-card">
      <table className={`w-full text-left text-sm ${detalhada ? 'min-w-[48rem]' : 'min-w-[34rem]'}`}>
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Data
            </th>
            {detalhada && (
              <th scope="col" className="px-3 py-2 font-semibold">
                Protocolo
              </th>
            )}
            <th scope="col" className="px-3 py-2 font-semibold">
              Tema
            </th>
            {detalhada && (
              <th scope="col" className="px-3 py-2 font-semibold">
                Usuário(a)
              </th>
            )}
            <th scope="col" className="px-3 py-2 font-semibold">
              Estado
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Próxima ação
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              <span className="sr-only">Abrir</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {casos.map((caso) => {
            const rascunho = caso.estado === 'RASCUNHO'
            const nome = caso.protocolo ?? caso.usuarioSus ?? 'sem Usuário(a)'
            return (
              <tr key={caso.casoId} className="align-top">
                <td className="px-3 py-2 whitespace-nowrap">{formatarData(caso.dataDaSolicitacao)}</td>
                {detalhada && <td className="px-3 py-2 whitespace-nowrap">{caso.protocolo ?? '—'}</td>}
                <td className="max-w-72 px-3 py-2">
                  <span className="line-clamp-2">{caso.tema ?? 'Sem tema ainda'}</span>
                </td>
                {detalhada && <td className="px-3 py-2 whitespace-nowrap">{caso.usuarioSus ?? '—'}</td>}
                <td className="px-3 py-2">
                  <EtiquetaDoEstado
                    estado={caso.estado}
                    motivoDaConclusao={caso.motivoDaConclusao}
                    rotulo={caso.rotuloDoEstado}
                  />
                </td>
                <td className="px-3 py-2">{caso.proximaAcao ?? '—'}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <Link
                    to={rascunho ? `/solicitacoes/${caso.casoId}` : `/solicitacoes/${caso.casoId}/caso`}
                    className="font-medium text-primary underline underline-offset-4 hover:no-underline"
                  >
                    {rascunho ? 'Continuar' : 'Abrir'}
                    <span className="sr-only">
                      {rascunho ? ` o rascunho ${nome}` : ` o Caso ${nome}`}
                    </span>
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
