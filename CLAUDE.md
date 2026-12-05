# Regras deste repositório

## Bancos Supabase: sempre manter ativos
Todo projeto Supabase (novo ou existente) da Unlock e dos clientes precisa estar no "despertador"
`ferramentas/manter-bancos-ativos/`, senão o Supabase grátis pausa o banco após 7 dias sem uso.
Ao criar ou usar um projeto Supabase novo, faça os 2 passos do `ferramentas/manter-bancos-ativos/README.md`
(criar a função `manter_ativo()` e adicionar o banco em `projetos.js`, depois `python3 publicar.py`).
