# Queiroz Escala

Produto da **Queiroz Gestão** (identidade em `marca/queiroz`). No ar em **https://queiroz-escala.vercel.app**.

Sistema de escala de trabalho para pequenos comércios. O dono coloca as regras e a escala da semana se monta sozinha, sem furo e dentro da lei. Quando a lei muda, troca um número.

## O que tem

- **Motor de escala** (`src/lib/scheduler`): monta a escala pelas faixas mais difíceis e melhora por *simulated annealing*. Confere cobertura mínima, folgas (6x1, 5x2, 4x3), máximo de horas por semana e por dia, 11h entre turnos, domingos, intervalo, menor aprendiz, férias e "não folgar juntos". Mensagens em português. Mesma entrada = mesma escala.
- **Painel do dono** (`/painel`): grade da semana, arrastar e soltar, travar turno, "Corrigir" mexendo o mínimo, troca 6x1/5x2 e máx. por semana refazendo a escala na hora, previsão do tempo com sugestão de extra, publicar, PDF, Excel e texto para o WhatsApp.
- **Pedidos**: trocas chegam já conferidas; aprovar num toque atualiza a escala e avisa os dois.
- **Equipe, Regras, Relatórios** (com relatório de conformidade para o contador e histórico de alterações) e **Configurações** (cidade da previsão, feriados, exportar dados).
- **App do funcionário** (`/m`, instalável no celular): minha semana, próximo turno, equipe, trocar folga ou turno com checagem das regras, "não posso", aceitar extra, avisos e horas.
- **Cadastro em 5 passos** (`/comecar`) e **Todas as empresas** (`/admin`) com todas as empresas.
- **Página de apresentação** (`/`).

## Dados na nuvem (Supabase)

Os dados ficam no Supabase, na tabela `escala_espacos` (SQL em `supabase/escala.sql`). Cada negócio é um "espaço" com um código secreto (UUID). Quem tem o link com `?e=<código>` vê e edita a mesma escala; o painel tem o botão **Copiar link da equipe**. O celular confere mudanças a cada 6 segundos. A tabela não pode ser lida direto: só pelas funções `escala_criar`, `escala_ler`, `escala_versao` e `escala_salvar`, que exigem o código.

Sem internet, o sistema continua funcionando com a cópia guardada no aparelho e salva quando a conexão volta. As chaves públicas ficam em `.env.production` (é a chave "publishable", feita para ficar no navegador).

Próximo passo para produção: login de verdade (Supabase Auth) com papéis dono/gerente/funcionário no lugar do link secreto.

## Comandos

```bash
npm install
npm run dev        # abre em http://localhost:3000
npm test           # testes do motor de escala
npm run publicar   # gera out/ e publica no Vercel (projeto queiroz-escala)
```

## Editar

- Número do WhatsApp do botão de contato: `src/components/ui.tsx`, `WHATSAPP`.
- Perfis de lei (44h, 42h, 40h): `src/lib/law.ts` (e todos editáveis na tela Regras).
- Dados de demonstração (Sorveteria do Beto e Padaria Demo): `src/lib/seed.ts`.
