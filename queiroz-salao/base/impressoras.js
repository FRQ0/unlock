// Impressoras térmicas de cada casa (só o painel do dono usa).
// Cada área de preparo (ex.: bebidas, cozinha, lanches) tem a sua impressora. Dois jeitos:
//  1. um computador por área: atalho que abre a tela da cozinha só daquela área e imprime sozinho;
//  2. um computador com todas as impressoras: programa que separa cada pedido pela área.
// Os arquivos saem na hora, já com o endereço e as áreas desta casa (mudou uma área? baixe de novo).
import { CONFIG, LOJA, db } from "./sistema.js";

const limpo = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ._-]/g, "").trim() || "Casa";
const ps = s => String(s || "").replace(/'/g, "''");              // texto entre aspas simples no PowerShell
const crlf = t => t.replace(/\r?\n/g, "\r\n");

export function baixar(nome, texto) {
  const u = URL.createObjectURL(new Blob([crlf(texto)], { type: "application/octet-stream" }));
  const a = document.createElement("a"); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

// 1. um computador só para esta área
export function atalhoDaArea(id) {
  const a = CONFIG.areas[id]; if (!a) return;
  const url = `${location.origin}/${LOJA}/cozinha.html?imprimir=1&area=${encodeURIComponent(id)}`;
  const nome = limpo(CONFIG.nome), area = limpo(a.nome);
  const arq = `impressora-${id}.bat`;
  baixar(arq, `@echo off
chcp 65001 >nul
title ${nome} - ${area} com impressora
rem Sistema da Queiroz Gestao. Abre a tela da cozinha so de ${area} e imprime os pedidos direto na
rem impressora padrao deste computador, sem janela de impressao (opcao --kiosk-printing do Chrome/Edge).
set "URL=${url}"
set "PERFIL=%LOCALAPPDATA%\\QZ-${LOJA}-${id}"
set "NAV="
reg query "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe" >nul 2>&1 && set "NAV=chrome"
if not defined NAV reg query "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe" >nul 2>&1 && set "NAV=chrome"
if not defined NAV set "NAV=msedge"
start "" %NAV% --kiosk-printing --app="%URL%" --user-data-dir="%PERFIL%" --no-first-run --autoplay-policy=no-user-gesture-required

set "INICIO=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\${arq}"
if exist "%INICIO%" exit /b
echo.
echo  Pronto! A tela de ${area} abriu.
echo.
echo  Quer que ela abra sozinha toda vez que ligar o computador?
choice /c SN /m "  S = sim, N = nao"
if errorlevel 2 exit /b
copy /y "%~f0" "%INICIO%" >nul && echo  Feito. Ela vai abrir sozinha ao ligar o computador.
timeout /t 4 >nul
`);
}

// 2. um computador com as impressoras de todas as áreas
export async function programaTodas() {
  const r = await fetch("impressoras-modelo.txt", { cache: "no-cache" });
  if (!r.ok) throw new Error("Não deu para baixar o programa. Confira a internet");
  const areas = Object.entries(CONFIG.areas).map(([id, a]) => `'${ps(id)}' = '${ps(a.nome)}'`).join("; ");
  // chave própria do programa (só lê os pedidos). Baixar de novo troca a chave: o programa antigo para de imprimir.
  const { data: imp, error } = db.sb ? await db.sb.rpc("qs_impressora_chave", { p_loja: LOJA }) : { data: "local", error: null };
  if (error || !imp) throw new Error(error?.message ? error.message[0].toUpperCase() + error.message.slice(1) : "Não deu para gerar a chave das impressoras");
  const t = (await r.text())
    .replaceAll("__NOME_BAT__", limpo(CONFIG.nome))
    .replaceAll("__NOME__", ps(CONFIG.nome))
    .replaceAll("__LOJA__", LOJA)
    .replaceAll("__AREAS__", areas)
    .replaceAll("__IMP__", String(imp).replace(/[^a-f0-9]/g, ""));
  baixar(`impressoras-${LOJA}.bat`, t);
}
