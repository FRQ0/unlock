# UNLOCK ESCALA — Prompt completo do sistema

> Cole a **Parte 2** inteira numa IA de código (Claude Code, Lovable, Bolt, v0, Cursor).
> A **Parte 1** é pra você: é o porquê de isso vender em Frutal.

---

## O que o vídeo mostra (referência)

Vídeo de um concorrente (perfil viza.click), animação 3D, ~16 s. Usamos só a ideia, não a marca.

1. **"A 6x1 acabou."** A Sorveteria do Beto tem 5 funcionários (Júlia, Caio, Lara, Davi, Nina).
2. **A escala muda em dezembro.** Domingo, 22:47, o Beto ainda está montando a escala **no papel**.
3. **Ninguém cobre sábado.** No grupo do WhatsApp: "Alguém troca o sábado comigo?", "Sábado eu não consigo", "Quem cobre sábado?" e ninguém responde.
4. **Sistema de escala.** Uma grade semana × funcionário vazia, que se monta sozinha a partir de 5 regras, uma de cada vez:
   - **Regra 1, horário:** loja abre das 12h às 22h, todo dia. Turnos `12–20` (rosa) e `14–22` (verde-água).
   - **Regra 2, balcão:** mínimo 2 pessoas no balcão. O sistema acusa "1 problema: quarta, das 20h às 22h, só 1 pessoa no balcão" e corrige.
   - **Regra 3, escala:** troca de **6x1 para 5x2**. As folgas são reorganizadas sozinhas e o limite muda de **44h para 42h** por semana. Aparecem "3 problemas", e o sistema resolve todos.
   - **Regra 4, calor:** puxa a **previsão do tempo**. Sábado, 34 °C: o sistema sugere "+1 no balcão, das 14h às 22h" e tem um botão **"Chamar extra"**.
   - **Regra 5, celular:** cada funcionário vê a escala no celular ("Oi, Júlia 👋, sua semana"). Ela pede pra **trocar a folga** de sábado com o Caio, o sistema **confere as regras** ("2 no balcão no sábado ✓, 2 folgas pra cada um ✓") e manda pro Beto, que **aprova num toque**.
5. **Final:** Beto toma sorvete tranquilo. Em **2027** vem regra nova (máx. **40h**) e ele só muda o número: **"Escala refeita sozinha"**.
6. **Chamada:** "Sua escala pronta pra regra nova. Sistema sob medida, com as regras do seu negócio. Me chama na DM."

---

## PARTE 1 — Olhar de negócio (pensando como Alfredo Soares)

**A dor tem data marcada.** A mudança da jornada (o fim da 6x1 e a redução das horas por semana) obriga **todo comércio** a refazer a escala, e vai mudar de novo na próxima etapa. Quem faz no papel ou no WhatsApp vai errar, pagar hora extra que não precisava e tomar processo trabalhista. Uma dor com prazo é a melhor dor pra vender.

**O diferencial não é "ter escala". É:**
1. **A escala se monta sozinha a partir das regras do negócio**, e não o dono arrastando quadradinho.
2. **Quando a lei muda, muda um número** e tudo se refaz. É isso que você vende: tranquilidade agora e na próxima mudança.
3. **Prova de conformidade:** relatório pra mostrar pro contador e pra fiscalização.
4. **Inteligência local:** usa a previsão do tempo (calor em Frutal = fila na sorveteria e no açaí) e o movimento por dia (sábado de manhã na padaria) pra sugerir reforço.
5. **Fim do caos no WhatsApp:** troca de folga com as regras conferidas e aprovação num toque.

**Pra quem vender em Frutal (por ordem de dor):** padarias (abrem cedo e todo dia, vários turnos), sorveterias e açaí, pizzarias e lanchonetes (noite e fim de semana), supermercados de bairro, farmácias, postos, salões e barbearias, academias, clínicas.

**A oferta:**
- **Implantação** (eu configuro as regras e cadastro a equipe) + **mensalidade** por loja, com faixas por número de funcionários.
- Gancho: *"Te entrego a escala da regra nova pronta em 48h. Se a lei mudar de novo, eu atualizo sem custo."*
- Prova social: o primeiro cliente é a padaria. Grave o antes (papel) e o depois (sistema) e use como case nos Reels.
- Indicação: um mês grátis pra cada comércio indicado que fechar.

**Frase de venda:** *"A lei mudou. Sua escala não precisa virar dor de cabeça. Você coloca as regras, ela se monta sozinha, e quando a lei mudar de novo você troca um número."*

---

## PARTE 2 — PROMPT PARA A IA (copie daqui até o fim)

```
Você é um desenvolvedor full-stack sênior e designer de produto. Construa do zero, completo e
funcionando, o UNLOCK ESCALA: um sistema web de escala de trabalho para pequenos comércios
brasileiros (padaria, sorveteria, pizzaria, mercado, salão). Ele monta a escala sozinho a partir
de regras, segue a legislação trabalhista (com a transição do fim da escala 6x1) e tem um app
de celular para os funcionários verem a escala e pedirem troca de folga.
Não deixe nada pela metade: sem telas de "em breve", sem botão que não faz nada, sem dado fixo
no código onde deveria haver configuração.

══════════════════════════════════════════════════════════════════
1. PRODUTO EM UMA FRASE
══════════════════════════════════════════════════════════════════
"O dono coloca as regras do negócio e a escala da semana se monta sozinha, sem furo, dentro da
lei. Quando a lei muda, ele troca um número e tudo se refaz."

Perfis de usuário:
- DONO/GERENTE (admin): configura loja, regras, equipe; gera, ajusta e publica a escala; aprova
  trocas; vê relatórios. Usa mais no computador, mas tudo deve funcionar no celular.
- FUNCIONÁRIO: vê a própria semana, a escala da equipe, pede troca de folga ou de turno, marca
  quando não pode trabalhar e recebe avisos. Usa só no celular (PWA instalável).
- SUPER ADMIN UNLOCK: gerencia várias empresas clientes (multiempresa), cria contas e vê o uso.
  É o painel interno de quem vende o sistema.

══════════════════════════════════════════════════════════════════
2. STACK E ARQUITETURA
══════════════════════════════════════════════════════════════════
- Next.js 15 (App Router) + TypeScript estrito + Tailwind CSS + shadcn/ui (com o tema da seção 9).
- Supabase: Postgres, Auth (e-mail/senha para o dono; login do funcionário por link mágico no
  WhatsApp/SMS ou código de 6 dígitos), Row Level Security em TODAS as tabelas, Realtime para a
  escala e os pedidos atualizarem ao vivo, Edge Functions/Cron para tarefas agendadas.
- Deploy na Vercel. Variáveis em .env.example documentadas.
- PWA: manifest, ícones, service worker, instalável no Android e no iPhone, Web Push para avisos.
- Clima: API Open-Meteo (grátis, sem chave) pela latitude/longitude da loja. Padrão: Frutal-MG
  (lat -20.0247, lon -48.9406), fuso America/Sao_Paulo.
- Motor de escala em TypeScript puro, isolado em /lib/scheduler, sem depender de UI nem de banco,
  com testes unitários (Vitest). Roda no servidor (Server Action ou Route Handler).
- Validação com Zod. Datas com date-fns e date-fns-tz. Tudo em pt-BR (datas, moeda, textos).
- Testes: Vitest para o motor e as regras; Playwright para os fluxos principais (gerar escala,
  trocar folga, aprovar).
- Seed com dados de demonstração (seção 11) para a demo de venda funcionar logo depois do deploy.

══════════════════════════════════════════════════════════════════
3. MODELO DE DADOS (Postgres / Supabase)
══════════════════════════════════════════════════════════════════
Multiempresa: toda tabela de negócio tem company_id, e o RLS garante que um usuário só vê a
própria empresa. Funcionário só edita os próprios pedidos e a própria disponibilidade.

companies        id, nome, cnpj?, cidade, uf, lat, lon, timezone, logo_url, cor_destaque?,
                 plano, ativo, criado_em
stores           id, company_id, nome (uma empresa pode ter várias lojas), endereço, lat, lon
users/profiles   id (auth), company_id, papel (owner|manager|employee|unlock_admin), nome,
                 telefone, avatar
employees        id, store_id, profile_id?, nome, apelido, cargo/função, cor, data_admissao,
                 tipo_contrato (CLT | meio período | intermitente | aprendiz | estagiário),
                 horas_contratadas_semana, menor_de_idade (bool), sexo? (só para a regra
                 legal de domingos, opcional), funções que sabe fazer (balcão, caixa, forno,
                 entrega...), ativo
roles_positions  id, store_id, nome (Balcão, Caixa, Produção, Entrega), cor
opening_hours    id, store_id, dia_semana, abre, fecha, fechado (bool)
holidays         id, store_id, data, nome, horário especial ou fechado (vem com os feriados
                 nacionais e de MG; o dono adiciona os municipais de Frutal)
shift_templates  id, store_id, nome, início, fim, intervalo_min, cor (ex.: "12–20" rosa,
                 "14–22" verde-água, "06–14", "14–22")
coverage_rules   id, store_id, função, dia_semana (ou todos), faixa_inicio, faixa_fim,
                 minimo_pessoas, ideal_pessoas
law_profiles     id, nome ("CLT atual – 44h", "Transição – 42h", "Nova regra – 40h"),
                 max_horas_semana, max_horas_dia, max_horas_extra_dia, regime (6x1 | 5x2 |
                 4x3 | 12x36 | personalizado), folgas_por_semana, interjornada_min_horas,
                 intervalo_intrajornada (regras por duração do turno), descanso_semanal_horas,
                 domingos_regra (folga em 1 domingo a cada N semanas), vigencia_inicio
store_law        store_id, law_profile_id, overrides (JSON) → perfil legal ativo da loja
custom_rules     id, store_id, tipo, parâmetros JSON, ativo, prioridade, rígida|preferência
                 (ex.: "Davi não trabalha terça", "Júlia e Caio não folgam juntos",
                 "pelo menos 1 pessoa que sabe abrir a loja", "folgas seguidas preferidas")
weather_rules    id, store_id, temperatura_min, chuva?, função, pessoas_extra, faixa_horario,
                 ativo (ex.: "≥ 32 °C → +1 no balcão 14h–22h")
demand_rules     id, store_id, dia_semana/data, faixa, pessoas_extra, motivo (ex.: "sábado de
                 manhã na padaria +1", "dia de jogo", "evento na cidade")
availability     id, employee_id, data ou dia_semana recorrente, faixa, tipo (indisponível |
                 prefere | férias | atestado | folga pedida), motivo, status
schedules        id, store_id, semana_inicio (segunda), status (rascunho | publicada |
                 arquivada), law_profile_snapshot (JSON), score, gerada_em, publicada_em,
                 publicada_por, versão
shifts           id, schedule_id, employee_id, data, início, fim, intervalo_min, função,
                 origem (auto | manual | troca | extra), travado (bool, o motor não mexe)
swap_requests    id, store_id, solicitante_id, tipo (trocar folga | trocar turno | cobrir |
                 dar turno), turno_origem, turno_destino?, colega_id?, mensagem, status
                 (aguardando colega | aguardando gerente | aprovada | recusada | cancelada),
                 checagem_regras (JSON com cada regra ✓/✗), decidido_por, decidido_em
extra_calls      id, store_id, data, faixa, função, motivo (calor | demanda | falta),
                 convidados[], aceito_por, status
time_entries?    (opcional, fase 2: ponto) id, employee_id, entrada, saída, origem
notifications    id, user_id, tipo, título, corpo, link, lida, enviada_push
audit_log        id, company_id, usuário, ação, entidade, antes, depois, quando
                 (tudo que mexe em escala publicada fica registrado: é a prova para fiscalização)

══════════════════════════════════════════════════════════════════
4. LEGISLAÇÃO: TUDO CONFIGURÁVEL, NADA FIXO NO CÓDIGO
══════════════════════════════════════════════════════════════════
A lei está em transição (fim da 6x1 e redução da jornada semanal em etapas). Por isso cada
número legal vem de law_profiles. O sistema já vem com 3 perfis prontos e editáveis:
  • "CLT atual"          → 6x1, 44h/semana, 8h/dia
  • "Transição"          → 5x2, 42h/semana
  • "Nova regra (2027)"  → 5x2, 40h/semana
Os valores e as datas devem ser editáveis, com aviso na tela: "Confira com seu contador. Os
valores seguem a legislação vigente na data de início." O perfil pode ter vigencia_inicio: ao
gerar a semana, o sistema usa o perfil vigente naquela data e avisa quando uma mudança está
chegando ("A partir de 01/01 vale a regra de 40h. Quer ver como fica sua escala?").

Regras legais que o motor deve checar (todas parametrizadas):
- Máximo de horas na semana e no dia; limite de hora extra por dia.
- Interjornada: mínimo de 11h entre o fim de um turno e o início do próximo.
- Descanso semanal remunerado: 24h seguidas, com N folgas por semana conforme o regime.
- Domingos: folga em pelo menos 1 domingo a cada N semanas (parametrizável; comércio
  costuma usar 1 a cada 3).
- Intervalo intrajornada: turno acima de 6h → 1h; de 4h a 6h → 15 min (parametrizável).
- Menor de idade / aprendiz: sem trabalho noturno (22h–5h) e limite de horas reduzido.
- Feriados: marcar quem trabalha em feriado (vale extra/folga compensatória, em relatório).
- Horas contratadas do funcionário (meio período não passa do contrato).
Cada violação tem código, gravidade (bloqueia | alerta) e mensagem em português simples:
"Caio terminaria às 22h e começaria às 6h: menos de 11h de descanso."

══════════════════════════════════════════════════════════════════
5. MOTOR DE ESCALA (o coração do produto)
══════════════════════════════════════════════════════════════════
Entrada: loja, semana, funcionários, disponibilidade, modelos de turno, cobertura mínima, perfil
legal, regras personalizadas, regras de clima com a previsão, regras de demanda, turnos travados
e a escala da semana anterior (para manter continuidade de interjornada e de domingos).

Saída: lista de turnos + score + lista de violações (vazia = "✓ Tudo certo") + sugestões.

Algoritmo:
1. Gerar candidatos (funcionário × dia × modelo de turno) e eliminar o que viola regra rígida.
2. Montar por heurística gulosa ordenada pelas faixas mais difíceis de cobrir (menos
   candidatos primeiro), depois melhorar com busca local / simulated annealing por N iterações
   ou até 2 segundos.
   (Opcional: se ficar fácil, um solver CP-SAT/ILP numa função separada. A heurística continua
   como fallback.)
3. Função de custo (pesos configuráveis):
   - violação rígida = infinito (nunca publicar)
   - furo de cobertura mínima = muito alto
   - abaixo do ideal = médio
   - preferência do funcionário ignorada = baixo
   - distribuição desigual de fins de semana, domingos e turnos de fechamento = médio
   - folgas não consecutivas no 5x2 = baixo (preferir 2 folgas seguidas, configurável)
   - hora extra = médio
   - mudança grande em relação à semana anterior = baixo (estabilidade)
4. Respeitar turnos "travados" pelo dono.
5. Determinístico com semente (mesma entrada = mesma escala) e botão "Gerar outra opção".
6. Explicável: cada turno tem um "por quê" no hover ("Nina está aqui porque o sábado precisa de
   2 no balcão e Lara pediu folga").
7. Funções separadas e testadas: validateSchedule(), generateSchedule(), suggestFixes(),
   checkSwap(), weeklyHours(), coverageByHour().

Testes obrigatórios (Vitest): o cenário da Sorveteria do Beto (seção 11) deve gerar escala sem
violações em 6x1/44h, 5x2/42h e 5x2/40h; os casos de interjornada, domingo, menor de idade e
troca inválida; e "mudar o perfil legal refaz a escala sem violações".

══════════════════════════════════════════════════════════════════
6. TELAS: PAINEL DO DONO (desktop primeiro, responsivo)
══════════════════════════════════════════════════════════════════
6.1 Onboarding guiado (5 passos, menos de 5 minutos, barra de progresso "REGRA 1/5"):
    1. HORÁRIO: dias e horários de funcionamento, com o atalho "12h às 22h, todo dia".
    2. EQUIPE: cadastro rápido (nome, telefone, função, contrato). Importar colando uma lista.
    3. BALCÃO/COBERTURA: "Quantas pessoas no mínimo em cada função?" (chips: "Mín. 2 no balcão").
    4. ESCALA/LEI: escolher o perfil legal (6x1, 5x2…) e o máximo por semana.
    5. EXTRAS: regra de calor, dias de movimento, preferências.
    No fim: "Gerar minha primeira escala" → animação da grade se preenchendo.

6.2 ESCALA DA SEMANA (tela principal, igual à do vídeo, mas com a nossa marca):
    - Cabeçalho: "Escala · {Loja}", "Semana de 21 a 27 de dez", navegação ‹ › entre semanas,
      selo de status: "Montando…" (animado) | "✓ Tudo certo" (lime) | "! 3 problemas" (vermelho).
    - Linha de REGRAS ativas em chips: [🕐 12h às 22h, todo dia] [👥 Mín. 2 no balcão]
      [📅 5x2 · até 42h] [☀ Calor: +1 no balcão]. Clicar abre a edição da regra.
    - Linha de previsão do tempo por dia (ícone + temperatura máx.), com destaque no dia que
      dispara a regra de calor.
    - Grade: linhas = funcionários (com total de horas na semana e barra até o máximo),
      colunas = SEG…DOM. Célula = turno colorido ("12–20", "14–22") ou "FOLGA" (cinza).
      Arrastar e soltar para mover/trocar turnos, clique para editar, cadeado para travar.
    - Linha final "BALCÃO" (ou por função): ✓ por dia quando a cobertura bate e ⚠ vermelho
      quando falta. Clicar no ⚠ mostra o tooltip "Quarta, das 20h às 22h · Só 1 pessoa no
      balcão" com o botão "Corrigir" (o motor sugere a menor mudança).
    - Painel lateral "Sugestões": ex. "Sábado, 34 °C · Sugestão: +1 no balcão, das 14h às 22h"
      → botões [Chamar extra] [Ignorar].
    - Rodapé: seletor de regime [6x1 | 5x2] e campo "Máx. por semana [42h]". Mudar o número e
      ver a escala se refazer sozinha, com animação e o aviso "Escala refeita sozinha ✓".
      (É a cena final do vídeo e o momento "uau" da demo de venda.)
    - Ações: Gerar automático · Gerar outra opção · Desfazer/Refazer · Publicar (avisa todos
      no celular) · Exportar PDF (para imprimir e colar no mural) · Exportar Excel · Copiar
      para o WhatsApp (texto formatado da semana).
    - Visões alternativas: por dia (linha do tempo por hora, mostrando a cobertura) e por
      funcionário.

6.3 PEDIDOS: lista de trocas/folgas/coberturas com o resultado da checagem de regras
    (✓ 2 no balcão no sábado · ✓ 2 folgas pra cada um) e os botões Aprovar / Recusar com
    motivo. Badge com a contagem. Aprovar aplica na escala publicada e avisa os dois.

6.4 EQUIPE: lista, perfil do funcionário, disponibilidade recorrente, funções, banco de horas,
    histórico de domingos e feriados trabalhados.

6.5 REGRAS: todas as regras num lugar só, em linguagem humana, com liga/desliga, rígida ou
    preferência. Editor de perfis legais. Regras de clima e de demanda.

6.6 RELATÓRIOS: horas por funcionário/semana/mês, horas extras, domingos e feriados
    trabalhados, cobertura atendida (%), trocas no mês, e o "Relatório de conformidade" em PDF
    (escala publicada + perfil legal usado + checagem de todas as regras + histórico de
    alterações do audit_log). Para entregar ao contador.

6.7 CONFIGURAÇÕES: dados da loja, localização (para o clima), feriados, modelos de turno,
    usuários e gerentes, notificações, plano.

6.8 PAINEL UNLOCK (super admin): empresas, lojas, funcionários ativos, último acesso, plano,
    criar empresa com o onboarding já preenchido, entrar como cliente (suporte).

══════════════════════════════════════════════════════════════════
7. APP DO FUNCIONÁRIO (PWA, mobile first, iguais às telas de celular do vídeo)
══════════════════════════════════════════════════════════════════
- Início: "Oi, Júlia 👋 · Sua semana", lista SEG…DOM com o turno em pílula colorida
  ("12h às 20h", "14h às 22h", "FOLGA"). Próximo turno em destaque, com contagem regressiva.
- Escala da equipe: quem trabalha comigo em cada dia.
- Trocar folga (bottom sheet): "Sábado ⇄ Caio". O sistema explica: "Você folga no sábado e o
  Caio folga na quarta". Mostra a checagem ao vivo (✓ 2 no balcão no sábado ✓ 2 folgas pra
  cada um, ou ✗ com o motivo e por que não dá). Botão [Pedir troca] → "Enviado pro Beto ✓".
  Se precisar, o colega aceita primeiro e depois vai pro gerente (configurável).
- Outros pedidos: "Não posso neste dia", "Quero cobrir um turno", "Disponível para extra".
- Convites de extra: "Sábado 14h–22h: o calor aumentou o movimento. Pode vir?" [Aceito] [Não
  posso]. O primeiro que aceita fica com o turno.
- Notificações push: escala publicada, mudança no meu turno, pedido aprovado/recusado,
  lembrete 2h antes do turno.
- Minhas horas: total da semana e do mês, domingos trabalhados.
- Funciona offline mostrando a última escala baixada.

══════════════════════════════════════════════════════════════════
8. AUTOMAÇÕES (cron / edge functions)
══════════════════════════════════════════════════════════════════
- Todo dia às 6h: buscar a previsão de 7 dias (Open-Meteo, temperature_2m_max e
  precipitation_probability_max), aplicar weather_rules e criar sugestões.
- Toda quinta: rascunho automático da próxima semana + aviso ao dono "Sua escala da próxima
  semana está pronta para revisar".
- Quando uma mudança de perfil legal entra em vigor: avisar 30, 7 e 1 dia antes e oferecer
  "Ver como fica" (simulação lado a lado: atual × nova regra, com diferença de horas e de
  custo).
- Falta de última hora: o dono marca "Fulano faltou" → o sistema sugere quem pode cobrir sem
  violar regras e dispara o convite.
- Notificações também por link de WhatsApp (wa.me com texto pronto). Deixar a integração com a
  API oficial do WhatsApp como interface plugável (fase 2).

══════════════════════════════════════════════════════════════════
9. IDENTIDADE VISUAL: UNLOCK SYSTEMS (obrigatório seguir)
══════════════════════════════════════════════════════════════════
Marca: "Unlock Systems · A gente destrava seu negócio." · @unlock_systems · Frutal-MG.
Produto: "UNLOCK ESCALA". Logo: cadeado da Unlock (abre e fecha na animação de "Montando…" →
"Tudo certo"). Não mudar as cores do logo, não esticar, não colocar em fundo colorido.

Cores (tokens CSS / Tailwind):
  --bg        #0D0F12   Grafite, fundo principal (tema escuro é o padrão)
  --bg-2      #0F1318
  --surface   #14181E   cards
  --surface-2 #1C2128   caixas, células vazias
  --line      #262C35   bordas e grade fina
  --ink       #F4F4EF   Branco Gelo, texto
  --muted     #A9B0BA   texto secundário
  --dim       #3A4250   bordas de chips
  --lime      #C8F542   Lime Unlock: destaque, botões principais, "✓ Tudo certo", número
                        do máx. por semana, chips ativos. Usar SÓ no que importa.
  --cyan      #5CE1E6   Ciano Sinal: rótulos tech pequenos, linha da previsão do tempo,
                        dados ao vivo
  --danger    #FF5C5C   problemas/violações (não está no kit; usar com parcimônia)
  --paper     #F1F1EC   tema claro opcional (para impressão e PDF)
Cores dos turnos na grade (legíveis no escuro, cada uma com texto escuro):
  turno A (ex.: 12–20) rosa suave #F4A7B9 · turno B (14–22) verde-água #8EE3C8 ·
  turno C (manhã) ciano #5CE1E6 · FOLGA = #2A313B com texto --muted ·
  extra = contorno tracejado lime. A cor do turno é configurável por modelo.

Tipografia (Google Fonts):
  Títulos: Archivo, largura 125% (Expanded), peso 800, TUDO MAIÚSCULO, letter-spacing -0.01em,
           line-height 0.92 (ex.: "SUA ESCALA PRONTA PRA REGRA NOVA.")
  Texto:   Inter 400/500/600
  Rótulos: JetBrains Mono 500, MAIÚSCULO, letter-spacing .16em, 11–12px, com prefixo
           "// " (ex.: "// REGRAS", "// BALCÃO", "// MÁX. POR SEMANA")
  Números da grade e horas: JetBrains Mono (tabular)

Estilo:
  - Fundo grafite com grade fina sutil (linhas --line a 40px), brilho verde suave
    (radial-gradient lime a ~8%) atrás de elementos-chave, "cantos de mira" (cantoneiras em
    L) nos cards principais.
  - Botões em pílula (border-radius 999px), altura 40–58px, rótulo em JetBrains Mono
    maiúsculo; primário = fundo lime com texto #0D0F12; secundário = contorno --dim.
  - Chips de regra: pílula com contorno --dim e ícone; ativo = contorno/realce lime.
  - Cards: --surface, borda 1px --line, raio 16–20px. Nada de sombras pesadas.
  - Microanimações (Framer Motion): a grade se preenchendo célula a célula ao gerar (stagger
    15–25 ms), ⚠ pulsando de leve, ✓ entrando com escala, cadeado abrindo no "Tudo certo",
    números de horas contando. Respeitar prefers-reduced-motion.
  - Visual de tecnologia, limpo, sem exagero de efeitos. Acessível: contraste AA, foco
    visível, navegação por teclado na grade, aria-labels nas células ("Júlia, sábado, 14h às
    22h").
  - Landing page pública (/): hero "A 6X1 ACABOU. SUA ESCALA SE MONTA SOZINHA.", demo
    animada da grade, as 5 regras explicadas com animação de rolagem, seção para padarias,
    sorveterias e pizzarias de Frutal, planos, FAQ sobre a nova lei e CTA "ME CHAMA NO
    WHATSAPP" (constante WHATSAPP configurável em um só lugar).

══════════════════════════════════════════════════════════════════
10. QUALIDADE, SEGURANÇA E LGPD
══════════════════════════════════════════════════════════════════
- RLS testado: o funcionário da empresa A nunca lê dados da empresa B; o funcionário não edita
  a escala.
- Telefone e dados pessoais com consentimento; página de privacidade; exportar e excluir dados
  do funcionário (LGPD).
- audit_log imutável para escala publicada.
- Lighthouse mobile ≥ 90 no app do funcionário. Gerar uma semana com 30 funcionários em < 2 s.
- Tratamento de erro amigável em português, estados vazios bonitos, skeleton loaders.
- Código organizado: /app, /components, /lib/scheduler, /lib/rules, /lib/weather,
  /lib/supabase, /supabase/migrations, /tests. README com setup, deploy na Vercel, como criar
  uma empresa nova e como editar perfis legais.

══════════════════════════════════════════════════════════════════
11. DADOS DE DEMONSTRAÇÃO (seed)
══════════════════════════════════════════════════════════════════
Empresa 1, "Sorveteria do Beto" (Frutal-MG): aberta das 12h às 22h todo dia; turnos 12–20 e
14–22; funcionários Júlia, Caio, Lara, Davi, Nina (CLT 44h) e Beto (dono, cobre só em
emergência); mín. 2 no balcão; regra de calor ≥ 32 °C → +1 no balcão das 14h às 22h; perfil
"Transição 5x2 42h"; uma semana já publicada; um pedido de troca pendente (Júlia ⇄ Caio,
sábado ⇄ quarta).
Empresa 2, "Padaria Demo" (Frutal-MG): aberta das 6h às 20h (domingo das 6h às 12h); turnos
06–14, 12–20 e 06–12 no domingo; funções Balcão (mín. 2, ideal 3 das 6h às 9h e das 17h às
19h), Caixa (mín. 1) e Produção/Forno (mín. 1 a partir das 4h, com um turno 04–12); 8
funcionários, sendo 1 menor aprendiz; demanda "sábado de manhã +1 no balcão".
Login de demo: dono@demo.com / funcionario@demo.com (senha no README).

══════════════════════════════════════════════════════════════════
12. ENTREGA E ORDEM DE CONSTRUÇÃO
══════════════════════════════════════════════════════════════════
1. Setup do projeto, tema Unlock, migrations, RLS e seed.
2. Motor de escala + testes (antes de qualquer tela).
3. Onboarding de 5 regras + tela da escala semanal (gerar, editar, validar, publicar).
4. App do funcionário + pedidos de troca + aprovação.
5. Clima, sugestões e chamar extra.
6. Relatórios, PDF de conformidade, exportações.
7. Notificações push, cron, painel Unlock, landing page.
8. Testes E2E, README, deploy.

Critérios de aceite (todos precisam passar):
☐ Em menos de 5 minutos, um dono novo cadastra a loja e gera a primeira escala sem violações.
☐ Mudar "Máx. por semana" de 42 para 40 refaz a escala sozinha, sem violações, com animação.
☐ Trocar 6x1 por 5x2 reorganiza as folgas e mostra/corrige os problemas.
☐ Um furo de cobertura aparece em vermelho na linha da função, com o tooltip e o "Corrigir".
☐ Uma previsão ≥ 32 °C gera a sugestão de extra; "Chamar extra" convida os disponíveis e o
  primeiro que aceita entra na escala.
☐ O funcionário pede troca de folga no celular, vê a checagem das regras, o dono aprova num
  toque e os dois são avisados.
☐ Uma troca que quebra regra é bloqueada com a explicação em português simples.
☐ O PDF da semana e o relatório de conformidade saem prontos para imprimir.
☐ RLS impede o acesso entre empresas (teste automatizado).
☐ Visual 100% na identidade Unlock (grafite, lime, Archivo Expanded, JetBrains Mono, grade
  fina, pílulas).

Antes de dizer que terminou, rode os testes, gere a escala do seed nos três perfis legais e
mostre o resultado.
```

---

### Observações

- **Lei:** os números (44h → 42h → 40h, 6x1 → 5x2) seguem o que o vídeo mostra. O prompt deixa tudo editável porque a regra muda em etapas. **Confirme os valores e as datas com um contador** antes de vender como "dentro da lei".
- **Marca:** usamos a ideia do vídeo, não a marca nem as cenas do concorrente. Tudo sai com a identidade da Unlock.
- **Para o Reels de venda:** dá pra usar a skill de vídeo animado da Unlock com o mesmo roteiro (papel → caos no WhatsApp → 5 regras → "troca um número"), trocando a sorveteria por uma padaria de Frutal.
