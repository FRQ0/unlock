// Cadastro do Sabor do Espeto no programa da Queiroz Gestão.
// Tudo que é só desta casa fica aqui; o resto é igual para todas (pasta base/).
export default {
  loja: "saborespeto",             // identificador da loja no banco
  nome: "Sabor do Espeto",
  cidade: "Frutal · MG",
  mesas: 20,
  videoFachada: "",               // sem vídeo: usa a foto da fachada
  canalWhatsApp: "https://whatsapp.com/channel/0029VbEVlcn9sBIIsif0X61C", // canal do WhatsApp do Sabor do Espeto (o Flávio mandou em 24/12)
  instagram: "https://www.instagram.com/sabor.do.espeto/",
  // avaliação no Google: falta o link da ficha deles (fica desligado até preencher)
  googleAvaliar: "https://search.google.com/local/writereview?placeid=ChIJu_YfnbWxvJQRv43voJap0mk", // Sabor do Espeto, Av. Campos Sales, 484 (place_id conferido no Google Maps)
  // autoatendimento: o pedido do cliente vai direto para a cozinha, sem o garçom aprovar
  autoatendimento: true,
  // contra pedido de trote: o primeiro pedido de cada comanda passa pelo garçom (ele vê se tem gente na mesa
  // e aprova com um toque). Os pedidos seguintes da mesma comanda vão direto. false = tudo direto, como antes.
  primeiroPedidoComGarcom: true,
  // as três áreas de preparo. Cada área tem a sua impressora térmica.
  areas: {
    espetos: { nome: "Espetos", emoji: "🍢" },
    porcoes: { nome: "Porções", emoji: "🍟" },
    bebidas: { nome: "Bebidas", emoji: "🍺" },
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
      { id: "j-1", pontos: 250 },
      { id: "p-batata-i", pontos: 320 },
    ],
  },

  // ---------- cara da casa (usado pelo montar.mjs e pelas telas) ----------
  subtitulo: "espetaria, bar e petiscaria",
  responsavel: "(Sabor do Espeto Frutal LTDA), Av. Campos Sales, 484, Frutal-MG",
  logo: "img/logo-escuro.svg",          // logo sobre fundo escuro (tela do cliente, vitrine)
  logoClaro: "img/logo-claro.svg",      // logo usado nas artes de promoção
  // Reels: todos tocam o vídeo dos espetinhos (30/12, pedido do Flávio); se o dono subir um vídeo do prato, vale o dele
  videoReels: { video: "fotos/espetinhos-reels.mp4", poster: "fotos/espetinhos-reels.jpg" },
  // cores da casa (o montar.mjs troca as cores do modelo por estas)
  cores: {
    fundo: "#16110D", fundo2: "#201812", fundo3: "#2A2018", fundo4: "#33271D",
    acento: "#CC9338", acento2: "#EBCD94", tinta: "#F7EFE2", apagado: "#B9A993",
    sombra: "#0C0907", erro: "#FF5470", fogo: "#C9500F", fogoEscuro: "#A8400B", brasa: "#66330A",
    tintaSuave: "#D6C8B2", bege: "#C9B9A0", fundoQuente: "#241B14", acentoEscuro: "#A8752A",
  },
};
