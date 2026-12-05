"""Gera seed.sql a partir de produtos.json. Uso: python3 gerar_seed.py"""
import json
from pathlib import Path

aqui = Path(__file__).parent
dados = json.loads((aqui / "produtos.json").read_text(encoding="utf-8"))


def q(texto):
    return "'" + texto.replace("'", "''") + "'"


linhas = ["-- Gerado por gerar_seed.py. Só insere se a tabela de fornecedores estiver vazia.",
          "do $$ begin",
          "if exists (select 1 from estoque_fornecedores) then return; end if;"]
ordem = 0
for i, f in enumerate(dados):
    dias = "'{" + ",".join(map(str, f["dias"])) + "}'"
    linhas.append(f"insert into estoque_fornecedores (nome, dias, ordem) values ({q(f['fornecedor'])}, {dias}, {i});")
    for p in f["produtos"]:
        linhas.append(
            "insert into estoque_produtos (fornecedor_id, nome, unidade, ordem) "
            f"select id, {q(p['nome'])}, {q(p['unidade'])}, {ordem} from estoque_fornecedores where nome = {q(f['fornecedor'])};")
        ordem += 1
linhas.append("end $$;")
(aqui / "seed.sql").write_text("\n".join(linhas) + "\n", encoding="utf-8")
print(f"{len(dados)} fornecedores, {ordem} produtos")
