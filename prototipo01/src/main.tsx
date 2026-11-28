import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router'
import './index.css'
import { ServicoProvider } from '@/contexto-servico'
import { Layout } from '@/layout/Layout'
import { criarServico } from '@/servico'
import { criarArmazenamentoLocal } from '@/servico/armazenamento'
import { TelaInicio } from '@/telas/inicio/TelaInicio'

const servico = criarServico({
  armazenamento: criarArmazenamentoLocal(),
  relogio: () => new Date(),
  gerarId: () => crypto.randomUUID(),
})

// HashRouter: o GitHub Pages não reescreve rotas; com "#/" o F5 e os links sempre funcionam.
// Até o login (ticket #4) escolher o lado pelo Perfil, "/" mostra o lado da UBS e "/equipe" o da Equipe.
const router = createHashRouter([
  {
    path: '/',
    element: <Layout lado="ubs" inicio="/" />,
    children: [{ index: true, element: <TelaInicio lado="ubs" /> }],
  },
  {
    path: '/equipe',
    element: <Layout lado="equipe" inicio="/equipe" />,
    children: [{ index: true, element: <TelaInicio lado="equipe" /> }],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicoProvider servico={servico}>
      <RouterProvider router={router} />
    </ServicoProvider>
  </StrictMode>,
)
