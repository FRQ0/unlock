# Unlock Escala

Sistema de escala de trabalho para pequenos comércios. O dono coloca as regras e a escala da semana se monta sozinha, sem furo e dentro da lei. Quando a lei muda, troca um número.

## O que tem

- **Motor de escala** (`src/lib/scheduler`): monta a escala pelas faixas mais difíceis e melhora por *simulated annealing*. Confere cobertura mínima, folgas (6x1, 5x2, 4x3), máximo de horas por semana e por dia, 11h entre turnos, domingos, intervalo, menor aprendiz, férias e "não folgar juntos". Mensagens em português. Mesma entrada = mesma escala.
- **Painel do dono** (`/painel`): grade da semana, arrastar e soltar, travar turno, "Corrigir" mexendo o mínimo, troca 6x1/5x2 e máx. por semana refazendo a escala na hora, previsão do tempo com sugestão de extra, publicar, PDF, Excel e texto para o WhatsApp.
- **Pedidos**: trocas chegam já conferidas; aprovar num toque atualiza a escala e avisa os dois.
- **Equipe, Regras, Relatórios** (com relatório de conformidade para o contador e histórico de alterações) e **Configurações** (cidade da previsão, feriados, exportar dados).
- **App do funcionário** (`/m`, instalável no celular): minha semana, próximo turno, equipe, trocar folga ou turno com checagem das regras, "não posso", aceitar extra, avisos e horas.
- **Cadastro em 5 passos** (`/comecar`) e **Painel Unlock** (`/unlock`) com todas as empresas.
- **Página de apresentação** (`/`).

## Limite desta versão

Os dados ficam salvos **no navegador** (modo demonstração). Painel e app conversam entre abas do mesmo aparelho, mas o celular do funcionário não vê o que o dono fez no computador. Para isso, o próximo passo é ligar o Supabase (login de verdade e dados na nuvem).

## Comandos

```bash
npm install
npm run dev        # abre em http://localhost:3000
npm test           # testes do motor de escala
npm run publicar   # gera e copia para ../../escala (site da Unlock em /escala)
```

## Editar

- Número do WhatsApp do botão de contato: `src/components/ui.tsx`, `WHATSAPP`.
- Perfis de lei (44h, 42h, 40h): `src/lib/law.ts` (e todos editáveis na tela Regras).
- Dados de demonstração (Sorveteria do Beto e Padaria Demo): `src/lib/seed.ts`.
