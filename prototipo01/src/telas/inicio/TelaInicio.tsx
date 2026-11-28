import type { Lado } from '@/layout/lado'

const TITULO: Record<Lado, string> = {
  ubs: 'Olá, Equipe da UBS!',
  equipe: 'Gestão do matriciamento',
}

/** Tela inicial provisória de cada lado. O ticket #4 a troca pela tela inicial de cada Perfil. */
export function TelaInicio({ lado }: { lado: Lado }) {
  return (
    <section aria-labelledby="titulo-inicio" className="space-y-3 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
      <h1 id="titulo-inicio" className="text-2xl font-bold text-primary sm:text-3xl">
        {TITULO[lado]}
      </h1>
      <p className="text-lg font-semibold">Bem-vinda ao Telematriciamento.</p>
      <p className="text-muted-foreground">
        Aqui você encontra apoio técnico-pedagógico e assistencial para compartilhar saberes, construir
        soluções e fortalecer o cuidado em rede.
      </p>
    </section>
  )
}
