# Queiroz Gestão · programa único do salão

Um programa só (cardápio da mesa, garçom, cozinha e dono) para o Bar do Gato, o Sushi Höuze e o
Sabor do Espeto, cada casa com a cara dela. Um conserto em `base/` vale para todas as casas.
O Fabinho fica de fora (outro programa, no projeto unlock-menu).

## Pastas

| Pasta | O que tem |
|---|---|
| `base/` | O programa, igual para todas (veio do Sabor do Espeto, a versão mais completa) |
| `casas/<casa>/casa.js` | O cadastro da casa: nome, loja, mesas, áreas de cozinha, clube, links, logo, cores |
| `casas/<casa>/` | O que é só da casa: cardápio, logo, ícones, fotos, impressoras (.bat) |
| `montar.mjs` | Monta `saida/<casa>/` juntando o programa com o cadastro de cada casa |
| `testes/casas.mjs` | Testes de todas as casas; a publicação só acontece se todos passarem |
| `supabase/` | Banco (tabelas e funções `qs_*`, no projeto da padaria, sem tocar em nada dela) |

## Casa nova

1. Copie uma pasta de `casas/` (a mais parecida) e mude `casa.js`, o cardápio, o logo e as cores.
2. `node montar.mjs --vercel` (regrava o `vercel.json`) e `node testes/casas.mjs`.
3. No banco, crie a loja (ver `supabase/02-lojas-previa.sql`, trocando para a loja de verdade).

## Prévia e casas no ar

Toda casa usa a loja de **prévia** no banco (`previa-<loja>`, dados de teste) até entrar na variável
`QS_CASAS_NO_AR` da Vercel (ex.: `bar-do-gato`). Só entra lá com o sim do Flávio, casa por casa.
PINs de teste da prévia: dono 1234, garçom 1111, cozinha 2222.

## Banco

- `supabase/10-criar-no-supabase.sql`: criou as tabelas `qs_*` (1/1/2027). As funções `qs_*` são cópia das
  `se_*` do Sabor que estão no ar. Desfazer: `supabase/desfazer-qs.sql`.
- `supabase/01-estrutura.sql`: o mesmo banco a partir dos arquivos do Sabor (para testar num Postgres local).
- `testes/banco-previa.sql`: teste da comanda, dos preços e da separação das casas nas lojas de prévia.
- Cópia de segurança diária de todas as casas dentro do banco (`qs_copia`, 14 dias).

## Falta (próximas etapas)

- Cópia semanal fora do banco (GitHub privado).
- Sushi: fotos, logo e ícones próprios dentro do programa (na prévia vêm do site atual), promoções e
  sugestões próprias (hoje são as de espetaria), clube em selos ou pontos.
- Trazer do Bar do Gato as melhorias que só ele tem (miniaturas leves, link sem mesa não pede).
- Avisos no celular (push): faltam as chaves do servidor na Vercel.
- Mudar cada casa para o programa (etapas 4 a 6 do plano), com os dados copiados.
