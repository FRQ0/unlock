# Escala da semana · Queiroz Gestão

Sistema **sob medida** de escala de trabalho para um estabelecimento (aqui, a Queiroz Gestão como exemplo). Não é SaaS: é feito para um lugar só, com a equipe e as regras dele.

No ar em **https://queiroz-escala.vercel.app**.

## O que faz

- **Escala da semana** (`/`): a folha da semana já montada, do jeito que vai para a parede. Clicar num dia muda o horário, folga, férias ou atestado. O sistema confere tudo (escala 5x2, 2 folgas, até 44h, 11h de descanso, mínimo de pessoas em cada horário) e corrige sozinho mexendo o mínimo. **Imprimir** sai em uma folha A4 deitada, com logo, legenda e espaço para assinatura.
- **Equipe** (`/equipe`): nome, função, dia preferido de folga, tirar da escala.
- **Horários e regras** (`/horarios`): funcionamento, turnos, mínimo de pessoas por função e horário, máximo de horas por semana (44h, 42h ou 40h).

O que foi mudado à mão fica marcado com um ponto laranja na tela (não sai na impressão) e é mantido quando o sistema monta de novo.

## Dados

Ficam no Supabase, tabela `escala_espacos` (SQL em `supabase/escala.sql`). O estabelecimento tem um espaço fixo (`NEXT_PUBLIC_ESPACO_ID` em `.env.production`), então qualquer computador que abrir o sistema vê a mesma escala. Sem internet, continua funcionando com a cópia do computador e salva quando a conexão volta.

## Comandos

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # testes do motor de escala
npm run publicar   # gera out/ e publica no Vercel (projeto queiroz-escala)
```

## Para outro cliente

Trocar em `src/lib/seed.ts` (`seedQueiroz`): nome, funções, equipe, turnos, funcionamento e mínimos. Logo em `public/marca/`. Criar um novo `NEXT_PUBLIC_ESPACO_ID` e um projeto novo no Vercel.
