import { MapPinIcon, NetworkIcon, ShareIcon, ShieldCheckIcon, UsersRoundIcon } from 'lucide-react'
import type { FamiliaETerritorio } from '@/servico/caso/area'
import { AnexosDaSolicitacao } from '@/telas/anexo/AnexosDaSolicitacao'
import { CartaoDeTexto } from './campos'
import { MolduraDaEtapa } from './MolduraDaEtapa'
import type { PropsDaEtapa } from './tipos'
import { useEtapa } from './use-etapa'

/** Etapa 4 "Família e território" (pág. 14; US 45), com o genograma e o ecomapa como Anexos (US 55). */
export function EtapaFamiliaETerritorio({
  casoId,
  inicial,
  numero,
  total,
  titulo,
  limites,
  aoSalvar,
  irPara,
}: PropsDaEtapa<'familiaETerritorio'>) {
  const etapa = useEtapa({ casoId, etapa: 'familiaETerritorio', inicial, aoSalvar, irPara })
  const { valores, mudar, erros } = etapa
  const texto = (campo: keyof FamiliaETerritorio, obrigatorio = true) => ({
    id: campo,
    valor: valores[campo],
    limite: limites.texto,
    erro: erros[campo],
    obrigatorio,
    aoMudar: (valor: string) => mudar(campo, valor),
  })

  return (
    <MolduraDaEtapa
      {...etapa}
      numero={numero}
      total={total}
      titulo={titulo}
      icone={UsersRoundIcon}
      orientacao="Descreva a configuração familiar, a rede de apoio e as condições do território que interferem no cuidado."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoDeTexto
          {...texto('configuracaoFamiliar')}
          icone={UsersRoundIcon}
          rotulo="Configuração familiar"
          ajuda="Composição (quem mora junto, vínculos, relações, conflitos, papéis de cuidado etc.)."
        />
        <AnexosDaSolicitacao
          casoId={casoId}
          categoria="GENOGRAMA"
          somenteDaCategoria
          icone={NetworkIcon}
          titulo="Genograma"
          descricao="Registre a estrutura e os vínculos familiares."
          rotuloDoBotao="Anexar genograma"
          aoAnexar={aoSalvar}
        />
        <AnexosDaSolicitacao
          casoId={casoId}
          categoria="ECOMAPA"
          somenteDaCategoria
          icone={ShareIcon}
          titulo="Ecomapa"
          descricao="Representa a rede de apoio e as conexões da pessoa/família (serviços, comunidade, trabalho, escola etc.)."
          rotuloDoBotao="Anexar ecomapa"
          aoAnexar={aoSalvar}
        />
        <CartaoDeTexto
          {...texto('redeDeApoio')}
          icone={UsersRoundIcon}
          rotulo="Rede de apoio"
          ajuda="Pessoas, serviços, equipamentos e recursos do território que contribuem (ou poderiam contribuir) para o cuidado."
        />
        <CartaoDeTexto
          {...texto('condicoesDoTerritorio')}
          icone={MapPinIcon}
          rotulo="Condições do território e ambiente de vida"
          ajuda="Moradia, saneamento, segurança, trabalho, escola, lazer, acessibilidade, condições de vulnerabilidade etc."
        />
        <CartaoDeTexto
          {...texto('fatoresDeProtecaoERisco', false)}
          icone={ShieldCheckIcon}
          rotulo="Fatores de proteção e de risco no território (opcional)"
          ajuda="Recursos, potencialidades e situações que podem favorecer ou dificultar o cuidado (ex.: apoio comunitário, violência, uso de substâncias etc.)."
        />
      </div>
    </MolduraDaEtapa>
  )
}
