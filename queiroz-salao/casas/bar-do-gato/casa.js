// Cadastro do Bar do Gato no programa da Queiroz Gestão.
// Tudo que é só desta casa fica aqui; o resto é igual para todas (pasta base/).
export default {
  loja: "bardogato",             // identificador da loja no banco
  nome: "Bar do Gato",
  cidade: "Frutal · MG",
  mesas: 40,                      // padrão; o dono muda em Ajustes → Mesas (fica salvo em config/mesas)
  videoFachada: "",               // sem vídeo: usa a foto da fachada
  canalWhatsApp: "",              // falta: canal do WhatsApp do Bar do Gato (desligado até preencher)
  instagram: "",                  // não achamos Instagram do Bar do Gato (desligado até preencher)
  // avaliação no Google: falta o link de avaliação da ficha deles (desligado até preencher)
  googleAvaliar: "",
  // autoatendimento: o pedido do cliente vai direto para a cozinha, sem o garçom aprovar
  autoatendimento: true,
  // uma área de preparo só, com uma impressora térmica (o Bar do Gato não divide a cozinha)
  areas: {
    cozinha: { nome: "Cozinha", emoji: "🍢" },
  },
  // nota fiscal (NFC-e): desligada até ter certificado, credenciamento na SEFAZ-MG e conta na emissora
  fiscal: { ativo: false },
  // Clube de pontos: o cliente junta pontos e troca por prêmios do catálogo.
  // Para mudar: altere os números abaixo. O "id" do prêmio é o id do item em cardapio-dados.js.
  fidelidade: {
    pontosPorReal: 1,      // pontos por R$ 1 da comanda
    minimo: 20,            // comanda (R$) a partir da qual ganha pontos
    validadeDias: 90,      // sem voltar por esse tempo, os pontos vencem
    intervaloHoras: 12,    // ganha pontos em 1 visita a cada 12 h
    pontosPorSelo: 60,
    // catálogo de prêmios (EXEMPLO, o dono troca): do mais barato ao mais caro
    premios: [
      { id: "e-pao-alho", pontos: 90 },
      { id: "e-queijo", pontos: 100 },
      { id: "e-carne", pontos: 120 },
      { id: "p-mandioca-m", pontos: 200 },
      { id: "p-torresmo", pontos: 250 },
      { id: "p-batata-i", pontos: 320 },
    ],
  },

  // contra pedido de trote: o primeiro pedido de cada comanda passa pelo garçom (false = tudo direto)
  primeiroPedidoComGarcom: true,
  // ---------- cara da casa (usado pelo montar.mjs e pelas telas) ----------
  subtitulo: "bar e espetinhos",
  responsavel: "(razão social e endereço a preencher), Frutal-MG",
  logo: "img/logo.webp",
  logoClaro: "img/logo.webp",
  videoReels: null,                     // sem vídeo padrão: prato sem vídeo mostra a foto
  cores: {
    fundo: "#262626", fundo2: "#2E2E2E", fundo3: "#383838", fundo4: "#424242",
    acento: "#E8D81A", acento2: "#C9CFCD", tinta: "#FFFFFF", apagado: "#A5ABA9",
    sombra: "#111111", erro: "#F23D3A", fogo: "#F23D3A", fogoEscuro: "#C92E2B", brasa: "#3A3A3A",
    tintaSuave: "#D9DDDC", bege: "#B9BEBC", fundoQuente: "#2A2A2A", acentoEscuro: "#B8AA12",
  },
};
