import { Building2Icon, HouseIcon, MapPinIcon } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'

/**
 * Tela inicial do Administrador do sistema e do Coordenador da RAPS: as Regiões com as suas UBS
 * (e eSF) e CAPS (e Equipe), só para leitura. Os cadastros e consultas chegam nos tickets deles.
 */
export function TelaPanorama({ titulo, descricao }: { titulo: string; descricao: string }) {
  const { sessao } = useSessaoAutenticada()
  const resultado = useServico().organizacao.panorama(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />

  return (
    <div className="space-y-6">
      <section aria-labelledby="titulo-inicio" className="space-y-2 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
        <h1 id="titulo-inicio" className="text-2xl font-bold text-primary sm:text-3xl">
          {titulo}
        </h1>
        <p className="text-muted-foreground">{descricao}</p>
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        {resultado.dados.regioes.map((regiao) => (
          <Card key={regiao.id} aria-labelledby={`regiao-${regiao.id}`}>
            <CardHeader>
              <h2 id={`regiao-${regiao.id}`} className="flex items-center gap-2 text-xl font-bold">
                <MapPinIcon aria-hidden="true" className="size-5 text-primary" />
                {regiao.nome}
              </h2>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 flex items-center gap-2 font-semibold">
                  <HouseIcon aria-hidden="true" className="size-4" />
                  UBS
                </h3>
                <ul className="space-y-2">
                  {regiao.ubs.map((ubs) => (
                    <li key={ubs.id}>
                      <span className="font-medium">{ubs.nome}</span>
                      <span className="block text-sm text-muted-foreground">{ubs.esf.join(', ')}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-2 font-semibold">
                  <Building2Icon aria-hidden="true" className="size-4" />
                  CAPS
                </h3>
                <ul className="space-y-2">
                  {regiao.caps.map((caps) => (
                    <li key={caps.id}>
                      <span className="font-medium">{caps.nome}</span>
                      <span className="block text-sm text-muted-foreground">
                        {caps.equipe ?? 'Sem Equipe de matriciamento'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
