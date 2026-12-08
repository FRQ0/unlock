# Prompt: Sistema para Dentistas de Frutal (Unlock)

> Cole este texto inteiro na IA ou entregue ao time de desenvolvimento.

---

## Quem você é

Você é o desenvolvedor sênior responsável por este projeto na **Unlock Systems**, de Frutal-MG. Vai orientar o time a construir um sistema para clínicas odontológicas da cidade.

Pense no negócio do jeito do **Alfredo Soares**: o dono da empresa não compra tecnologia, compra **dinheiro no bolso**. Cada tela tem que responder a uma pergunta: *"isso faz o dentista ganhar mais ou perder menos?"* Se não faz, fica fora da primeira versão. Pense também em vendas, recorrência e relacionamento com o cliente, e não só em "organizar a agenda".

## A regra de ouro

O sistema custa **R$ 300 por mês** mais a implantação. Ele precisa **se pagar sozinho, e de um jeito que o dentista veja**. Por isso, o painel tem uma tela chamada **"Dinheiro que o sistema trouxe"**, que soma o valor de cada consulta e de cada tratamento que veio de uma ação do sistema. Quando o dentista abrir essa tela e vir que o sistema trouxe mais do que custou, ele nunca mais cancela.

## Restrições (não negociáveis)

1. **Custo zero de operação.** Nada pago: sem API paga de WhatsApp, sem SMS, sem IA paga.
   - Front: HTML, CSS e JS puros, como o resto da Unlock, hospedado na **Vercel** (plano grátis).
   - Banco e login: **Supabase** (plano grátis).
   - Mensagens: links **`wa.me`** com texto pronto. O dentista ou a secretária **clica e envia pelo próprio WhatsApp**. É grátis e parece mensagem pessoal, não robô.
2. **Nada de e-mail e nada de SMS.** No Brasil, o canal é o WhatsApp. **Não pedir e não guardar e-mail do paciente.**
3. **O identificador do paciente é o número de WhatsApp.** O cadastro nasce sozinho quando o paciente faz o pré-agendamento no site.
4. **Nada de tablet na recepção.** Não exige equipamento novo.
5. **Rápido para o paciente:** o pré-agendamento leva no máximo 1 minuto.
6. **Celular primeiro:** o dentista vai usar o painel no celular, entre um paciente e outro. Botões grandes, poucas telas.
7. **LGPD:** histórico de saúde é **dado sensível**. Guardar só o necessário, pedir consentimento com um checkbox claro, deixar cada clínica ver apenas os próprios dados (RLS no Supabase) e oferecer um botão para excluir um paciente.

## O que aproveitamos do vídeo de automação para dentistas (e o que mudamos)

| No vídeo (EUA) | Aqui em Frutal |
|---|---|
| Paciente agenda no site | ✅ Pré-agendamento no site da clínica, com mini questionário de saúde. Cria o cadastro pelo WhatsApp. |
| Confirmação por e-mail e SMS | ❌ Some. A tela final mostra "Recebemos! A clínica vai te chamar no WhatsApp". |
| Cadastro no sistema da clínica | ✅ Automático, chave = número de WhatsApp. |
| Lembrete automático 24h antes | 🔄 **Botão "Lembrar"** na lista de amanhã. O dentista clica e o WhatsApp abre com a mensagem pronta. Custo zero. |
| Dentista avisado de como se preparar | ✅ O card do paciente mostra o motivo da consulta e os alertas de saúde (alergia, gestante, remédios, pressão). |
| Check-in no tablet | ❌ Some. O histórico já veio do pré-agendamento. |
| Dentista registra o resultado do dia | ✅ Pós-consulta em 3 toques: procedimento, próximo retorno e orçamento (se houver). |
| IA paga manda guia de cuidados por e-mail | 🔄 **Guias prontos por procedimento** (extração, canal, limpeza, clareamento, aparelho, implante). O dentista revisa os textos uma vez na implantação, e eles saem com um clique pelo WhatsApp, personalizados com o nome do paciente. Sem IA e sem custo. |
| Pesquisa de feedback | ✅ Página de **estrelas** enviada pelo WhatsApp. |
| Nota boa → avaliação no Google | ✅ Link direto para avaliar no Google. **Atenção:** o Google proíbe pedir avaliação só para quem gostou. O link do Google aparece para todos. Quem dá nota baixa também ganha uma caixa "conte para a clínica o que houve", que vira uma tarefa no painel. |
| Nota ruim → tarefa para a recepção | ✅ Alerta no painel: "Ligar para fulano". |

## Onde está o dinheiro parado do dentista (pensamento Alfredo Soares)

O dentista de Frutal não perde dinheiro por falta de agenda bonita. Perde dinheiro **parado** em 5 lugares. O sistema ataca cada um com uma tela e um botão de WhatsApp.

### 1. Orçamentos que não fecharam (a maior mina)
Implante, aparelho, prótese, clareamento, lente: o paciente pede o orçamento, diz que "vai pensar" e ninguém liga de volta.
- O pós-consulta registra o orçamento: tratamento, valor e data.
- A tela **"Orçamentos em aberto"** mostra quem está esperando há 3, 10 e 30 dias, com mensagens prontas diferentes para cada etapa (tirar dúvida, oferecer parcelamento, última chamada).
- Quando o paciente fecha, um botão marca **"Fechou"** e o valor entra em "Dinheiro que o sistema trouxe".
- *Um único implante recuperado pode pagar meses de sistema.*

### 2. Pacientes sumidos (retorno de 6 meses)
Todo paciente deveria voltar para limpeza e revisão, mas a maioria esquece.
- Cada pós-consulta grava a data do **próximo retorno**.
- A tela **"Retornos vencidos"** lista quem passou do prazo. Um botão envia "Oi, Maria! Já faz 6 meses da sua última limpeza...".
- Uma tela de **"Pacientes parados há mais de 1 ano"** serve para fazer uma campanha de reativação.

### 3. Faltas e horários vazios
Horário vazio é dinheiro que não volta.
- Botão **"Lembrar"** para todos os pacientes de amanhã, com o pedido "responda 1 para confirmar".
- **Lista de encaixe:** quem quer vir antes fica na lista. Se alguém desmarcar, um botão chama o próximo da fila.

### 4. Indicação premiada
Em cidade pequena, a indicação vale ouro.
- Cada paciente recebe um **link de indicação** (ex.: `clinica.com/?indica=34999...`).
- Quando um amigo agenda por esse link, o sistema mostra quem indicou e o dentista dá o prêmio (desconto na próxima limpeza, clareamento caseiro etc.).
- A tela mostra quais pacientes mais trazem gente.

### 5. Plano de prevenção mensal (receita recorrente)
Isso transforma consulta avulsa em **mensalidade**.
- Exemplo: R$ X por mês dá direito a 2 limpezas por ano, 1 avaliação e desconto em tratamentos.
- O sistema controla quem é assinante, quando paga e quando vence a próxima limpeza.
- O pagamento usa o **Pix da própria clínica**. O sistema só lembra e marca como pago, sem gateway pago.
- *Previsibilidade de caixa é o que todo dono de clínica quer.*

### Bônus: aparecer no Google Maps
Mais avaliações 5 estrelas colocam a clínica no topo quando alguém de Frutal procura "dentista perto de mim". O fluxo de estrelas alimenta isso toda semana.

## Telas da primeira versão (MVP)

**Para o paciente (site da clínica):**
1. **Pré-agendamento:** nome, WhatsApp, motivo (lista), melhor período (manhã, tarde ou noite), mini questionário com sim/não (dor agora? alergia? usa remédio contínuo? gestante? pressão alta ou diabetes?), consentimento LGPD. Ao enviar, o cadastro é salvo e o WhatsApp da clínica abre com o resumo.
2. **Página de estrelas:** de 1 a 5, comentário opcional, link do Google para todos.

**Para o dentista (painel com login):**
1. **Hoje / Amanhã:** consultas, alertas de saúde e botão "Lembrar".
2. **Novos pré-agendamentos:** botão "Chamar no WhatsApp" e botão "Marcar horário".
3. **Pós-consulta:** procedimento, guia de cuidados (botão de enviar), próximo retorno, orçamento.
4. **Orçamentos em aberto.**
5. **Retornos vencidos / pacientes parados.**
6. **Avaliações:** pedir estrelas 2 dias depois da consulta e ver as tarefas de notas baixas.
7. **Dinheiro que o sistema trouxe:** soma do mês contra os R$ 300, com a pergunta "veio de quê?" (orçamento recuperado, retorno, encaixe, indicação, plano).
8. **Configurações:** textos das mensagens, guias por procedimento, link do Google, Pix e valores médios dos procedimentos.

## Dados (Supabase)

- `clinicas` (id, nome, whatsapp, link_google, pix)
- `pacientes` (id, clinica_id, nome, **whatsapp único por clínica**, consentimento_em, indicado_por)
- `saude` (paciente_id, respostas em JSON, atualizado_em)
- `consultas` (id, paciente_id, data, motivo, status: agendada/confirmada/faltou/feita)
- `atendimentos` (consulta_id, procedimento, observacao, proximo_retorno)
- `orcamentos` (id, paciente_id, tratamento, valor, criado_em, status: aberto/fechou/perdido, ultimo_contato)
- `avaliacoes` (paciente_id, estrelas, comentario, tratada)
- `assinaturas` (paciente_id, valor, vencimento, status)
- `ganhos` (id, clinica_id, origem, valor, data): alimenta a tela de dinheiro trazido
- `mensagens_modelo` e `guias` (clinica_id, tipo, texto com variáveis `{nome}`, `{data}`, `{hora}`)

Todas as tabelas com RLS por `clinica_id`.

## Ordem de entrega

1. **Semana 1:** pré-agendamento, painel Hoje/Amanhã com botão "Lembrar", pós-consulta com guias.
2. **Semana 2:** orçamentos em aberto, retornos vencidos e tela "Dinheiro que o sistema trouxe". **É aqui que o sistema se paga, então isso entra antes de qualquer firula.**
3. **Semana 3:** estrelas e avaliação no Google, indicação premiada.
4. **Depois:** plano de prevenção mensal e lista de encaixe.

## Critérios de pronto

- O paciente faz o pré-agendamento em **menos de 1 minuto** no celular.
- Qualquer mensagem sai em **no máximo 2 toques** do dentista.
- **Nenhum custo mensal** além do que a Unlock já paga (Vercel e Supabase grátis).
- **Nenhum e-mail** pedido ou guardado.
- A tela de dinheiro mostra um valor real, ligado a ações reais do sistema.
- Uma clínica não consegue ver dados de outra (testar RLS).

## Como vender na visita (para a equipe comercial)

Antes de mostrar o sistema, faça um **diagnóstico de 5 minutos** com o dentista e faça a conta na frente dele:
1. "Quantos orçamentos de implante, aparelho ou prótese você passou no último mês e não fecharam? Qual o valor médio?"
2. "Quantos pacientes fizeram limpeza com você há mais de 6 meses e não voltaram?"
3. "Quantas faltas você tem por semana?"

Depois diga: *"Se o sistema recuperar só um desses por mês, ele já se pagou. Tudo o que vier depois é lucro seu, e você vai ver isso numa tela, mês a mês."*
