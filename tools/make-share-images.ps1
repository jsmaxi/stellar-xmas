# Draws the touch icon (apple-touch-icon.png).
# The social share image (og-image.png) has lettering in the site's web fonts, which this computer does not have,
# so it is drawn in a browser instead: see tools/make-share-image.mjs.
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

function New-Canvas([int]$Width, [int]$Height) {
  $bmp = New-Object System.Drawing.Bitmap $Width, $Height
  $gfx = [System.Drawing.Graphics]::FromImage($bmp)
  $gfx.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $gfx.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  $gfx.Clear((Get-Rgba $Ink 1))
  @{ Bitmap = $bmp; Gfx = $gfx }
}

$OutDir = (Resolve-Path $OutDir).Path

# --- Touch icon, 180 x 180 ---
$c = New-Canvas 180 180; $g = $c.Gfx
Add-Sparkle $g 90 92 60 $true
Add-Dot $g $Cream 0.9 140 40 4
Add-Dot $g $Frost 0.9 38 138 3.2
Add-Dot $g $Cream 0.5 44 46 2
Add-Dot $g $Cream 0.5 146 132 2
$c.Bitmap.Save((Join-Path $OutDir 'apple-touch-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $c.Bitmap.Dispose()

Write-Output "Wrote apple-touch-icon.png to $OutDir"
