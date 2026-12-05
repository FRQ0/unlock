-- Apaga SÓ as contagens criadas pelos testes automáticos (chave começa com "teste-").
delete from estoque_contagens where chave like 'teste-%';
select count(*) as contagens_restantes from estoque_contagens;
