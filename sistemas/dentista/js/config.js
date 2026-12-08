// Configuração do sistema. Troque aqui para ligar no Supabase.
// MODO 'local': os dados ficam só neste navegador.
// MODO 'supabase': os dados ficam no banco da clínica (veja supabase/schema.sql e o LEIA-ME).
window.QZ_CONFIG = {
  MODO: 'local',
  SUPABASE_URL: '',        // ex.: https://xxxx.supabase.co
  SUPABASE_ANON_KEY: '',   // chave "anon public" do projeto (pode ficar no site)
  CLINICA_ID: ''           // id da clínica na tabela clinicas (usado no site e na página de estrelas)
};
