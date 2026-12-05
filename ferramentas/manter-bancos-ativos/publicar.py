"""Cria (se preciso) e publica o projeto manter-bancos-ativos na Vercel. Uso: python3 publicar.py
O token vem de VERCEL_TOKEN; neste ambiente o proxy injeta o token real."""
import hashlib, json, os, secrets, urllib.error, urllib.request
from pathlib import Path

AQUI = Path(__file__).parent
NOME = "manter-bancos-ativos"
TOKEN = os.environ.get("VERCEL_TOKEN", "dummy")
ENVIAR = ["api/ping.js", "projetos.js", "package.json", "vercel.json"]


def chamar(metodo, url, corpo=None, tipo="application/json", extra=None):
    req = urllib.request.Request("https://api.vercel.com" + url, data=corpo, method=metodo)
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Content-Type", tipo)
    for k, v in (extra or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


status, _ = chamar("GET", f"/v9/projects/{NOME}")
if status == 404:
    corpo = {"name": NOME, "framework": None, "environmentVariables": [
        {"key": "CRON_SECRET", "value": secrets.token_urlsafe(32), "target": ["production"], "type": "sensitive"}]}
    print("criando projeto:", chamar("POST", "/v10/projects", json.dumps(corpo).encode())[0])

arquivos = []
for rel in ENVIAR:
    dados = (AQUI / rel).read_bytes()
    sha = hashlib.sha1(dados).hexdigest()
    chamar("POST", "/v2/files", dados, "application/octet-stream", {"x-vercel-digest": sha})
    arquivos.append({"file": rel, "sha": sha, "size": len(dados)})

corpo = {"name": NOME, "project": NOME, "target": "production", "files": arquivos,
         "projectSettings": {"framework": None, "buildCommand": None, "outputDirectory": None, "installCommand": None}}
status, r = chamar("POST", "/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1", json.dumps(corpo).encode())
print(status, r.get("readyState"), r.get("url"), r.get("error"))
