# Sistema para Dentistas · Queiroz Gestão

Sistema para clínicas odontológicas de Frutal-MG, feito a partir do prompt `ferramentas/prompts/sistema-dentista-frutal.md`.

**Custo de operação: zero.** HTML, CSS e JS puros na Vercel (grátis), banco no Supabase (grátis) e mensagens por link do WhatsApp: o dentista toca no botão e envia pelo próprio WhatsApp. Não usa SMS, não usa e-mail do paciente e não usa IA paga.

## O que tem

| Arquivo | Para quem | O que faz |
|---|---|---|
| `index.html` | Paciente | Site da clínica com pré-agendamento em 1 minuto: nome, WhatsApp, motivo, período, 6 perguntas de saúde e autorização (LGPD). O cadastro nasce sozinho, com o WhatsApp como chave. Aceita link de indicação (`?indica=`). |
| `avaliar.html` | Paciente | Página de 1 a 5 estrelas. O link do Google aparece para todos (regra do Google). Nota de 3 ou menos vira tarefa no painel. |
| `painel.html` | Dentista | O painel. Veja abaixo. |
| `supabase/schema.sql` | Programador | Tabelas, segurança por clínica e as funções públicas do site. |

### Telas do painel
- **Início:** "O sistema trouxe" no mês, contra os R$ 300, e uma fila de **Para fazer agora**. Cada item tem um botão que abre o WhatsApp com a mensagem pronta.
- **Agenda:** hoje, amanhã (botão **Lembrar**) e próximos 7 dias. **Atender** abre o pós-consulta em 3 toques: procedimento, próximo retorno e orçamento. Ao salvar, o guia de cuidados sai pelo WhatsApp.
- **Orçamentos:** mensagem 1 no 3º dia, mensagem 2 no 10º, mensagem 3 no 30º. **Fechou** soma no dinheiro trazido, mas só se o fechamento veio depois de uma mensagem do sistema.
- **Retornos:** retorno vencido, vence em 30 dias, sumidos há mais de 1 ano.
- **Avaliações:** pedir 2 dias depois do atendimento, notas baixas e recebidas.
- **Pacientes:** ficha com saúde, histórico, orçamentos e o botão **Apagar dados** (LGPD).
- **Indicação e plano:** ranking de indicação, lista de encaixe e plano mensal com cobrança pelo Pix da clínica.
- **Dinheiro trazido:** total do mês, de onde veio, últimos 6 meses e "ainda dá para buscar".
- **Ajustes:** dados da clínica, valores dos procedimentos, guias de cuidados e textos das mensagens.

### O que conta como "dinheiro trazido"
Só entram valores ligados a uma ação do sistema:
- orçamento que fechou depois de uma mensagem;
- consulta marcada a partir de um retorno, de um paciente sumido, de um encaixe, de uma indicação ou do pré-agendamento do site (vale o valor do procedimento feito);
- mensalidade do plano marcada como paga.

Consultas comuns da agenda não contam.

## Começar a usar
O sistema começa **vazio**, sem nenhum paciente de exemplo. Abra `painel.html`, entre em **Ajustes** e preencha nome, WhatsApp, endereço, link do Google e Pix da clínica.

No modo `local` (padrão em `js/config.js`), os dados ficam só no navegador onde foram lançados. Para várias pessoas e aparelhos usarem o mesmo cadastro, ligue no Supabase:

## Colocar uma clínica de verdade no ar
1. **Supabase:** crie um projeto grátis. Em *SQL Editor*, cole `supabase/schema.sql` e rode.
2. **Login da clínica:** em *Authentication → Users → Add user*, crie o e-mail e a senha da clínica.
3. **Clínica:** no *SQL Editor*, rode:
   ```sql
   insert into clinicas (dono, nome)
   select id, 'Nome da Clínica' from auth.users where email = 'email-da-clinica@exemplo.com'
   returning id;
   ```
   Guarde o `id` que aparecer.
4. **Configuração:** em `js/config.js`, troque `MODO` para `'supabase'` e preencha `SUPABASE_URL`, `SUPABASE_ANON_KEY` (em *Project Settings → API*) e `CLINICA_ID` com o id do passo 3.
5. **Vercel:** publique esta pasta. Entre no `painel.html` com o login da clínica, abra **Ajustes**, preencha WhatsApp, endereço, link do Google e Pix, e salve. O site só mostra o nome e o WhatsApp da clínica depois desse primeiro salvamento.
6. **Antes de usar com paciente:** peça para o dentista revisar os **guias de cuidados** e os **valores** em Ajustes. Os que vêm no sistema são exemplos.

Cada clínica tem o próprio projeto Supabase (ou o próprio login, num projeto só). A segurança (RLS) não deixa uma clínica ver os dados de outra.
