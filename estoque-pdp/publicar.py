"""Publica o site na Vercel (projeto estoque-pdp). Uso: python3 publicar.py
O token vem de VERCEL_TOKEN; neste ambiente o proxy injeta o token real."""
import hashlib, json, os, sys, urllib.request
from pathlib import Path

AQUI = Path(__file__).parent
TOKEN = os.environ.get("VERCEL_TOKEN", "dummy")
FORA = {"db", "test", "node_modules"}
FORA_ARQ = {"package.json", "publicar.py", "README.md"}


def chamar(metodo, url, corpo=None, cabecalhos=None):
    req = urllib.request.Request("https://api.vercel.com" + url, data=corpo, method=metodo)
    req.add_header("Authorization", f"Bearer {TOKEN}")
    for k, v in (cabecalhos or {}).items():
        req.add_header(k, v)
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read() or b"{}")


arquivos = []
for p in sorted(AQUI.rglob("*")):
    rel = p.relative_to(AQUI)
    if p.is_dir() or rel.parts[0] in FORA or str(rel) in FORA_ARQ:
        continue
    dados = p.read_bytes()
    sha = hashlib.sha1(dados).hexdigest()
    chamar("POST", "/v2/files", dados, {"x-vercel-digest": sha, "Content-Type": "application/octet-stream"})
    arquivos.append({"file": str(rel), "sha": sha, "size": len(dados)})

corpo = {"name": "estoque-pdp", "target": "production", "files": arquivos,
         "projectSettings": {"framework": None, "buildCommand": None, "outputDirectory": None, "installCommand": None}}
r = chamar("POST", "/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1",
           json.dumps(corpo).encode(), {"Content-Type": "application/json"})
print(r.get("readyState"), r.get("url"), [a for a in r.get("alias", [])])
print(len(arquivos), "arquivos:", ", ".join(a["file"] for a in arquivos))
