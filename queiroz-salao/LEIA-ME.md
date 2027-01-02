# Queiroz Gestão · sistema do salão em três planos

Um programa só (`base/`) que vira três sites, um por plano. Cada site atende várias casas.

| Plano | Site na Vercel | Tabelas | O que tem |
|---|---|---|---|
| Básico (R$ 397) | queiroz-basico | `qm_` | cardápio QR/NFC, chamar garçom, comanda no celular, cozinha, painel do dono, nota fiscal |
| Completo (R$ 497) | queiroz-completo | `qc_` | tudo do Básico + estoque, clube de pontos, promoções |
| Premium (R$ 697) | queiroz-premium | `qp_` | tudo do Completo + delivery próprio (mesmo cardápio, com os Reels) |

- **Equipe** (garçom, cozinha, dono): igual para todo mundo, com a marca da Queiroz Gestão.
- **Cliente** (QR/NFC e delivery): a cara de cada casa. Nome, logo, cores, frase, links, mesas, áreas de
  preparo e cardápio ficam no banco e o dono muda no painel (Ajustes e Cardápio), sem mexer no programa.
- **Impressoras**: cada casa tem as suas áreas (ex.: bebidas, cozinha, espetinhos). No painel do dono,
  em Áreas e impressoras, baixa o programa das impressoras (um computador com todas) ou o atalho de cada área.
- **Um conserto em `base/`** vale para todas as casas dos três planos na próxima publicação.

## Endereços

`https://<site>/<casa>/?mesa=5` cliente · `/<casa>/delivery` delivery (Premium) · `/<casa>/garcom.html`,
`/<casa>/cozinha.html`, `/<casa>/dono.html`, `/<casa>/equipe.html` equipe. A raiz lista as casas do plano.

## Pastas

| Pasta | O que tem |
|---|---|
| `base/` | O programa (veio do Sabor do Espeto). `qs_` no código vira `qm_`, `qc_` ou `qp_` na montagem |
| `montar.mjs` | `QS_PLANO=basico node montar.mjs` monta `saida/`; `--vercel` regrava `vercel.json` |
| `testes/planos.mjs` | Testes dos três planos; a publicação só acontece se todos passarem |
| `supabase/gerar-plano.mjs` | Gera `supabase/planos/{qm,qc,qp}.sql` (estrutura copiada das funções `se_*` no ar + extras) |
| `supabase/casas-exemplo.mjs` | SQL da casa padrão da Queiroz Gestão (casa de exemplo). Os PINs são sorteados na hora e saem só na tela; cada pessoa troca o PIN de fábrica na primeira entrada |
| `testes/planos.sql` | Teste do banco de um plano (`psql -v p=qm -f testes/planos.sql`) |
| `casas/` | Cadastro e cardápio da casa padrão da Queiroz Gestão (ponto de partida de cada cliente) |

## Casa nova

No banco (SQL Editor do Supabase): `select qc_priv.nova_casa('nome-da-casa', '{"nome":"Nome","mesas":12}', '{}', 'PIN dono', 'PIN garçom', 'PIN cozinha');` Se o código já existir no plano, o banco recusa (assim uma casa nova nunca apaga outra). Para atualizar de propósito uma casa que já existe, acrescente `, p_atualizar => true`.
(troque `qc` pelo prefixo do plano). O dono entra em `/<casa>/dono.html` e monta o cardápio e a cara da casa.

## Nada no ar muda

As casas em uso (Sabor, Gato, Sushi, Fabinho) continuam nos sistemas de hoje, com as tabelas `se_`, `bg_`, `sh_`
e o unlock-menu. Nenhuma casa passa para os planos sem o sim do Flávio, casa por casa.
