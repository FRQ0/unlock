<# :
@echo off
rem ==== Sabor do Espeto: um computador com as 3 impressoras (espetos, porcoes, bebidas) ====
rem Clique duas vezes neste arquivo. Ele abre a janela das impressoras.
set "SE_BAT=%~f0"
start "" powershell -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -Command "iex ([IO.File]::ReadAllText($env:SE_BAT,[Text.Encoding]::UTF8))"
exit /b
#>
# ---------------------------------------------------------------------------------------------
# Programa das impressoras do Sabor do Espeto (Windows, sem instalar nada).
# Busca os pedidos novos a cada 3 segundos e imprime cada área na impressora escolhida.
# Use este OU os atalhos cozinha-*.bat com impressão automática, nunca os dois no mesmo computador
# (senão o pedido sai duas vezes).
# ---------------------------------------------------------------------------------------------
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$LOJA = 'saborespeto'; $NOME = 'Sabor do Espeto'
$URL = 'https://qpeczcshneodlxqfqtso.supabase.co'
$CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwZWN6Y3NobmVvZGx4cWZxdHNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyNjIzNDEsImV4cCI6MjEwOTgzODM0MX0.XTJJy9sS2KBs4CNblW6PT4OD5r0Jx30OTSUzmadDEFY'
$AREAS = [ordered]@{ espetos = 'Espetos'; porcoes = 'Porções'; bebidas = 'Bebidas' }
$NAO = '(não imprimir esta área)'

$PASTA = Join-Path $env:APPDATA 'SaborDoEspeto'
New-Item -ItemType Directory -Force -Path $PASTA | Out-Null
$ARQ_CFG = Join-Path $PASTA 'impressoras.json'
$ARQ_FEITOS = Join-Path $PASTA 'impressos.txt'
$INICIAR = Join-Path ([Environment]::GetFolderPath('Startup')) 'sabor-impressoras.bat'

# só uma janela aberta por vez
$script:mutex = New-Object System.Threading.Mutex($false, 'SaborDoEspetoImpressoras')
if (-not $script:mutex.WaitOne(0)) { [System.Windows.Forms.MessageBox]::Show('O programa das impressoras já está aberto (veja na barra de tarefas).', $NOME) | Out-Null; exit }

# ---------- configuração ----------
$script:cfg = [pscustomobject]@{ espetos = ''; porcoes = ''; bebidas = ''; papel = 80 }
if (Test-Path $ARQ_CFG) { try { $c = Get-Content $ARQ_CFG -Raw -Encoding UTF8 | ConvertFrom-Json; foreach ($k in 'espetos','porcoes','bebidas','papel') { if ($c.$k) { $script:cfg.$k = $c.$k } } } catch {} }
function SalvarCfg { $script:cfg | ConvertTo-Json | Set-Content -Path $ARQ_CFG -Encoding UTF8 }

$script:feitos = New-Object 'System.Collections.Generic.HashSet[string]'
if (Test-Path $ARQ_FEITOS) { Get-Content $ARQ_FEITOS -Encoding UTF8 | ForEach-Object { [void]$script:feitos.Add($_) } }
function MarcarFeito($id) {
  [void]$script:feitos.Add($id)
  Add-Content -Path $ARQ_FEITOS -Value $id -Encoding UTF8
  if ($script:feitos.Count -gt 3000) { ($script:feitos | Select-Object -Last 1000) | Set-Content $ARQ_FEITOS -Encoding UTF8 }
}
# De onde começar: pedidos de até 10 min antes de abrir. Se o computador desligou ou reiniciou no meio do
# movimento (há menos de 2 h), continua de onde parou, para não perder os pedidos que chegaram nesse meio-tempo.
$ARQ_ULTIMO = Join-Path $PASTA 'ultimo-ok.txt'
$agoraMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$script:inicio = $agoraMs - 10 * 60 * 1000
if (Test-Path $ARQ_ULTIMO) { try { $u = [int64]((Get-Content $ARQ_ULTIMO -Raw).Trim()); if ($u -gt ($agoraMs - 2 * 3600 * 1000) -and $u -lt $script:inicio) { $script:inicio = $u - 60 * 1000 } } catch {} }
$script:ultimoOk = $script:inicio     # última vez que conseguiu falar com o banco
$script:redeOk = $agoraMs                # só para mostrar há quanto tempo está sem internet
$script:gravadoEm = 0
$script:falhas = @{}                  # área -> mensagem do problema na impressora

# ---------- impressão (cupom de texto, do tamanho do papel) ----------
function Cupom($p) {
  $l = New-Object System.Collections.ArrayList
  $area = if ($p.area -and $AREAS.Contains([string]$p.area)) { $AREAS[[string]$p.area] } else { 'Cozinha' }
  $d = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$p.criado).ToLocalTime()
  [void]$l.Add(@{ t = "$NOME · $($area.ToUpper())"; tam = 10; b = $true; c = $true })
  [void]$l.Add(@{ t = "MESA $($p.mesa)"; tam = 26; b = $true; c = $true })
  if ($p.numero) { [void]$l.Add(@{ t = "Pedido $($p.numero)"; tam = 11; b = $true; c = $true }) }
  if ($p.cliente) { [void]$l.Add(@{ t = [string]$p.cliente; tam = 13; b = $true; c = $true }) }
  [void]$l.Add(@{ t = $d.ToString('dd/MM/yyyy') + ' às ' + $d.ToString('HH:mm'); tam = 9; b = $false; c = $true })
  [void]$l.Add(@{ linha = $true })
  $n = 0
  foreach ($i in $p.itens) {
    $n += [int]$i.qtd
    [void]$l.Add(@{ t = "$($i.qtd)x  $($i.nome)"; tam = 13; b = $true; c = $false })
    if ($i.obs) { [void]$l.Add(@{ t = "   >> $($i.obs)"; tam = 11; b = $true; c = $false }) }
  }
  [void]$l.Add(@{ linha = $true })
  [void]$l.Add(@{ t = "$n itens"; tam = 9; b = $false; c = $true })
  return $l
}
function Imprimir([string]$impressora, $p) {
  $script:linhas = Cupom $p
  $script:larg = if ([int]$script:cfg.papel -eq 58) { 189 } else { 283 }  # área útil em centésimos de polegada (48 ou 72 mm)
  # mede a altura do cupom
  $bmp = New-Object System.Drawing.Bitmap(1, 1); $bmp.SetResolution(100, 100)
  $g = [System.Drawing.Graphics]::FromImage($bmp); $g.PageUnit = [System.Drawing.GraphicsUnit]::Pixel
  $alt = 20
  foreach ($x in $script:linhas) {
    if ($x.linha) { $alt += 12; continue }
    $f = New-Object System.Drawing.Font('Arial', [single]$x.tam, $(if ($x.b) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }))
    $alt += [int][Math]::Ceiling($g.MeasureString($x.t, $f, $script:larg).Height) + 2
    $f.Dispose()
  }
  $g.Dispose(); $bmp.Dispose()
  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.PrinterSettings.PrinterName = $impressora
  if (-not $doc.PrinterSettings.IsValid) { throw "Impressora não encontrada: $impressora" }
  $doc.DocumentName = "Mesa $($p.mesa) - $NOME"
  $doc.PrintController = New-Object System.Drawing.Printing.StandardPrintController
  $doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)
  $doc.DefaultPageSettings.PaperSize = New-Object System.Drawing.Printing.PaperSize('Cupom', ($script:larg + 30), ($alt + 60))
  $doc.add_PrintPage({
    param($s, $e)
    $y = 8; $w = $script:larg
    $meio = New-Object System.Drawing.StringFormat; $meio.Alignment = [System.Drawing.StringAlignment]::Center
    $esq = New-Object System.Drawing.StringFormat
    foreach ($x in $script:linhas) {
      if ($x.linha) {
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::Black, 1); $pen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $e.Graphics.DrawLine($pen, 0, $y + 5, $w, $y + 5); $pen.Dispose(); $y += 12; continue
      }
      $f = New-Object System.Drawing.Font('Arial', [single]$x.tam, $(if ($x.b) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }))
      $h = [Math]::Ceiling($e.Graphics.MeasureString($x.t, $f, $w).Height)
      $e.Graphics.DrawString($x.t, $f, [System.Drawing.Brushes]::Black, (New-Object System.Drawing.RectangleF(0, $y, $w, $h)), $(if ($x.c) { $meio } else { $esq }))
      $y += $h + 2; $f.Dispose()
    }
    $e.HasMorePages = $false
  })
  $doc.Print(); $doc.Dispose()
}

# ---------- janela ----------
$form = New-Object System.Windows.Forms.Form
$form.Text = "Impressoras · $NOME"; $form.Size = New-Object System.Drawing.Size(560, 560)
$form.StartPosition = 'CenterScreen'; $form.FormBorderStyle = 'FixedSingle'; $form.MaximizeBox = $false
$form.Font = New-Object System.Drawing.Font('Segoe UI', 10)
$titulo = New-Object System.Windows.Forms.Label
$titulo.Text = 'Escolha a impressora de cada área. Cada pedido sai dividido: espetos na impressora dos espetos, porções na das porções e bebidas na das bebidas.'
$titulo.Location = New-Object System.Drawing.Point(16, 12); $titulo.Size = New-Object System.Drawing.Size(520, 44); $form.Controls.Add($titulo)

$lista = @($NAO) + @([System.Drawing.Printing.PrinterSettings]::InstalledPrinters | ForEach-Object { $_ })
$combos = @{}; $y = 66
foreach ($k in $AREAS.Keys) {
  $lb = New-Object System.Windows.Forms.Label; $lb.Text = $AREAS[$k]; $lb.Location = New-Object System.Drawing.Point(16, ($y + 4)); $lb.Size = New-Object System.Drawing.Size(80, 24)
  $lb.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold); $form.Controls.Add($lb)
  $cb = New-Object System.Windows.Forms.ComboBox; $cb.DropDownStyle = 'DropDownList'; $cb.Location = New-Object System.Drawing.Point(100, $y); $cb.Size = New-Object System.Drawing.Size(310, 28)
  $lista | ForEach-Object { [void]$cb.Items.Add($_) }
  $atual = [string]$script:cfg.$k; $cb.SelectedItem = $(if ($atual -and $cb.Items.Contains($atual)) { $atual } else { $NAO }); $form.Controls.Add($cb); $combos[$k] = $cb
  $bt = New-Object System.Windows.Forms.Button; $bt.Text = 'Testar'; $bt.Location = New-Object System.Drawing.Point(420, ($y - 1)); $bt.Size = New-Object System.Drawing.Size(100, 30); $bt.Tag = $k
  $bt.add_Click({
    param($s, $e)
    $a = [string]$s.Tag; $imp = [string]$combos[$a].SelectedItem
    if ($imp -eq $NAO) { [System.Windows.Forms.MessageBox]::Show('Escolha uma impressora para ' + $AREAS[$a] + ' primeiro.', $NOME) | Out-Null; return }
    try {
      Imprimir $imp ([pscustomobject]@{ mesa = '0'; area = $a; cliente = 'Teste'; criado = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); itens = @([pscustomobject]@{ qtd = 1; nome = 'Teste de impressão'; obs = 'Se saiu, está tudo certo!' }) })
      Registrar "Teste enviado para $imp ($($AREAS[$a]))"
    } catch { [System.Windows.Forms.MessageBox]::Show('Não imprimiu: ' + $_.Exception.Message, $NOME) | Out-Null }
  })
  $form.Controls.Add($bt); $y += 44
}
$lbP = New-Object System.Windows.Forms.Label; $lbP.Text = 'Papel'; $lbP.Location = New-Object System.Drawing.Point(16, ($y + 4)); $lbP.Size = New-Object System.Drawing.Size(80, 24); $form.Controls.Add($lbP)
$r80 = New-Object System.Windows.Forms.RadioButton; $r80.Text = '80 mm'; $r80.Location = New-Object System.Drawing.Point(100, $y); $r80.Size = New-Object System.Drawing.Size(90, 28); $form.Controls.Add($r80)
$r58 = New-Object System.Windows.Forms.RadioButton; $r58.Text = '58 mm'; $r58.Location = New-Object System.Drawing.Point(200, $y); $r58.Size = New-Object System.Drawing.Size(90, 28); $form.Controls.Add($r58)
if ([int]$script:cfg.papel -eq 58) { $r58.Checked = $true } else { $r80.Checked = $true }
$y += 40
$auto = New-Object System.Windows.Forms.CheckBox; $auto.Text = 'Abrir sozinho quando ligar o computador'; $auto.Location = New-Object System.Drawing.Point(16, $y); $auto.Size = New-Object System.Drawing.Size(400, 28)
$auto.Checked = Test-Path $INICIAR; $form.Controls.Add($auto); $y += 38
$salvar = New-Object System.Windows.Forms.Button; $salvar.Text = 'Salvar'; $salvar.Location = New-Object System.Drawing.Point(16, $y); $salvar.Size = New-Object System.Drawing.Size(504, 40)
$salvar.Font = New-Object System.Drawing.Font('Segoe UI', 11, [System.Drawing.FontStyle]::Bold); $form.Controls.Add($salvar); $y += 52
$status = New-Object System.Windows.Forms.Label; $status.Location = New-Object System.Drawing.Point(16, $y); $status.Size = New-Object System.Drawing.Size(504, 24); $status.Text = 'Ligando…'; $form.Controls.Add($status); $y += 28
$log = New-Object System.Windows.Forms.ListBox; $log.Location = New-Object System.Drawing.Point(16, $y); $log.Size = New-Object System.Drawing.Size(504, 120); $form.Controls.Add($log)
function Registrar($t) { $log.Items.Insert(0, (Get-Date).ToString('HH:mm') + '  ' + $t); while ($log.Items.Count -gt 60) { $log.Items.RemoveAt(60) } }

$salvar.add_Click({
  foreach ($k in $AREAS.Keys) { $v = [string]$combos[$k].SelectedItem; $script:cfg.$k = $(if ($v -eq $NAO) { '' } else { $v }) }
  $script:cfg.papel = $(if ($r58.Checked) { 58 } else { 80 })
  SalvarCfg
  try {
    if ($auto.Checked -and $env:SE_BAT -and (Test-Path $env:SE_BAT)) { Copy-Item -Path $env:SE_BAT -Destination $INICIAR -Force }
    elseif (-not $auto.Checked -and (Test-Path $INICIAR)) { Remove-Item $INICIAR -Force }
  } catch {}
  Registrar 'Configuração salva'
})

# ---------- busca dos pedidos ----------
$cab = @{ apikey = $CHAVE; Authorization = "Bearer $CHAVE" }
function Ciclo {
  # busca tudo que mudou desde a última conversa com o banco (com folga de 5 min, no máximo 3 h para trás).
  # Assim, se a internet cair por muito tempo, os pedidos feitos nesse meio-tempo saem quando ela voltar.
  $agora = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  $desde = [Math]::Max($agora - 3 * 3600 * 1000, [Math]::Min($script:ultimoOk, $agora) - 5 * 60 * 1000)
  $u = "$URL/rest/v1/se_no?select=caminho,valor&loja=eq.$LOJA&colecao=eq.pedidos&atualizado=gte.$desde"
  $rows = Invoke-RestMethod -Uri $u -Headers $cab -TimeoutSec 8
  $script:ultimoOk = $agora; $script:redeOk = $agora
  if ($agora - $script:gravadoEm -gt 30000) { try { Set-Content -Path $ARQ_ULTIMO -Value $agora -Encoding ASCII; $script:gravadoEm = $agora } catch {} }
  $novos = @($rows | Where-Object { $_.valor -and [int64]$_.valor.criado -ge $script:inicio -and -not $script:feitos.Contains([string]$_.caminho) } | Sort-Object { [int64]$_.valor.criado })
  $comProblema = @{}
  foreach ($r in $novos) {
    $p = $r.valor; $a = [string]$p.area; if (-not $AREAS.Contains($a)) { $a = 'porcoes' }
    if ($comProblema.ContainsKey($a)) { continue }   # impressora desta área com problema: tenta de novo daqui a pouco, sem travar as outras
    $imp = [string]$script:cfg.$a
    if (-not $imp) { MarcarFeito $r.caminho; continue }   # área sem impressora: não imprime
    $id = ([string]$r.caminho).Split('/')[-1]
    $p | Add-Member -NotePropertyName numero -NotePropertyValue ('#' + $id.Substring([Math]::Max(0, $id.Length - 4)).ToUpper()) -Force
    try { Imprimir $imp $p; MarcarFeito $r.caminho; Registrar "Mesa $($p.mesa) · $($AREAS[$a]) → $imp" }
    catch {
      $msg = $_.Exception.Message; $comProblema[$a] = $msg
      if ($script:falhas[$a] -ne $msg) { Registrar "ERRO na impressora de $($AREAS[$a]) (mesa $($p.mesa)): $msg"; [System.Media.SystemSounds]::Exclamation.Play() }
    }
  }
  # área que voltou a imprimir sai da lista de problemas
  foreach ($k in @($script:falhas.Keys)) { if (-not $comProblema.ContainsKey($k)) { Registrar "Impressora de $($AREAS[$k]) voltou a imprimir" } }
  $script:falhas = $comProblema
}
$timer = New-Object System.Windows.Forms.Timer; $timer.Interval = 3000
$timer.add_Tick({
  $timer.Stop()
  try {
    Ciclo
    if ($script:falhas.Count) { $status.Text = 'PROBLEMA na impressora de ' + (($script:falhas.Keys | ForEach-Object { $AREAS[$_] }) -join ' e ') + '. Confira papel, cabo e se está ligada. As outras áreas continuam.'; $status.ForeColor = [System.Drawing.Color]::DarkRed }
    else { $status.Text = 'Ligado. Conferido às ' + (Get-Date).ToString('HH:mm:ss') + '. Deixe esta janela aberta (pode minimizar).'; $status.ForeColor = [System.Drawing.Color]::DarkGreen }
  }
  catch {
    $min = [int](([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - $script:redeOk) / 60000)
    $status.Text = 'SEM INTERNET' + $(if ($min -ge 1) { " há $min min" } else { '' }) + '. Os pedidos saem sozinhos quando voltar. (' + (Get-Date).ToString('HH:mm:ss') + ')'; $status.ForeColor = [System.Drawing.Color]::DarkRed
    if ($min -eq 1 -and -not $script:avisouRede) { [System.Media.SystemSounds]::Exclamation.Play(); $script:avisouRede = $true }
    return
  }
  finally { $timer.Start() }
  $script:avisouRede = $false
})
$form.add_Shown({ $timer.Start() })
$form.add_FormClosing({
  param($s, $e)
  $r = [System.Windows.Forms.MessageBox]::Show('Fechar o programa? Os pedidos param de sair nas impressoras.', $NOME, 'YesNo', 'Warning')
  if ($r -ne 'Yes') { $e.Cancel = $true }
})
[void]$form.ShowDialog()
$script:mutex.ReleaseMutex()
