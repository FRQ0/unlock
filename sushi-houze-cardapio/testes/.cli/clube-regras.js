// Regras do clube de pontos do Sushi Höuze. Usado pela tela (fidelidade.js) e pelo servidor (api/salao.js),
// para que os dois contem os pontos do mesmo jeito. Para mudar: altere os números abaixo.
// O "id" do prêmio é o id do item em cardapio-dados.js. Os prêmios abaixo são um EXEMPLO: o dono escolhe os dele.
export const FID = {
  pontosPorReal: 1,      // pontos por R$ 1 da conta (a conta é dividida entre os cartões da mesa)
  minimo: 20,            // conta por pessoa (R$) a partir da qual ganha pontos
  validadeDias: 90,      // sem voltar por esse tempo, os pontos vencem
  intervaloHoras: 12,    // ganha pontos em 1 visita a cada 12 h (evita a mesma pessoa somar em 2 mesas)
  pontosPorSelo: 60,     // quem tinha selos do cartão antigo: cada selo vira 60 pontos
  premios: [
    { id: "c69",  pontos: 80 },    // Coca-Cola 310ml (R$ 7,50)
    { id: "c104", pontos: 200 },   // Suco de laranja 500ml (R$ 18)
    { id: "c01",  pontos: 300 },   // Sunomono (R$ 26)
    { id: "c334", pontos: 350 },   // Hot roll banana com creme de avelã (R$ 32)
    { id: "c39",  pontos: 450 },   // Hot roll tradicional (R$ 38)
    { id: "c09",  pontos: 800 },   // Combo leve (R$ 69)
  ],
};
