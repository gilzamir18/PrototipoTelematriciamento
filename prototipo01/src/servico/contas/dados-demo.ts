import { motivoDaRemocao } from '../equipe/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { contas, type CategoriaProfissional, type Conta } from './repositorio'

/** Senha de todas as Contas de demonstração (mostrada no painel "Contas de demonstração"). */
export const SENHA_DE_DEMONSTRACAO = 'demo123'

type Vinculo =
  | { perfil: 'ADMINISTRADOR' }
  | { perfil: 'COORDENADOR_RAPS' }
  | { perfil: 'PROFISSIONAL_UBS'; ubsId: string; esfId: string }
  | { perfil: 'PROFISSIONAL_REFERENCIA'; capsId: string }
  | { perfil: 'MATRICIADOR'; equipeId: string }

type Pessoa = [nome: string, categoria: CategoriaProfissional]

const ubs = (ubsId: string, esfId: string): Vinculo => ({ perfil: 'PROFISSIONAL_UBS', ubsId, esfId })
const referencia = (capsId: string): Vinculo => ({ perfil: 'PROFISSIONAL_REFERENCIA', capsId })
const matriciador = (capsId: string): Vinculo => ({ perfil: 'MATRICIADOR', equipeId: `equipe-${capsId}` })

/** Todas as Contas (US 144, 146): nomes fictícios, e-mails `@exemplo.org`, todos os Perfis. */
const PESSOAS: [Pessoa, Vinculo][] = [
  [['Marta Ribeiro', 'Gestor(a)'], { perfil: 'ADMINISTRADOR' }],
  [['Paulo Mendes', 'Gestor(a)'], { perfil: 'COORDENADOR_RAPS' }],
  // Profissionais da UBS: uma Conta por eSF.
  [['Juliana Souza', 'Enfermeira(o)'], ubs('ubs-santa-esperanca', 'esf-ipe')],
  [['Renato Farias', 'Médica(o)'], ubs('ubs-santa-esperanca', 'esf-jacaranda')],
  [['Luana Prado', 'ACS'], ubs('ubs-centro', 'esf-aroeira')],
  [['Fábio Nogueira', 'Enfermeira(o)'], ubs('ubs-centro', 'esf-buriti')],
  [['Camila Teixeira', 'Médica(o)'], ubs('ubs-terrenos-novos', 'esf-cajueiro')],
  [['Diego Araújo', 'Enfermeira(o)'], ubs('ubs-terrenos-novos', 'esf-mangueira')],
  [['Patrícia Lopes', 'Assistente social'], ubs('ubs-sinha-saboia', 'esf-pequi')],
  [['Sérgio Batista', 'ACS'], ubs('ubs-sinha-saboia', 'esf-babacu')],
  [['Roberto Alves', 'Médica(o)'], ubs('ubs-centro', 'esf-aroeira')],
  // Profissionais de Referência: um por CAPS.
  [['Carlos Gomes', 'Psicóloga(o)'], referencia('caps-geral-norte')],
  [['Helena Vasconcelos', 'Assistente social'], referencia('caps-ad-norte')],
  [['Marcos Pacheco', 'Terapeuta ocupacional'], referencia('caps-i-norte')],
  [['Beatriz Monteiro', 'Psicóloga(o)'], referencia('caps-geral-sul')],
  [['Rafael Cunha', 'Enfermeira(o)'], referencia('caps-ad-sul')],
  [['Lívia Moraes', 'Psicóloga(o)'], referencia('caps-i-sul')],
  // CAPS i Vila Nova ainda não tem Equipe: a Profissional de Referência dele a cria (US 25).
  [['Sofia Andrade', 'Psicóloga(o)'], referencia('caps-i-vila-nova')],
  // Matriciadores: dois por Equipe.
  [['Ana Lima', 'Psiquiatra'], matriciador('caps-geral-norte')],
  [['Tiago Rocha', 'Psicóloga(o)'], matriciador('caps-geral-norte')],
  [['Mariana Costa', 'Assistente social'], matriciador('caps-geral-norte')],
  [['Fernanda Dias', 'Enfermeira(o)'], matriciador('caps-ad-norte')],
  [['Gustavo Pires', 'Psiquiatra'], matriciador('caps-ad-norte')],
  [['Isabela Castro', 'Psicóloga(o)'], matriciador('caps-i-norte')],
  [['Leonardo Brito', 'Terapeuta ocupacional'], matriciador('caps-i-norte')],
  [['Natália Freitas', 'Psiquiatra'], matriciador('caps-geral-sul')],
  [['Otávio Ramos', 'Assistente social'], matriciador('caps-geral-sul')],
  [['Priscila Duarte', 'Psicóloga(o)'], matriciador('caps-ad-sul')],
  [['Vítor Campos', 'Psiquiatra'], matriciador('caps-ad-sul')],
  [['Yasmin Barros', 'Terapeuta ocupacional'], matriciador('caps-i-sul')],
  [['Eduardo Melo', 'Psiquiatra'], matriciador('caps-i-sul')],
  // Inativadas pelo cadastro de Contas (ticket #6): continuam listadas, não entram.
  [['Sandra Queiroz', 'Gestor(a)'], { perfil: 'COORDENADOR_RAPS' }],
  [['Jorge Antunes', 'Psicóloga(o)'], referencia('caps-geral-sul')],
]

/** Contas inativadas: bloqueio no login (US 4) e Matriciadora removida da Equipe (US 28). */
const INATIVAS: Record<string, string | ((ctx: Contexto) => string)> = {
  'conta-roberto-alves': 'Profissional transferido para outro município.',
  'conta-mariana-costa': (ctx) => motivoDaRemocao('Equipe de matriciamento do CAPS Geral Norte', diasAtras(ctx, 20)),
  'conta-sandra-queiroz': 'Deixou a coordenação da RAPS.',
  'conta-jorge-antunes': 'Passou a coordenação do CAPS Geral Sul para Beatriz Monteiro.',
}

/** Contas mostradas em destaque no painel "Contas de demonstração": uma por Perfil e a inativada. */
export const CONTAS_EM_DESTAQUE = [
  'conta-juliana-souza',
  'conta-carlos-gomes',
  'conta-ana-lima',
  'conta-paulo-mendes',
  'conta-marta-ribeiro',
  'conta-roberto-alves',
]

/** "Fábio Nogueira" → "fabio-nogueira". */
function semAcentos(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
}

export const dadosDemo = definirDadosDemo({
  ordem: 30,
  versao: 3,
  carregar(ctx) {
    for (const [[nome, categoriaProfissional], vinculo] of PESSOAS) {
      const slug = semAcentos(nome)
      const id = `conta-${slug}`
      const inativa = INATIVAS[id]
      const motivoInativacao = typeof inativa === 'function' ? inativa(ctx) : inativa
      const conta: Conta = {
        id,
        nome,
        email: `${slug.replace('-', '.')}@exemplo.org`,
        senha: SENHA_DE_DEMONSTRACAO,
        categoriaProfissional,
        ativa: motivoInativacao === undefined,
        ...(motivoInativacao ? { motivoInativacao } : {}),
        criadaEm: diasAtras(ctx, 90),
        ...vinculo,
      }
      contas.gravar(ctx, conta)
    }
  },
})
