// Cadastro do Sushi Höuze no programa da Queiroz Gestão.
// Tudo que é só desta casa fica aqui; o resto é igual para todas (pasta base/).
// Na prévia: fotos e logo vêm do site atual do Sushi (sushi-houze-cardapio.vercel.app) e os ícones são provisórios.
// Na mudança da casa (etapa 5) entram as fotos, o logo, os ícones, as promoções e as sugestões próprias do Sushi.
export default {
  loja: "sushihouse",             // identificador da loja no banco
  nome: "Sushi Höuze",
  cidade: "Frutal · MG",
  mesas: 12,                      // o dono muda em Ajustes → Mesas
  videoFachada: "",
  canalWhatsApp: "https://whatsapp.com/channel/0029Vb9i1bBCnA7toCauAq1b",
  instagram: "",
  googleAvaliar: "https://search.google.com/local/writereview?placeid=ChIJ3-_GvXKxvJQRN6alZ-yXQY4",
  autoatendimento: true,
  primeiroPedidoComGarcom: true,
  // uma área de preparo só, com uma impressora térmica
  areas: {
    cozinha: { nome: "Cozinha", emoji: "🍣" },
  },
  fiscal: { ativo: false },
  // Clube de pontos (EXEMPLO para a prévia, o dono troca). No sistema de hoje o Sushi usa selos:
  // 10 selos = 1 hot roll de banana com avelã (c334). Aqui ficou em pontos, igual às outras casas.
  fidelidade: {
    pontosPorReal: 1,
    minimo: 60,
    validadeDias: 90,
    intervaloHoras: 12,
    pontosPorSelo: 60,
    premios: [
      { id: "c334", pontos: 600 },
    ],
  },
  // ---------- cara da casa (usado pelo montar.mjs e pelas telas) ----------
  subtitulo: "culinária japonesa",
  responsavel: "(razão social e endereço a preencher), Frutal-MG",
  logo: "https://sushi-houze-cardapio.vercel.app/logo.png",
  logoClaro: "https://sushi-houze-cardapio.vercel.app/logo.png",
  videoReels: null,
  // o site atual do Sushi precisa ser liberado para as fotos aparecerem (só na prévia)
  imagensDe: ["https://sushi-houze-cardapio.vercel.app"],
  cores: {
    fundo: "#08060E", fundo2: "#15131C", fundo3: "#1E1B27", fundo4: "#27242F",
    acento: "#00BF00", acento2: "#F2A65A", tinta: "#F4F1EA", apagado: "#A9A5B4",
    sombra: "#050409", erro: "#FF5470", fogo: "#00BF00", fogoEscuro: "#00A300", brasa: "#1E1B27",
    tintaSuave: "#D8D4DE", bege: "#B8B4C2", fundoQuente: "#120F18", acentoEscuro: "#008F00",
  },
};
