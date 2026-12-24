-- GERADO por gerar-cardapio-sql.mjs (2026-12-24). Não editar à mão.
begin;
delete from bg_preco where loja = 'bardogato';
insert into bg_preco (loja, id, nome, preco, area) values
('bardogato', 'e-carne', 'Espeto de carne', 11.00, 'cozinha'),
('bardogato', 'e-panceta', 'Espeto de panceta', 11.00, 'cozinha'),
('bardogato', 'e-frango', 'Espeto de frango', 9.00, 'cozinha'),
('bardogato', 'e-linguica', 'Espeto de linguiça', 9.00, 'cozinha'),
('bardogato', 'e-coracao', 'Espeto de coração', 9.00, 'cozinha'),
('bardogato', 'e-queijo', 'Espeto de queijo', 9.00, 'cozinha'),
('bardogato', 'e-pao-alho', 'Pão de alho', 8.00, 'cozinha'),
('bardogato', 'p-torresmo', 'Torresmo', 30.00, 'cozinha'),
('bardogato', 'p-mandioca-m', 'Mandioca frita (meia)', 18.00, 'cozinha'),
('bardogato', 'p-mandioca-i', 'Mandioca frita (inteira)', 28.00, 'cozinha'),
('bardogato', 'p-batata-m', 'Batata frita (meia)', 20.00, 'cozinha'),
('bardogato', 'p-batata-i', 'Batata frita (inteira)', 30.00, 'cozinha'),
('bardogato', 'p-bolinho-arroz-m', 'Bolinho de arroz', 22.00, 'cozinha'),
('bardogato', 'p-calabresa', 'Calabresa acebolada', 32.00, 'cozinha'),
('bardogato', 'k-feijao', 'Caldo de feijão', 15.00, 'cozinha'),
('bardogato', 'k-mandioca', 'Caldo de mandioca', 15.00, 'cozinha'),
('bardogato', 'd-cerveja-600', 'Cerveja 600 ml', 14.00, 'cozinha'),
('bardogato', 'd-refri-lata', 'Refrigerante lata', 6.00, 'cozinha'),
('bardogato', 'd-del-valle', 'Suco lata', 6.00, 'cozinha'),
('bardogato', 'd-h2o', 'H2O', 8.00, 'cozinha'),
('bardogato', 'd-agua', 'Água sem gás', 4.00, 'cozinha'),
('bardogato', 'd-limao-gelo', 'Limão e gelo', 2.00, 'cozinha');
delete from bg_premio where loja = 'bardogato';
insert into bg_premio (loja, id, pontos) values
('bardogato', 'e-pao-alho', 90),
('bardogato', 'e-queijo', 100),
('bardogato', 'e-carne', 120),
('bardogato', 'p-mandioca-m', 200),
('bardogato', 'p-torresmo', 250),
('bardogato', 'p-batata-i', 320);
commit;
