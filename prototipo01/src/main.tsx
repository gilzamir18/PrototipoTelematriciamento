import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './index.css'
import { ServicoProvider } from '@/contexto-servico'
import { SessaoProvider } from '@/contexto-sessao'
import { roteador } from '@/navegacao/roteador'
import { criarServico } from '@/servico'
import { criarArmazenamentoLocal } from '@/servico/armazenamento'

const armazenamento = criarArmazenamentoLocal()

const servico = criarServico({
  armazenamento,
  relogio: () => new Date(),
  gerarId: () => crypto.randomUUID(),
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicoProvider servico={servico}>
      <SessaoProvider armazenamento={armazenamento}>
        <RouterProvider router={roteador} />
      </SessaoProvider>
    </ServicoProvider>
  </StrictMode>,
)
