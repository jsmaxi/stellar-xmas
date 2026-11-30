# Draws the social share image (og-image.png) and the touch icon (apple-touch-icon.png).
# Uses System.Drawing, which ships with Windows PowerShell, so there is nothing to install.
# Usage:  powershell -ExecutionPolicy Bypass -File tools\make-share-images.ps1
param([string]$OutDir = (Join-Path $PSScriptRoot '..\prototype\public'))

Add-Type -AssemblyName System.Drawing

$Ink = @(10, 14, 26); $Cream = @(241, 232, 212); $Gold = @(227, 184, 102); $Frost = @(169, 196, 232); $Dim = @(168, 160, 140)

function Get-Rgba([int[]]$Rgb, [double]$Alpha) {
  # 0.0 and 1.0 (not 0 and 1) so PowerShell picks the floating-point overloads instead of rounding alpha to 0 or 1.
  $a = [int][Math]::Round(255.0 * [Math]::Max([double]0.0, [Math]::Min([double]1.0, $Alpha)))
  [System.Drawing.Color]::FromArgb($a, $Rgb[0], $Rgb[1], $Rgb[2])
}

function Add-Dot($Gfx, [int[]]$Rgb, [double]$Alpha, [double]$X, [double]$Y, [double]$Size) {
  $brush = New-Object System.Drawing.SolidBrush (Get-Rgba $Rgb $Alpha)
  $Gfx.FillEllipse($brush, [single]($X - $Size), [single]($Y - $Size), [single](2 * $Size), [single](2 * $Size))
  $brush.Dispose()
}

function New-Point([double]$X, [double]$Y) {
  New-Object System.Drawing.PointF -ArgumentList ([single]$X), ([single]$Y)
}

function Add-Sparkle($Gfx, [double]$X, [double]$Y, [double]$Size, [bool]$Filled) {
  $k = $Size * 0.17; $wide = $Size * 0.72
  $pts = [System.Drawing.PointF[]]@(
    (New-Point $X ($Y - $Size)), (New-Point ($X + $k) ($Y - $k)), (New-Point ($X + $wide) $Y), (New-Point ($X + $k) ($Y + $k)),
    (New-Point $X ($Y + $Size)), (New-Point ($X - $k) ($Y + $k)), (New-Point ($X - $wide) $Y), (New-Point ($X - $k) ($Y - $k))
  )
  if ($Filled) {
    $brush = New-Object System.Drawing.SolidBrush (Get-Rgba $Gold 1)
    $Gfx.FillPolygon($brush, $pts); $brush.Dispose()
  } else {
    $pen = New-Object System.Drawing.Pen (Get-Rgba $Gold 1), 1.5
    $Gfx.DrawPolygon($pen, $pts); $pen.Dispose()
  }
}

# Same placement maths as the page: 1,000 places on a tiered cone, golden-angle spiral.
function Add-Tree($Gfx, [double]$CenterX, [double]$Top, [double]$Height, [double]$Turn) {
  $count = 1000; $golden = [Math]::PI * (3 - [Math]::Sqrt(5)); $tilt = 0.24
  $radius = $Height * 0.42; $cosT = [Math]::Cos($tilt); $sinT = [Math]::Sin($tilt)
  $scale = [Math]::Max(0.62, [Math]::Min(1.3, $Height / 560))
  $rand = New-Object System.Random 20261225

  $pen = New-Object System.Drawing.Pen (Get-Rgba $Cream 0.09), 1
  for ($ring = 1; $ring -le 5; $ring++) {
    $f = $ring / 5; $rx = $radius * (0.08 + 0.92 * $f); $cy = $Top + $f * $Height * $cosT
    if ($ring -eq 5) { $pen.Color = Get-Rgba $Cream 0.24 }
    $Gfx.DrawEllipse($pen, [single]($CenterX - $rx), [single]($cy - $rx * $sinT), [single](2 * $rx), [single](2 * $rx * $sinT))
  }
  $pen.Dispose()

  for ($i = 0; $i -lt $count; $i++) {
    $f = [Math]::Sqrt(($i + 0.5) / $count); $tier = $f * 5 - [Math]::Floor($f * 5)
    $reach = (0.08 + 0.92 * $f) * (0.78 + 0.22 * $tier)
    $angle = $i * $golden + $Turn; $c = [Math]::Cos($angle); $s = [Math]::Sin($angle)
    $px = $CenterX + $radius * $reach * $c * (1 + 0.1 * $s * $reach)
    $py = $Top + $f * $Height * $cosT + $radius * $reach * $s * $sinT
    $depth = ($s + 1) / 2
    $roll = $rand.NextDouble(); $tintRoll = $rand.NextDouble(); $mag = 0.75 + [Math]::Pow($rand.NextDouble(), 2.2) * 1.1
    if ($roll -gt 0.42) { Add-Dot $Gfx $Cream (0.07 + 0.13 * $depth) $px $py (0.95 * $scale); continue }
    $rgb = $Cream
    if ($tintRoll -lt 0.3) { $rgb = $Gold } elseif ($tintRoll -gt 0.8) { $rgb = $Frost }
    $alpha = 0.26 + 0.74 * $depth; $size = (0.9 + $mag * 1.15) * (0.62 + 0.5 * $depth) * $scale
    if ($mag -gt 1.1) { Add-Dot $Gfx $rgb ($alpha * 0.1) $px $py ($size * 2.8) }
    Add-Dot $Gfx $rgb $alpha $px $py $size
    if ($mag -gt 1.3 -and $depth -gt 0.45) {
      $flare = New-Object System.Drawing.Pen (Get-Rgba $rgb ($alpha * 0.55)), 0.8
      $len = $size * 3.4
      $Gfx.DrawLine($flare, [single]($px - $len), [single]$py, [single]($px + $len), [single]$py)
      $Gfx.DrawLine($flare, [single]$px, [single]($py - $len), [single]$px, [single]($py + $len))
      $flare.Dispose()
    }
  }
}

function New-Canvas([int]$Width, [int]$Height) {
  $bmp = New-Object System.Drawing.Bitmap $Width, $Height
  $gfx = [System.Drawing.Graphics]::FromImage($bmp)
  $gfx.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $gfx.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  $gfx.Clear((Get-Rgba $Ink 1))
  @{ Bitmap = $bmp; Gfx = $gfx }
}

function Get-FirstFont([string[]]$Names) {
  $installed = (New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { $_.Name }
  foreach ($n in $Names) { if ($installed -contains $n) { return $n } }
  return $Names[-1]
}

function Add-Text($Gfx, [string]$Text, [string]$Family, [double]$Px, [System.Drawing.FontStyle]$Style, [int[]]$Rgb, [double]$X, [double]$Y) {
  $font = New-Object System.Drawing.Font -ArgumentList $Family, ([single]$Px), $Style, ([System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush (Get-Rgba $Rgb 1)
  $Gfx.DrawString($Text, $font, $brush, [single]$X, [single]$Y)
  $brush.Dispose(); $font.Dispose()
}

function Get-Spaced([string]$Text) { ($Text.ToCharArray() -join ' ') }

$serif = Get-FirstFont @('Old Standard TT', 'Cormorant Garamond', 'Palatino Linotype', 'Book Antiqua', 'Georgia')
$mono = Get-FirstFont @('Jost', 'Century Gothic', 'IBM Plex Mono', 'Consolas', 'Courier New')
$OutDir = (Resolve-Path $OutDir).Path

# --- Share image, 1200 x 630 ---
$w = 1200; $h = 630
$c = New-Canvas $w $h; $g = $c.Gfx
$pen = New-Object System.Drawing.Pen (Get-Rgba $Cream 0.05), 1
for ($ringR = 110; $ringR -lt 1300; $ringR += 110) { $g.DrawEllipse($pen, [single](885 - $ringR), [single](330 - $ringR), [single](2 * $ringR), [single](2 * $ringR)) }
$sky = New-Object System.Random 4242
for ($i = 0; $i -lt 220; $i++) { Add-Dot $g $Cream (0.06 + $sky.NextDouble() * 0.2) ($sky.NextDouble() * $w) ($sky.NextDouble() * $h) (0.5 + $sky.NextDouble() * 0.9) }
$pen.Color = Get-Rgba $Cream 0.24; $g.DrawRectangle($pen, 24, 24, $w - 49, $h - 49)
$pen.Color = Get-Rgba $Cream 0.10; $g.DrawRectangle($pen, 32, 32, $w - 65, $h - 65)
$pen.Dispose()
Add-Tree $g 885 152 388 0.6
Add-Sparkle $g 885 124 17 $false
$dot = [string][char]0x00B7
Add-Text $g ((Get-Spaced 'STELLAR') + "   $dot   " + (Get-Spaced 'CHRISTMAS 2026')) $mono 17 ([System.Drawing.FontStyle]::Regular) $Dim 84 196
Add-Text $g 'Arbor Stellaris' $serif 88 ([System.Drawing.FontStyle]::Regular) $Cream 76 228
Add-Text $g 'A Christmas tree charted' $serif 36 ([System.Drawing.FontStyle]::Italic) $Dim 82 346
Add-Text $g 'by its greetings' $serif 36 ([System.Drawing.FontStyle]::Italic) $Dim 82 390
Add-Text $g (Get-Spaced 'EVERY STAR IS A GREETING') $mono 15 ([System.Drawing.FontStyle]::Regular) $Gold 84 520
$c.Bitmap.Save((Join-Path $OutDir 'og-image.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $c.Bitmap.Dispose()

# --- Touch icon, 180 x 180 ---
$c = New-Canvas 180 180; $g = $c.Gfx
Add-Sparkle $g 90 92 60 $true
Add-Dot $g $Cream 0.9 140 40 4
Add-Dot $g $Frost 0.9 38 138 3.2
Add-Dot $g $Cream 0.5 44 46 2
Add-Dot $g $Cream 0.5 146 132 2
$c.Bitmap.Save((Join-Path $OutDir 'apple-touch-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $c.Bitmap.Dispose()

Write-Output "Wrote og-image.png and apple-touch-icon.png to $OutDir (serif: $serif, mono: $mono)"
