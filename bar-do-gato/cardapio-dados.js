// Cardápio do Bar do Gato: AINDA DE EXEMPLO (24/12/2026).
// Não temos o cardápio de verdade: os itens saíram do que mais aparece nas avaliações do Google
// (espetinhos, panceta, torresmo, mandioca, bolinho de arroz, caldos, cerveja gelada).
// Todos os nomes e preços estão "conferir: true": trocar pelos do cardápio de papel deles.
// Cada item: id, cat (categoria), area (só "cozinha": o Bar do Gato tem uma impressora só),
// nome, desc, preco e emoji. Fotos de exemplo (Unsplash, uso livre) só em 3 itens, até o bar mandar as dele:
// foto = tela cheia dos Reels (720×1280), mini = miniatura do cardápio (200×200).
export const EXEMPLO = true;
const C = "cozinha";
export default [
  // ---------- ESPETINHOS ----------
  { id: "e-carne", cat: "Espetinhos", area: C, nome: "Espeto de carne", desc: "", preco: 11, emoji: "🍢", foto: "fotos/espetos.webp", mini: "fotos/espetos-mini.webp", conferir: true },
  { id: "e-panceta", cat: "Espetinhos", area: C, nome: "Espeto de panceta", desc: "", preco: 11, emoji: "🥓", conferir: true },
  { id: "e-frango", cat: "Espetinhos", area: C, nome: "Espeto de frango", desc: "", preco: 9, emoji: "🍢", conferir: true },
  { id: "e-linguica", cat: "Espetinhos", area: C, nome: "Espeto de linguiça", desc: "", preco: 9, emoji: "🌭", conferir: true },
  { id: "e-coracao", cat: "Espetinhos", area: C, nome: "Espeto de coração", desc: "", preco: 9, emoji: "🍢", conferir: true },
  { id: "e-queijo", cat: "Espetinhos", area: C, nome: "Espeto de queijo", desc: "", preco: 9, emoji: "🧀", conferir: true },
  { id: "e-pao-alho", cat: "Espetinhos", area: C, nome: "Pão de alho", desc: "", preco: 8, emoji: "🥖", conferir: true },

  // ---------- PORÇÕES ----------
  { id: "p-torresmo", cat: "Porções", area: C, nome: "Torresmo", desc: "", preco: 30, emoji: "🥓", conferir: true },
  { id: "p-mandioca-m", cat: "Porções", area: C, nome: "Mandioca frita (meia)", desc: "", preco: 18, emoji: "🍟", conferir: true },
  { id: "p-mandioca-i", cat: "Porções", area: C, nome: "Mandioca frita (inteira)", desc: "", preco: 28, emoji: "🍟", conferir: true },
  { id: "p-batata-m", cat: "Porções", area: C, nome: "Batata frita (meia)", desc: "", preco: 20, emoji: "🍟", conferir: true },
  { id: "p-batata-i", cat: "Porções", area: C, nome: "Batata frita (inteira)", desc: "", preco: 30, emoji: "🍟", foto: "fotos/batata.webp", mini: "fotos/batata-mini.webp", conferir: true },
  { id: "p-bolinho-arroz-m", cat: "Porções", area: C, nome: "Bolinho de arroz", desc: "", preco: 22, emoji: "🍘", conferir: true },
  { id: "p-calabresa", cat: "Porções", area: C, nome: "Calabresa acebolada", desc: "", preco: 32, emoji: "🌭", conferir: true },

  // ---------- CALDOS ----------
  { id: "k-feijao", cat: "Caldos", area: C, nome: "Caldo de feijão", desc: "", preco: 15, emoji: "🍲", conferir: true },
  { id: "k-mandioca", cat: "Caldos", area: C, nome: "Caldo de mandioca", desc: "", preco: 15, emoji: "🍲", conferir: true },

  // ---------- BEBIDAS ----------
  { id: "d-cerveja-600", cat: "Bebidas", area: C, nome: "Cerveja 600 ml", desc: "Pergunte as marcas do dia", preco: 14, emoji: "🍺", foto: "fotos/cerveja.webp", mini: "fotos/cerveja-mini.webp", conferir: true },
  { id: "d-refri-lata", cat: "Bebidas", area: C, nome: "Refrigerante lata", desc: "", preco: 6, emoji: "🥤", conferir: true },
  { id: "d-del-valle", cat: "Bebidas", area: C, nome: "Suco lata", desc: "", preco: 6, emoji: "🧃", conferir: true },
  { id: "d-h2o", cat: "Bebidas", area: C, nome: "H2O", desc: "", preco: 8, emoji: "🥤", conferir: true },
  { id: "d-agua", cat: "Bebidas", area: C, nome: "Água sem gás", desc: "", preco: 4, emoji: "💧", conferir: true },
  { id: "d-limao-gelo", cat: "Bebidas", area: C, nome: "Limão e gelo", desc: "", preco: 2, emoji: "🍋", conferir: true },
];
