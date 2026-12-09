# PROMPT: "Pede Direto", o delivery próprio da Queiroz Gestão

> Cole tudo abaixo (da linha "Você é..." até o fim) no Claude Code, Lovable, Bolt, v0 ou no dev que for construir.
> Nome do produto é sugestão: troque "Pede Direto" se quiser. A marca mãe é sempre **Queiroz Gestão**.

> **Decisão atual (v1): sem API paga do WhatsApp.** Enquanto não houver clientes pagando, tudo que é WhatsApp usa links `wa.me` (grátis): o sistema monta a mensagem e o dono toca para enviar. A IA atendente (3.3) e os disparos automáticos (3.4 e 3.7, camada 2) ficam para quando a receita pagar a API.

---

Você é um time sênior: arquiteto de software, dev full-stack, designer de produto e estrategista de growth para pequenos restaurantes brasileiros. Vai construir do zero um SaaS **multi-loja** chamado **Pede Direto**, da **Queiroz Gestão** (Frutal-MG). Não pule nenhuma seção. Quando algo estiver ambíguo, escolha a opção mais simples para o dono do restaurante e anote a decisão no `DECISOES.md`.

## 1. O problema e a promessa

Pizzarias, hamburguerias, açaís e marmitarias pagam de **12% a 27% de taxa por pedido** ao iFood, mais mensalidade e taxa de pagamento online. Pior: o iFood fica com o cliente. O restaurante não tem o nome, o telefone, nem o histórico de quem compra dele.

**Promessa do Pede Direto:** "O iFood te apresenta o cliente. O Pede Direto faz ele voltar a pedir direto com você, sem taxa por pedido."

Não é para brigar com o iFood. É um **desmame**: o iFood continua como vitrine para cliente novo, e todo cliente que já comprou passa a pedir pelo canal próprio (cardápio próprio + WhatsApp).

**O sistema tem que se pagar sozinho e mostrar isso na tela.** Todo o produto gira em torno de um número: **"Quanto você deixou de pagar ao iFood este mês"**. Esse número aparece no topo do painel, no resumo semanal pelo WhatsApp e no relatório mensal.

## 2. Público e uso

- **Dono do restaurante:** 30 a 55 anos, usa o celular para tudo, não tem paciência para sistema complicado. Tudo tem que funcionar no celular primeiro.
- **Atendente/caixa:** recebe e imprime pedido, muda status.
- **Entregador:** vê a rota e marca como entregue.
- **Cliente final:** pede pelo celular, em 4G fraco, em celular Android barato. Não quer baixar app nem criar senha.
- **Queiroz Gestão (super admin):** cadastra lojas, cobra mensalidade, vê métricas de todas as lojas.

## 3. Os 9 módulos (todos obrigatórios)

### 3.1 Cardápio digital próprio (vitrine da loja)
- URL própria: `pededireto.app/nomedaloja` e opção de domínio próprio (`pedir.pizzariadobeto.com.br`).
- **Sem login e sem senha.** O cliente digita só nome e WhatsApp no checkout. No segundo pedido o sistema reconhece pelo telefone (código de 4 dígitos por WhatsApp) e preenche endereço e último pedido.
- Categorias, fotos, descrição, preço, **adicionais e variações** (tamanho, borda, meia a meia com regra de preço: maior valor ou média, configurável), observação por item, item esgotado (some ou aparece "esgotado hoje").
- Horário de funcionamento com fechamento automático e "pedido agendado".
- **Taxa de entrega por bairro ou por raio em km** (Google Maps/Mapbox), pedido mínimo, retirada no balcão, consumo no local (QR da mesa).
- Botão **"Pedir de novo"** em destaque para quem já comprou.
- Cupons: valor fixo, %, frete grátis, primeiro pedido direto, uso único por telefone.
- Pagamento: **Pix automático** (QR e copia-e-cola com confirmação sozinha), cartão online, e "pagar na entrega" (dinheiro com troco / maquininha).
- Tempo de carga: menos de 2 segundos em 4G. Imagens em WebP/AVIF, lazy load, PWA (pode "adicionar à tela inicial").
- Cada loja usa **a própria logo e cor principal**. Rodapé discreto: "Feito com Pede Direto · Queiroz Gestão".

### 3.2 Desmame do iFood (a máquina de migrar cliente)
Este é o coração do produto. Implementar todas as peças:
1. **Gerador de "panfleto da sacola"**: o sistema gera um PDF A6 pronto para imprimir, com QR Code único da loja e cupom ("Na próxima, peça direto e ganhe borda recheada"). Vai dentro de toda sacola do iFood.
2. **QR com origem rastreada**: cada QR leva `?origem=sacola-ifood`. O painel mostra quantos clientes vieram de cada origem (sacola, Instagram, mesa, indicação, Google).
3. **Primeira mensagem automática**: quando o cliente escaneia o QR, cai no WhatsApp da loja com texto pronto ("Oi! Vim pelo QR da caixa"). A IA responde, entrega o cupom e já salva o contato no CRM.
4. **Contador do desmame** no painel: "Pedidos diretos este mês: 214 · Se fossem pelo iFood, você pagaria R$ 1.733 de taxa". A % da taxa do iFood é configurada pelo dono (padrão 27%).
5. **Meta de desmame**: barra de progresso "30% dos seus pedidos já vêm direto. Meta: 50%".
6. **Lançamento manual de pedido iFood** (opcional, só valor e data) para o sistema calcular a proporção iFood × direto. Não integrar com a API do iFood na v1.

### 3.3 Atendente de IA no WhatsApp (24h)
- Usar a **API oficial do WhatsApp (Meta Cloud API)**, número da própria loja. **Nunca** bibliotecas não oficiais (risco de banimento do número).
- A IA (Claude API: `claude-haiku-5-5` para conversa, `claude-sonnet-5-5` para casos difíceis) responde dúvidas do cardápio com base nos dados reais da loja: ingredientes, preço, tempo de entrega, taxa do bairro, horário.
- Monta o pedido na conversa e manda o **link do carrinho já preenchido** para o cliente só confirmar e pagar. Pedido entra no painel igual a qualquer outro.
- Aguenta **50+ conversas ao mesmo tempo** (fila em background, nunca trava).
- **Memória do cliente:** guarda preferências ("sem cebola", "sempre calabresa com borda de catupiry", "mora no apto 302, interfone quebrado").
- Botão **"Assumir conversa"** para um humano entrar a qualquer momento. A IA para de responder naquela conversa até o humano devolver.
- Regras rígidas: nunca inventa preço, nunca dá desconto que não existe, nunca promete tempo fora do configurado. Na dúvida, chama humano.
- Pausa automática fora do horário com mensagem: "Estamos fechados, abrimos às 18h. Quer deixar agendado?"

### 3.4 Pedido recorrente inteligente (o "Rafael, calabresa de novo?")
- O sistema aprende o **padrão de cada cliente** (dia da semana, horário, pedido de sempre).
- Na sexta às 18h (ou no horário em que ele costuma pedir), manda pelo WhatsApp: "Calabresa com borda de catupiry de novo, Rafael? 🍕" com botão **"Pedido feito"**: **1 toque e o pedido entra**, com pagamento escolhido antes (Pix na hora ou pagar na entrega).
- Só manda para quem deu consentimento (opt-in) e no máximo 1 lembrete por semana por cliente. Botão "parar de receber" em toda mensagem.
- Painel mostra: "Pedidos vindos de lembrete este mês: 63 · R$ 3.402".

### 3.5 Avaliação no Google depois do pedido
- 40 minutos depois do status "entregue" (configurável), mensagem no WhatsApp: "Chegou tudo certinho? Dá uma nota de 1 a 5".
- **Todos** recebem o link direto "escrever avaliação" do Perfil da Empresa no Google (link com o Place ID).
- Quem deu nota 1 a 3 recebe também: "Poxa, conta pra gente o que aconteceu?" e a reclamação vai para o painel como alerta para o dono resolver.
- **Regra de compliance:** não dar cupom ou brinde em troca de avaliação e não esconder o link do Google de quem deu nota baixa (a política do Google proíbe avaliação incentivada e filtrada). O cupom pode ser dado como pedido de desculpa por problema, nunca condicionado à avaliação.
- Painel: nota média interna, quantos clicaram no link do Google, evolução de avaliações por mês.

### 3.6 Cartão fidelidade digital
- Sem app, sem cartão de papel: o cliente é identificado pelo telefone.
- Dono escolhe o modelo: **selos** ("10 pedidos = 1 pizza grande") ou **cashback** ("5% volta como crédito para o próximo pedido direto"). Só vale em pedido direto, nunca no iFood (isso é o incentivo do desmame).
- Cartão visual bonito na página do cliente e no WhatsApp: "Faltam 2 selos para sua pizza grátis 🍕".
- Validade configurável dos selos/crédito. Aviso automático "seu crédito de R$ 12 vence em 5 dias".
- Aniversário: mensagem + mimo configurável no mês do aniversário.

### 3.7 Canal de promoções no WhatsApp
Implementar em duas camadas:
1. **Canal/Comunidade do WhatsApp da loja** (público, de graça): o sistema gera o post da promoção (texto + imagem com a cor da loja) e o dono publica com 1 toque (abre o WhatsApp com tudo pronto). Link do canal aparece no cardápio, no panfleto da sacola e no pós-pedido.
2. **Disparo segmentado pela API oficial** (só para quem deu opt-in, com modelo de mensagem aprovado pela Meta):
   - Segmentos prontos: "não pede há 30 dias", "pede toda semana", "só comprou pelo iFood/sacola", "aniversariantes", "gastou mais de R$ 300", "bairro X".
   - Promoções prontas para 1 toque: "terça da pizza em dobro", "quarta do frete grátis", "dia chuvoso" (o dono aciona quando chove).
   - **Mostrar o custo antes de enviar** ("Vai custar cerca de R$ 18,40 para 230 pessoas") e o **resultado depois** ("Gerou 31 pedidos · R$ 1.674 · retorno de 91x").
   - Limite de frequência por cliente para não virar spam.

### 3.8 Painel do dono (celular primeiro)
- **Topo fixo:** "Você deixou de pagar R$ X ao iFood este mês" (laranja, em destaque, com brilho).
- Indicadores: faturamento do dia/mês, pedidos, ticket médio, % de pedidos diretos, clientes novos × que voltaram, nota média.
- **Pedidos em tempo real** (som de alerta, notificação push, quadro tipo kanban: Novo → Em preparo → Saiu para entrega → Entregue). Impressão automática na impressora térmica (ESC/POS via navegador ou app ponte).
- **Tela da cozinha (KDS)** opcional, em tablet.
- **CRM:** lista de clientes com telefone, total gasto, último pedido, pedido favorito, origem, selos. Exportar CSV. Isso é o que o iFood nunca te dá.
- **Clientes sumindo:** lista de quem pedia toda semana e parou há 21+ dias, com botão "mandar cupom de volta".
- **Entregadores:** cadastro, atribuir pedido, link de rota no Google Maps/Waze, acerto do dia (quantas entregas × valor por entrega).
- **Financeiro simples:** entradas por forma de pagamento, fechamento de caixa do dia.
- **Resumo semanal no WhatsApp do dono** toda segunda 9h: faturamento, pedidos diretos, economia × iFood, top 3 produtos, clientes sumindo.
- Gerenciar cardápio pelo celular (foto direto da câmera, liga/desliga item em 1 toque).

### 3.9 Super admin da Queiroz Gestão + cobrança
- Cadastro de loja em até 10 minutos (assistente passo a passo: logo, cor, cardápio, bairros, Pix, WhatsApp).
- **Importar cardápio** colando texto ou foto do cardápio (a IA lê e monta categorias, itens e preços para revisão).
- Cobrança recorrente automática (Asaas ou Mercado Pago): Pix/boleto/cartão, aviso de atraso, bloqueio suave após 10 dias (cardápio continua no ar, painel mostra aviso).
- Métricas de todas as lojas: MRR, lojas ativas, churn, economia total gerada para os clientes (argumento de venda).
- Personificar loja ("entrar como") para dar suporte.

## 4. Modelo de negócio (o sistema se paga)

O dono troca **taxa por pedido** por **mensalidade fixa**. Quanto mais vende, mais ganha.

| Plano | Preço sugerido | O que tem |
|---|---|---|
| **Essencial** | R$ 197/mês | Cardápio próprio, Pix automático, painel, CRM, fidelidade, avaliação Google, panfleto do desmame |
| **Pro** (o que mais vende) | R$ 347/mês | Tudo do Essencial + IA no WhatsApp 24h, pedido recorrente, disparos segmentados, resumo semanal |
| **Rede** | R$ 597/mês | Tudo do Pro + até 3 unidades, KDS, domínio próprio, relatório mensal com consultoria da Queiroz |

- Implantação: R$ 497 (inclui cadastro do cardápio, fotos básicas, 500 panfletos da sacola e treinamento). Pode ser parcelado ou isento no plano anual.
- **Nenhuma taxa por pedido.** Mensagens de disparo pela API da Meta são repassadas a preço de custo e mostradas antes do envio.
- **Garantia do desmame:** se em 90 dias a economia mostrada no painel não pagar a mensalidade, o próximo mês é grátis. (Isso só é possível porque o sistema mede a economia.)
- **Calculadora na página de vendas:** o dono digita quanto vende por mês no iFood e a taxa dele. Exemplo que deve aparecer: "R$ 30.000/mês no iFood × 27% = R$ 8.100 de taxa. Migrando só 30% dos pedidos: **R$ 2.430 por mês ficam com você**. O plano Pro custa R$ 347. Sobra R$ 2.083."
- **Indicação:** loja que indica outra ganha 1 mês grátis.
- Todos os preços ficam em configuração (tabela `planos`), nada fixo no código.

## 5. Identidade visual (Queiroz Gestão, obrigatório)

**Onde usar:** página de vendas, painel do dono, super admin, e-mails, mensagens do sistema, panfleto (moldura) e PDFs. A vitrine de cada restaurante usa a logo e a cor do restaurante, mas mantém a mesma tipografia, espaçamentos, cantos e componentes.

**Cores**
```
--qz-laranja:#FF6A3D       principal: botões, destaques, números que sobem (10% da tela)
--qz-laranja-fundo:#D9531F pressionado, laranja sobre creme
--qz-laranja-claro:#FFA27F hover de gráfico, detalhes
--qz-grafite:#0E1116       fundo base (60% da tela), texto sobre claro
--qz-creme:#F4EFE6         fundo claro (30% da tela), texto sobre escuro
--qz-branco:#FFFBF5
neutros: #161A21 #20252E #2E3440 #5B6372 #8C93A0 #C9C3B8 #E7E1D6
avisos (sempre com palavra ou ícone junto): ok #2BB673 · atenção #F5B83D · erro #E5484D · info #4C9AFF
```
- Texto sobre laranja é **sempre grafite**, nunca branco.
- **Um botão laranja por tela.** Hover: sobe 2px e ganha brilho `0 14px 40px rgba(255,106,61,.28)`.
- Painel e sistema em **fundo grafite**. Página de vendas alterna seções grafite e creme.

**Tipografia:** Plus Jakarta Sans (Google Fonts), pesos 400 a 800, fallback Arial. Display 72/800/-4%, H1 48/800/-3%, H2 32/700/-2%, H3 20/700, texto 16/400/155%, pequeno 14/500, rótulo 12/700 maiúsculas espaçadas, números 28/800 com `font-variant-numeric: tabular-nums`.

**Espaço e forma:** múltiplos de 4px (4, 8, 12, 16, 24, 32, 48, 64, 96). Cantos: campo 8px, botão 12px, card 18px, bloco 28px, selo 27%. Sombra `0 12px 32px rgba(0,0,0,.35)`. Animação 180ms nos botões, 400ms `cubic-bezier(.2,.8,.2,1)` nas entradas.

**Logo:** Selo "qz" (quadrado arredondado laranja) + "Queiroz" com **Q maiúsculo** e "GESTÃO" embaixo, espaçado. Mínimo 120px (logo completa) ou 24px (só o selo). Não esticar, não girar, não trocar cor, não pôr sombra, não pôr em fundo poluído. Peça os arquivos SVG ao dono do projeto: `logo-fundo-escuro.svg`, `logo-fundo-claro.svg`, `icone-laranja.svg`, `icone-escuro.svg`.

**Ícones:** lineares, traço 2px, pontas redondas, grid 24px (estilo Lucide). Creme ou grafite; laranja quando ativos; grafite quando dentro de quadrado laranja.

**Elementos gráficos da marca:** grade de pontos no fundo das seções escuras; brilho laranja radial atrás do número principal (um por tela); chips flutuantes ("+R$ 1.240 hoje", "Novo pedido · agora") em volta do celular na página de vendas; faixas cruzadas correndo devagar ("SEM TAXA POR PEDIDO · CLIENTE É SEU · PIX NA HORA ·"); grifo de marca-texto laranja em **uma palavra por título** (a que traz o ganho).

**Tom de voz:** fala como dono de comércio fala. Direto, próximo, com número no meio. Proibido: "solução inovadora", "dashboard", "engajamento", "leads", inglês desnecessário.
- Sim: "Você deixou de pagar R$ 2.430 ao iFood." / Não: "Otimize seus custos operacionais."
- Sim: "O cliente volta porque ganhou um selo." / Não: "Aumente a retenção."
- Sim: "Chama no WhatsApp que a gente explica." / Não: "Agende uma call."

Promessa da marca nos rodapés e e-mails: **"Seu negócio em boas mãos."**

## 6. Página de vendas (landing da Queiroz)
Seções nesta ordem:
1. **Hero:** "Pare de dar **27%** de cada pizza pro aplicativo." + celular com o painel mostrando a economia + botão laranja "Calcular minha economia" + botão WhatsApp verde.
2. **A conta:** calculadora interativa (seção 4).
3. **Como funciona o desmame** em 4 passos: panfleto na sacola → cliente escaneia → pede direto no WhatsApp/cardápio → volta toda semana com o lembrete e a fidelidade.
4. **Os diferenciais** com mini animações: IA no WhatsApp, "calabresa de novo?", avaliação no Google, fidelidade, canal de promoções.
5. **Comparativo:** iFood × Pede Direto (taxa, dono do cliente, dados, promoções, quando recebe o dinheiro).
6. **Planos** + garantia do desmame.
7. **Perguntas frequentes:** "Preciso sair do iFood?" (não), "Preciso entender de tecnologia?" (não), "E se a internet cair?", "O número do WhatsApp continua o meu?", "Quanto tempo para ficar pronto?" (até 7 dias).
8. **Chamada final** em bloco laranja: "Bora fazer o cliente pedir direto com você?" + WhatsApp (34) 99777-2264.

Ritmo visual estilo Reels: seções que aparecem com rolagem suave, números contando de 0 até o valor, mas sem exagero e respeitando `prefers-reduced-motion`.

## 7. Stack técnica
- **Front e back:** Next.js (App Router) + TypeScript + Tailwind (tokens da seção 5 no `tailwind.config` e em CSS variables) + shadcn/ui customizado com a marca.
- **Banco, login e tempo real:** Supabase (Postgres, Auth por telefone/OTP, Realtime para pedidos, Storage para fotos, Edge Functions).
- **Multi-loja:** coluna `loja_id` em toda tabela + **Row Level Security** no Supabase. Nenhuma loja enxerga dado de outra, testar isso.
- **Fila e agendamento:** lembretes, avaliação pós-pedido e disparos rodando em fila (Supabase cron + Edge Functions, ou Inngest/Trigger.dev). Nada pesado dentro da requisição do usuário.
- **WhatsApp:** Meta WhatsApp Cloud API (webhooks, templates aprovados, opt-in registrado).
- **IA:** Claude API (Anthropic). Prompt da IA de atendimento montado com o cardápio e as regras da loja a cada conversa; ferramenta (tool use) para consultar cardápio, calcular frete e montar carrinho. Logar todas as conversas.
- **Pagamentos:** Pix e cartão por Mercado Pago ou Asaas (escolher um e deixar o provedor atrás de uma interface para trocar depois). Webhook confirma pagamento e muda o status sozinho. Assinatura das lojas pelo mesmo provedor.
- **Mapas:** Google Maps Platform ou Mapbox (endereço, raio de entrega).
- **Deploy:** Vercel. Domínio próprio por loja via Vercel Domains API.
- **Monitoramento:** Sentry (erros) e log de webhooks.

## 8. Banco de dados (mínimo)
`lojas`, `usuarios_loja` (papel: dono, atendente, entregador), `planos`, `assinaturas`, `categorias`, `produtos`, `variacoes`, `adicionais`, `bairros_entrega`, `clientes` (telefone único por loja, nome, aniversário, opt_in_marketing com data, origem, preferências em JSON), `enderecos`, `pedidos` (origem, canal, status, forma de pagamento, valores, taxa_ifood_evitada calculada), `itens_pedido`, `pagamentos`, `cupons`, `uso_cupons`, `fidelidade_config`, `fidelidade_movimentos`, `avaliacoes`, `conversas_whatsapp`, `mensagens_whatsapp`, `campanhas`, `envios_campanha`, `lembretes_recorrentes`, `entregadores`, `entregas`, `pedidos_ifood_manuais`, `eventos` (auditoria).

## 9. Regras de negócio que não podem falhar
- Preço do pedido é sempre recalculado no servidor (nunca confiar no valor que vem do navegador).
- Pedido só muda para "pago" por webhook do provedor de pagamento, nunca pelo front.
- Cupom e fidelidade não acumulam se o dono não permitir.
- Loja fechada não recebe pedido (só agendado).
- Mensagem de marketing só para quem tem `opt_in_marketing = true`. Mensagem de serviço (status do pedido) pode ir para todos que pediram.
- Todo envio de WhatsApp respeita limite por cliente e tem "parar de receber".

## 10. LGPD e segurança
- Checkbox de consentimento separado para promoções no checkout (desmarcado por padrão).
- Página de política de privacidade por loja (gerada automaticamente com os dados da loja).
- Cliente pode pedir exclusão dos dados pelo WhatsApp ("apagar meus dados") e o sistema atende.
- Senhas e chaves só em variáveis de ambiente. Rate limit no login por OTP e nos webhooks. Validar assinatura dos webhooks da Meta e do provedor de pagamento.

## 11. Acessibilidade e performance
- Contraste AA em tudo, alvos de toque com 44px, foco visível em laranja.
- Lighthouse acima de 90 no celular na vitrine da loja.
- Funciona bem em tela de 360px.
- Estados de carregando (esqueleto), vazio (com ação sugerida) e erro (com "tente de novo") em todas as telas.

## 12. Entregas em fases
1. **Fase 1 (MVP, vende já):** vitrine + carrinho + Pix automático + painel de pedidos em tempo real + impressão + CRM + contador de economia × iFood + panfleto do desmame com QR rastreado + cobrança da assinatura.
2. **Fase 2:** fidelidade + avaliação Google pós-pedido + resumo semanal no WhatsApp + canal de promoções (camada 1).
3. **Fase 3:** IA no WhatsApp + pedido recorrente com 1 toque + disparos segmentados com custo e retorno + clientes sumindo.
4. **Fase 4:** KDS, entregadores, multiunidade, domínio próprio, importação de cardápio por foto.

Ao fim de cada fase: testes automatizados das regras da seção 9 (incluindo isolamento entre lojas), dados de exemplo de uma pizzaria fictícia ("Pizzaria do Beto") e um `README.md` em português simples explicando como cadastrar uma loja nova.

## 13. Critérios de pronto
- Um dono consegue cadastrar a loja, montar o cardápio e receber o primeiro pedido Pix em menos de 30 minutos, só pelo celular.
- Um cliente faz o primeiro pedido em menos de 60 segundos e o segundo em menos de 15 (botão "pedir de novo").
- O painel mostra corretamente quanto a loja deixou de pagar ao iFood.
- Nenhuma loja vê dado de outra.
- Todas as telas seguem a identidade da seção 5.

## 14. Cardápio: simples ou animado (decisão já tomada)
O **fluxo de pedido é simples e rápido**: lista com foto, nome, preço e botão de adicionar. Animação não pode atrasar o pedido.
O "uau" fica em dois lugares controlados:
- **Destaques 3D/animados:** o dono pode marcar até 5 carros-chefe com vídeo curto em loop (MP4/WebM leve, estilo Reels, gravado no celular) ou modelo 3D (`<model-viewer>`, GLB até 2 MB, carregado só quando o item entra na tela). Aparecem num carrossel no topo do cardápio. Se a internet estiver lenta ou o celular for fraco, mostra a foto.
- **Conteúdo de Instagram/Reels:** o sistema gera o vídeo/post do item em destaque para o dono postar, levando de volta para o cardápio com `?origem=instagram`.
Medir: taxa de conversão do cardápio com e sem destaques animados (teste A/B simples por loja).
