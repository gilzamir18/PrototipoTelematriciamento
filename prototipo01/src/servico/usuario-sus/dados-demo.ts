import { diasAtras } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { usuariosSus } from './repositorio'

/**
 * Usuários do SUS fictícios (US 146): nenhum CPF/CNS completo. IDs `usuario-<nome-sobrenome>`.
 * Maria da Silva Santos tem uma homônima com outra data de nascimento, para a busca mostrar as duas.
 */
const USUARIOS: [id: string, nome: string, nascimento: string, municipio: string, cpfCns: string | null][] = [
  ['usuario-maria-santos', 'Maria da Silva Santos', '1993-08-21', 'Fortaleza', '703.XXX.XXX-XX'],
  ['usuario-antonio-pereira', 'Antônio Sousa Pereira', '1983-11-02', 'Fortaleza', null],
  ['usuario-francisca-oliveira', 'Francisca Oliveira Rocha', '1958-01-30', 'Caucaia', '898 XXXX XXXX XXXX'],
  ['usuario-joao-almeida', 'João Pedro Almeida', '2011-06-14', 'Fortaleza', null],
  ['usuario-raimunda-costa', 'Raimunda Costa Barros', '1971-04-09', 'Maracanaú', '512.XXX.XXX-XX'],
  ['usuario-maria-santos-2', 'Maria da Silva Santos', '1987-12-05', 'Caucaia', null],
  // Casos da UBS Centro enviados ao CAPS Geral Norte (área `analise`).
  ['usuario-ana-paiva', 'Ana Sílvia Paiva', '1983-11-20', 'Fortaleza', null],
  ['usuario-mirela-sales', 'Mirela Lopes Sales', '1997-09-03', 'Fortaleza', '264.XXX.XXX-XX'],
  ['usuario-fatima-cordeiro', 'Fátima Alves Cordeiro', '1991-07-22', 'Maracanaú', null],
  ['usuario-jose-oliveira', 'José Ribamar Oliveira', '1970-02-11', 'Fortaleza', null],
]

export const dadosDemo = definirDadosDemo({
  ordem: 40,
  versao: 2,
  carregar(ctx) {
    const criadoEm = diasAtras(ctx, 60)
    USUARIOS.forEach(([id, nome, dataDeNascimento, municipio, cpfCns], posicao) => {
      usuariosSus.gravar(ctx, {
        id,
        identificador: `US-${String(101 + posicao).padStart(6, '0')}`,
        nome,
        dataDeNascimento,
        municipio,
        cpfCns,
        criadoEm,
        criadoPor: 'conta-juliana-souza',
        alteradoEm: criadoEm,
        alteradoPor: 'conta-juliana-souza',
      })
    })
  },
})
