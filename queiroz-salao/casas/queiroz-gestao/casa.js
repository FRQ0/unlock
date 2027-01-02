// Casa padrão da Queiroz Gestão: é a casa de exemplo dos três planos e o ponto de partida de cada cliente novo.
// Todas as casas têm as mesmas telas e os mesmos botões no mesmo lugar. O que muda por casa, o dono (ou a
// Queiroz Gestão) troca no painel do dono, em Cara da casa: nome, logo, cores e a foto ou o vídeo da abertura.
export default {
  loja: "queiroz-gestao",
  nome: "Queiroz Gestão",
  subtitulo: "casa de exemplo",
  cidade: "Frutal · MG",
  mesas: 20,
  frase: "Peça direto da mesa,<br><em>sem esperar.</em>",
  videoFachada: "",                 // vídeo da abertura (o dono sobe pelo painel)
  fachada: "",                      // ou uma foto da abertura (o dono sobe pelo painel)
  canalWhatsApp: "", instagram: "", googleAvaliar: "",
  autoatendimento: true,
  primeiroPedidoComGarcom: true,
  // duas áreas de exemplo, cada uma com a sua impressora (o dono muda em Áreas e impressoras)
  areas: {
    cozinha: { nome: "Cozinha", emoji: "🍳" },
    bebidas: { nome: "Bebidas", emoji: "🍺" },
  },
  fiscal: { ativo: false },
  fidelidade: {
    pontosPorReal: 1, minimo: 20, validadeDias: 90, intervaloHoras: 12, pontosPorSelo: 60,
    premios: [
      { id: "b-refri", pontos: 60 },
      { id: "p-batata", pontos: 200 },
      { id: "l-burger", pontos: 300 },
    ],
  },
  responsavel: "Queiroz Gestão, Frutal-MG",
  logo: "/img/qz-512.png",
  logoClaro: "/img/qz-512.png",
  videoReels: null,
  // cores da Queiroz Gestão: grafite, laranja e creme
  cores: { fundo: "#0E1116", acento: "#FF6A3D", tinta: "#F4EFE6", fogo: "#FF6A3D" },
};
