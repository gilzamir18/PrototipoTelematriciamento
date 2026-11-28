import { createHashRouter } from 'react-router'
import { TelaEntrar } from '@/telas/entrar/TelaEntrar'
import { AreaAutenticada, ExigirPerfil, IrParaInicio } from './guardas'
import { rotasDasTelas } from './rotas'
import { TelaNaoEncontrada } from './TelaNaoEncontrada'

// HashRouter: o GitHub Pages não reescreve rotas; com "#/" o F5 e os links sempre funcionam.
export const roteador = createHashRouter([
  { path: '/entrar', element: <TelaEntrar /> },
  {
    path: '/',
    element: <AreaAutenticada />,
    children: [
      { index: true, element: <IrParaInicio /> },
      ...rotasDasTelas.map((rota) => ({
        path: rota.caminho,
        element: <ExigirPerfil perfis={rota.perfis}>{rota.tela}</ExigirPerfil>,
      })),
      { path: '*', element: <TelaNaoEncontrada /> },
    ],
  },
])
