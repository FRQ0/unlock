// Cardápio do Sabor do Espeto, copiado das fotos do cardápio de papel (22/12/2026).
// Itens com "conferir: true" tinham letra pequena ou borrada na foto: conferir com eles.
// Refrigerantes e cervejas NÃO estavam nas fotos: faltam (não inventamos preço).
// Cada item: id, cat (categoria), area (espetos, porcoes ou bebidas: a área que prepara e imprime),
// nome, desc, preco e foto (ou emoji, quando não tem foto).
export const EXEMPLO = false;
const BASE_JANTINHA = "Arroz, feijão tropeiro, mandioca, farofa, vinagrete e alface";
export default [
  // ---------- ESPETINHOS (área: espetos) ----------
  { id: "e-pao-alho", cat: "Espetinhos", area: "espetos", nome: "Pão de alho", desc: "", preco: 8.9, emoji: "🥖" },
  { id: "e-queijo", cat: "Espetinhos", area: "espetos", nome: "Queijo", desc: "", preco: 9.9, emoji: "🧀" },
  { id: "e-queijo-bacon", cat: "Espetinhos", area: "espetos", nome: "Queijo com bacon", desc: "", preco: 9.9, emoji: "🧀" },
  { id: "e-coracao", cat: "Espetinhos", area: "espetos", nome: "Coração", desc: "", preco: 9.9, emoji: "🍢" },
  { id: "e-frango", cat: "Espetinhos", area: "espetos", nome: "Frango", desc: "", preco: 9.9, emoji: "🍢" },
  { id: "e-linguica-cuiabana", cat: "Espetinhos", area: "espetos", nome: "Linguiça cuiabana", desc: "", preco: 9.9, emoji: "🌭" },
  { id: "e-linguica-porco", cat: "Espetinhos", area: "espetos", nome: "Linguiça de porco com alho", desc: "", preco: 9.9, emoji: "🌭", conferir: true },
  { id: "e-panceta", cat: "Espetinhos", area: "espetos", nome: "Panceta", desc: "", preco: 9.9, emoji: "🥓" },
  { id: "e-frango-bacon", cat: "Espetinhos", area: "espetos", nome: "Frango com bacon", desc: "", preco: 10.9, emoji: "🥓" },
  { id: "e-queijo-damasco", cat: "Espetinhos", area: "espetos", nome: "Queijo com damasco", desc: "", preco: 11.9, emoji: "🧀" },
  { id: "e-carne", cat: "Espetinhos", area: "espetos", nome: "Carne (contra-filé ou alcatra)", desc: "", preco: 11.9, foto: "fotos/espetinho.jpg" },
  { id: "e-cafta-queijo", cat: "Espetinhos", area: "espetos", nome: "Cafta com queijo", desc: "", preco: 11.9, emoji: "🍢" },
  { id: "e-carneiro", cat: "Espetinhos", area: "espetos", nome: "Carneiro", desc: "", preco: 12.9, emoji: "🍢" },
  { id: "e-romeu-julieta", cat: "Espetinhos", area: "espetos", nome: "Romeu e Julieta", desc: "Queijo com goiabada", preco: 12.9, emoji: "🧀" },
  { id: "e-cafta", cat: "Espetinhos", area: "espetos", nome: "Cafta", desc: "", preco: 15.9, emoji: "🍢", conferir: true },
  { id: "e-mignon-queijo", cat: "Espetinhos", area: "espetos", nome: "Mignon com queijo", desc: "", preco: 15.9, emoji: "🥩" },

  // ---------- PORÇÕES NA BRASA (área: espetos, sai da churrasqueira) ----------
  { id: "b-picanha-simples", cat: "Porções na brasa", area: "espetos", nome: "Picanha simples", desc: "Picanha 600 g e mandioca", preco: 109.9, foto: "fotos/picanha.jpg", conferir: true },
  { id: "b-picanha-completa", cat: "Porções na brasa", area: "espetos", nome: "Picanha completa", desc: "Picanha 600 g, arroz, feijão tropeiro, mandioca, farofa, vinagrete e alface", preco: 144.9, foto: "fotos/picanha.jpg", conferir: true },
  { id: "b-cupim", cat: "Porções na brasa", area: "espetos", nome: "Cupim na brasa", desc: "Mandioca, farofa e vinagrete", preco: 119.9, emoji: "🥩" },

  // ---------- JANTINHAS (área: porções, é a cozinha) ----------
  { id: "j-1", cat: "Jantinhas", area: "porcoes", nome: "Jantinha 1", desc: `${BASE_JANTINHA} + 1 espetinho (frango, frango com bacon, panceta, coração, linguiça, queijo ou queijo com bacon)`, preco: 24.9, emoji: "🍛", conferir: true },
  { id: "j-2", cat: "Jantinhas", area: "porcoes", nome: "Jantinha 2", desc: `${BASE_JANTINHA} + 1 espetinho (carne ou cafta com queijo)`, preco: 25.9, emoji: "🍛", conferir: true },
  { id: "j-3", cat: "Jantinhas", area: "porcoes", nome: "Jantinha 3", desc: `${BASE_JANTINHA} + 1 espetinho (carneiro, romeu e julieta ou queijo com damasco)`, preco: 26.9, emoji: "🍛", conferir: true },
  { id: "j-4", cat: "Jantinhas", area: "porcoes", nome: "Jantinha 4", desc: `${BASE_JANTINHA} + 1 espetinho de filé mignon com queijo`, preco: 29.9, emoji: "🍛", conferir: true },
  { id: "j-especial", cat: "Jantinhas", area: "porcoes", nome: "Jantinha especial", desc: BASE_JANTINHA, preco: 35.9, emoji: "🍛", conferir: true },
  { id: "j-peixe", cat: "Jantinhas", area: "porcoes", nome: "Jantinha individual de peixe", desc: "", preco: 25.9, emoji: "🐟" },

  // ---------- PORÇÕES (área: porções), meia e inteira ----------
  { id: "p-bolinho-arroz-m", cat: "Porções", area: "porcoes", nome: "Bolinho de arroz com queijo (meia)", desc: "", preco: 18.9, emoji: "🍘", conferir: true },
  { id: "p-bolinho-arroz-i", cat: "Porções", area: "porcoes", nome: "Bolinho de arroz com queijo (inteira)", desc: "", preco: 30.9, emoji: "🍘", conferir: true },
  { id: "p-batata-m", cat: "Porções", area: "porcoes", nome: "Batata frita (meia)", desc: "", preco: 22.9, emoji: "🍟" },
  { id: "p-batata-i", cat: "Porções", area: "porcoes", nome: "Batata frita (inteira)", desc: "", preco: 31.9, emoji: "🍟" },
  { id: "p-batata-bacon-m", cat: "Porções", area: "porcoes", nome: "Batata com bacon e mussarela (meia)", desc: "", preco: 28.9, emoji: "🍟" },
  { id: "p-batata-bacon-i", cat: "Porções", area: "porcoes", nome: "Batata com bacon e mussarela (inteira)", desc: "", preco: 42.9, emoji: "🍟" },
  { id: "p-mandioca-m", cat: "Porções", area: "porcoes", nome: "Mandioca frita (meia)", desc: "", preco: 19.9, foto: "fotos/mandioca.jpg" },
  { id: "p-mandioca-i", cat: "Porções", area: "porcoes", nome: "Mandioca frita (inteira)", desc: "", preco: 29.9, foto: "fotos/mandioca.jpg" },
  { id: "p-calabresa-m", cat: "Porções", area: "porcoes", nome: "Linguiça calabresa com mandioca (meia)", desc: "", preco: 28.9, emoji: "🌭" },
  { id: "p-calabresa-i", cat: "Porções", area: "porcoes", nome: "Linguiça calabresa com mandioca (inteira)", desc: "", preco: 41.9, emoji: "🌭" },
  { id: "p-isca-500", cat: "Porções", area: "porcoes", nome: "Isca de tilápia 500 g", desc: "", preco: 59.9, foto: "fotos/isca.jpg" },
  { id: "p-isca-completa", cat: "Porções", area: "porcoes", nome: "Isca de tilápia completa", desc: "", preco: 76.9, foto: "fotos/isca.jpg", conferir: true },
  { id: "p-salada-m", cat: "Porções", area: "porcoes", nome: "Salada mista (menor)", desc: "Alface, tomate, tomate seco, cebola, queijo e azeitona", preco: 44.9, foto: "fotos/salada.jpg", conferir: true },
  { id: "p-salada-i", cat: "Porções", area: "porcoes", nome: "Salada mista (maior)", desc: "Alface, tomate, tomate seco, cebola, queijo e azeitona", preco: 64.9, foto: "fotos/salada.jpg", conferir: true },

  // ---------- BEBIDAS DIVERSAS (área: bebidas) ----------
  { id: "d-agua", cat: "Bebidas", area: "bebidas", nome: "Água sem gás", desc: "", preco: 4, emoji: "💧" },
  { id: "d-agua-gas", cat: "Bebidas", area: "bebidas", nome: "Água com gás", desc: "", preco: 5, emoji: "💧" },
  { id: "d-del-valle", cat: "Bebidas", area: "bebidas", nome: "Suco Del Valle lata", desc: "", preco: 6, emoji: "🧃" },
  { id: "d-tonica", cat: "Bebidas", area: "bebidas", nome: "Água tônica", desc: "", preco: 7, emoji: "🥤" },
  { id: "d-h2o", cat: "Bebidas", area: "bebidas", nome: "H2O", desc: "", preco: 8, emoji: "🥤" },
  { id: "d-monster", cat: "Bebidas", area: "bebidas", nome: "Energético Monster", desc: "", preco: 13, emoji: "⚡" },
  { id: "d-limao-gelo", cat: "Bebidas", area: "bebidas", nome: "Limão e gelo", desc: "", preco: 2, emoji: "🍋" },
  { id: "d-laranja-gelo", cat: "Bebidas", area: "bebidas", nome: "Laranja com gelo", desc: "", preco: 2, emoji: "🍊" },
  { id: "d-limao-espremido", cat: "Bebidas", area: "bebidas", nome: "Limão espremido e gelo", desc: "", preco: 2, emoji: "🍋" },
];
