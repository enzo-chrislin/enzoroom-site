$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$today = Get-Date -Format 'yyyy-MM-dd'

$htmlFiles = Get-ChildItem -Path $root -File -Filter '*.html' | Where-Object {
  $_.Name -notin @('admin.html','404.html','work-whiteboard.html')
} | Sort-Object Name

$updatedZh = 0
foreach ($f in $htmlFiles) {
  $slug = if ($f.Name -eq 'index.html') { '' } else { [System.IO.Path]::GetFileNameWithoutExtension($f.Name) }
  $zhUrl = if ($slug -eq '') { 'https://enzo.com.tw/' } else { "https://enzo.com.tw/$slug" }
  $enUrl = if ($slug -eq '') { 'https://enzo.com.tw/en/' } else { "https://enzo.com.tw/en/$slug" }

  $raw = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  $clean = [regex]::Replace($raw, '(?im)^\s*<link\s+rel="alternate"\s+hreflang="[^"]+"\s+href="[^"]+"\s*/?>\s*\r?\n?', '')
  $hreflangBlock = "`n  <link rel=`"alternate`" hreflang=`"zh-Hant`" href=`"$zhUrl`" />`n  <link rel=`"alternate`" hreflang=`"en`" href=`"$enUrl`" />`n  <link rel=`"alternate`" hreflang=`"x-default`" href=`"$zhUrl`" />"

  $canonRx = [regex]'(<link\s+rel="canonical"\s+href="https://enzo\.com\.tw/[^"]*"\s*/?>)'
  if ($canonRx.IsMatch($clean)) {
    $newHtml = $canonRx.Replace($clean, "`$1$hreflangBlock", 1)
  } else {
    $newHtml = $clean -replace '</head>', "  <link rel=`"canonical`" href=`"$zhUrl`" />$hreflangBlock`n</head>"
  }

  if ($newHtml -ne $raw) {
    [System.IO.File]::WriteAllText($f.FullName, $newHtml, $utf8NoBom)
    $updatedZh++
  }
}

# Build clean bilingual sitemap.xml covering all root zh-Hant pages and all /en/ pages
$sitemapPath = Join-Path $root 'sitemap.xml'
$existingLastmod = @{}
$existingPrio = @{}
$existingFreq = @{}
if (Test-Path $sitemapPath) {
  try {
    [xml]$oldXml = [System.IO.File]::ReadAllText($sitemapPath, [System.Text.Encoding]::UTF8)
    foreach ($u in $oldXml.urlset.url) {
      if ($u.loc) {
        $existingLastmod[$u.loc] = $u.lastmod
        $existingPrio[$u.loc] = $u.priority
        $existingFreq[$u.loc] = $u.changefreq
      }
    }
  } catch {}
}

$coreSlugs = @('','products','showcase','about','news','support','contact','partners','tools',
  'video-conferencing-solution','mtr-solution','display-projection-solution',
  'led-wall-solution','wifi-solution','ippbx-solution','erp-solution')

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('<?xml version="1.0" encoding="UTF-8"?>')
[void]$sb.AppendLine('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">')

function Append-UrlEntry([string]$loc, [string]$zhUrl, [string]$enUrl, [string]$slug) {
  $lm = if ($existingLastmod.ContainsKey($loc) -and $existingLastmod[$loc]) { $existingLastmod[$loc] } else { $today }
  $pr = if ($existingPrio.ContainsKey($loc) -and $existingPrio[$loc]) { $existingPrio[$loc] }
        elseif ($slug -eq '') { '1.0' }
        elseif ($slug -in $coreSlugs) { '0.9' }
        elseif ($slug -notlike 'product-*') { '0.8' }
        else { '0.7' }
  $cf = if ($existingFreq.ContainsKey($loc) -and $existingFreq[$loc]) { $existingFreq[$loc] }
        elseif ($slug -in @('','products','news')) { 'weekly' }
        else { 'monthly' }
  [void]$sb.AppendLine('  <url>')
  [void]$sb.AppendLine("    <loc>$loc</loc>")
  [void]$sb.AppendLine("    <xhtml:link rel=`"alternate`" hreflang=`"zh-Hant`" href=`"$zhUrl`" />")
  [void]$sb.AppendLine("    <xhtml:link rel=`"alternate`" hreflang=`"en`" href=`"$enUrl`" />")
  [void]$sb.AppendLine("    <xhtml:link rel=`"alternate`" hreflang=`"x-default`" href=`"$zhUrl`" />")
  [void]$sb.AppendLine("    <lastmod>$lm</lastmod>")
  [void]$sb.AppendLine("    <changefreq>$cf</changefreq>")
  [void]$sb.AppendLine("    <priority>$pr</priority>")
  [void]$sb.AppendLine('  </url>')
}

$enDir = Join-Path $root 'en'
$totalUrls = 0
foreach ($f in $htmlFiles) {
  $slug = if ($f.Name -eq 'index.html') { '' } else { [System.IO.Path]::GetFileNameWithoutExtension($f.Name) }
  $zhUrl = if ($slug -eq '') { 'https://enzo.com.tw/' } else { "https://enzo.com.tw/$slug" }
  $enUrl = if ($slug -eq '') { 'https://enzo.com.tw/en/' } else { "https://enzo.com.tw/en/$slug" }
  Append-UrlEntry $zhUrl $zhUrl $enUrl $slug
  $totalUrls++
  if (Test-Path (Join-Path $enDir $f.Name)) {
    Append-UrlEntry $enUrl $zhUrl $enUrl $slug
    $totalUrls++
  }
}

[void]$sb.AppendLine('</urlset>')
[System.IO.File]::WriteAllText($sitemapPath, $sb.ToString(), $utf8NoBom)

Write-Host "HREFLANG_UPDATED_ZH=$updatedZh SITEMAP_URLS=$totalUrls"
