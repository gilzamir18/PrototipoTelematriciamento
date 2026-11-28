# Revisão final da spec #1

Branch `revisao/spec-1`. Correções da revisão de código de toda a integração (eixos padrões e spec). Antes de começar, clique em "Restaurar dados de demonstração" na faixa do topo.

## Roteiro manual de UX

1. **Pedidos de informações para o Coordenador (#26):** entre como `paulo.mendes@exemplo.org` (senha `demo123`) e abra `#/coordenacao/casos/caso-aguardando-francisca`.
   - O cartão "Pedidos de informações" mostra a pergunta da Equipe e "A UBS ainda não respondeu.", sem campo de resposta nem botões.
2. **Botão da sala vindo do serviço (#20):** entre como `sergio.batista@exemplo.org` (UBS Sinhá Saboia) e abra **Agenda**.
   - Na Reunião remota em andamento do CAPS Geral Sul, o Caso `S.M.F.` mostra "Acessar sala do telematriciamento", que leva à sala.
   - Entre como `beatriz.monteiro@exemplo.org`: a mesma Reunião mostra "Acessar sala do telematriciamento" para a Equipe.
   - Entre como `carlos.gomes@exemplo.org`: a Reunião presencial de hoje (`reuniao-presencial-mateus`) não mostra o botão da sala.
3. **Ações de alteração vindas do serviço (#18):** como `carlos.gomes@exemplo.org`, abra a Reunião presencial de hoje: "Reagendar", "Alterar composição" e "Cancelar reunião" aparecem.
   - Clique em "Iniciar reunião": as ações de alteração somem.
   - Entre como `ana.lima@exemplo.org` e abra a mesma Reunião: nenhuma ação de alteração aparece.
4. **Motivo da inativação (#6):** como `marta.ribeiro@exemplo.org`, em **Contas**, abra "Inativar a Conta de …" de uma Conta de Coordenador da RAPS.
   - O contador do motivo vai até 200; o serviço também recusa um motivo maior.
   - O botão "Inativar Conta" continua vermelho com texto claro (token `text-primary-foreground`).

A privacidade do início e do fim reais da Reunião para a UBS, a visibilidade com uma Equipe inativada no mesmo CAPS e o texto do aviso de conflito da eSF são cobertos pelos testes do serviço (`reuniao/sala.test.ts`, `caso/visibilidade.test.ts`, `reuniao/inclusao.test.ts`).

## Checklist de acessibilidade

- [ ] **Teclado:** o cartão "Pedidos de informações" do Coordenador não tem foco preso nem controles; os botões "Acessar sala do telematriciamento" e as ações de alteração continuam alcançáveis por Tab quando aparecem.
- [ ] **NVDA:** o cartão "Pedidos de informações" é anunciado como região com título; as perguntas e o aviso "A UBS ainda não respondeu." são lidos em ordem.
- [ ] **Contraste:** o botão "Inativar Conta" passa no axe (vermelho `destructive` com `primary-foreground`).
- [ ] **Zoom de 200%:** a tela do Caso do Coordenador continua em uma coluna, sem rolagem horizontal.
- [ ] **360 px:** o Playwright `celular-360` confere a tela do Caso do Coordenador com Pedidos de informações.
