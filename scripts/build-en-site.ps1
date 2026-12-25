param(
  [switch]$IncludeCore,
  [switch]$SaveMergedDict
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$enDir = Join-Path $root 'en'
New-Item -ItemType Directory -Force -Path $enDir | Out-Null

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$cjkRx = [regex]'[\u4e00-\u9fff]'

# 1. Load dictionary from master-index + i18n-out chunks, or merged i18n-dict.json
$dict = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([System.StringComparer]::Ordinal)
$mergedPath = Join-Path $PSScriptRoot 'i18n-dict.json'
$masterPath = Join-Path $PSScriptRoot 'i18n-source\master-index.tsv'
$outDir = Join-Path $PSScriptRoot 'i18n-out'

if (Test-Path $mergedPath) {
  $existing = [System.IO.File]::ReadAllText($mergedPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
  foreach ($p in $existing.PSObject.Properties) {
    if (-not [string]::IsNullOrWhiteSpace($p.Value)) {
      $dict[$p.Name] = [string]$p.Value
    }
  }
}

if ((Test-Path $masterPath) -and (Test-Path $outDir)) {
  $idToZh = @{}
  foreach ($line in [System.IO.File]::ReadAllLines($masterPath, [System.Text.Encoding]::UTF8)) {
    $tab = $line.IndexOf("`t")
    if ($tab -gt 0) {
      $idToZh[$line.Substring(0, $tab).Trim()] = $line.Substring($tab + 1)
    }
  }
  $chunkFiles = Get-ChildItem -Path $outDir -Filter 'chunk-*.tsv' | Sort-Object Name
  foreach ($cf in $chunkFiles) {
    foreach ($line in [System.IO.File]::ReadAllLines($cf.FullName, [System.Text.Encoding]::UTF8)) {
      if ([string]::IsNullOrWhiteSpace($line)) { continue }
      $tab = $line.IndexOf("`t")
      if ($tab -gt 0) {
        $id = $line.Substring(0, $tab).Trim()
        $en = $line.Substring($tab + 1).Trim()
        if ($idToZh.ContainsKey($id) -and $en.Length -gt 0) {
          $dict[$idToZh[$id]] = $en
        }
      }
    }
  }
  # Also load optional patch file scripts/i18n-out/patch-*.tsv
  $patchFiles = Get-ChildItem -Path $outDir -Filter 'patch-*.tsv' -ErrorAction SilentlyContinue | Sort-Object Name
  foreach ($pf in $patchFiles) {
    foreach ($line in [System.IO.File]::ReadAllLines($pf.FullName, [System.Text.Encoding]::UTF8)) {
      if ([string]::IsNullOrWhiteSpace($line)) { continue }
      $tab = $line.IndexOf("`t")
      if ($tab -gt 0) {
        $zhKey = $line.Substring(0, $tab).Trim()
        $enVal = $line.Substring($tab + 1).Trim()
        if ($zhKey.Length -gt 0 -and $enVal.Length -gt 0) {
          $dict[$zhKey] = $enVal
        }
      }
    }
  }
}

if ($SaveMergedDict -and $dict.Count -gt 0) {
  $ordered = [ordered]@{}
  foreach ($k in ($dict.Keys | Sort-Object)) { $ordered[$k] = $dict[$k] }
  $json = $ordered | ConvertTo-Json -Depth 2
  [System.IO.File]::WriteAllText($mergedPath, $json, $utf8NoBom)
  Write-Host "Saved merged dictionary ($($dict.Count) entries) to $mergedPath"
}

Write-Host "Loaded $($dict.Count) translation entries."

$corePages = @(
  'index.html','about.html','products.html','contact.html','news.html',
  'showcase.html','support.html','partners.html','tools.html',
  'video-conferencing-solution.html','mtr-solution.html','display-projection-solution.html',
  'led-wall-solution.html','wifi-solution.html','ippbx-solution.html','erp-solution.html'
)

$htmlFiles = Get-ChildItem -Path $root -File -Filter '*.html' | Where-Object {
  $_.Name -notin @('admin.html','404.html') -and ($IncludeCore -or ($_.Name -notin $corePages))
} | Sort-Object Name

$missing = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)

function Normalize-Key([string]$s) {
  return (($s -replace '[\r\n\t]+', ' ') -replace ' {2,}', ' ').Trim()
}

function Lookup-Trans([string]$rawStr, [string]$mode) {
  $key = Normalize-Key $rawStr
  if ($dict.ContainsKey($key)) {
    $val = $dict[$key]
  } else {
    [void]$missing.Add($key)
    return $rawStr
  }
  switch ($mode) {
    'text' {
      $lead = ''
      $trail = ''
      if ($rawStr -match '^(\s+)') { $lead = $Matches[1] }
      if ($rawStr -match '(\s+)$') { $trail = $Matches[1] }
      return "$lead$val$trail"
    }
    'attr_dbl' {
      return ($val -replace '"', '&quot;')
    }
    'attr_sgl' {
      return ($val -replace "'", '&#39;')
    }
    'js_dbl' {
      $safe = $val -replace '\\', '\\\\' -replace '"', '\"'
      return $safe
    }
    'js_sgl' {
      $safe = $val -replace '\\', '\\\\' -replace "'", "\'"
      return $safe
    }
    default {
      return $val
    }
  }
}

$scriptBlockRx = [regex]'(?is)(<script\b[^>]*>)([\s\S]*?)(</script>)'
$styleBlockRx = [regex]'(?is)(<style\b[^>]*>)([\s\S]*?)(</style>)'
$textNodeRx = [regex]'(?<=>)([^<>]+)(?=<)'
$attrDblRx = [regex]'="([^"]*[\u4e00-\u9fff][^"]*)"'
$attrSglRx = [regex]"='([^']*[\u4e00-\u9fff][^']*)'"
$jsStrRx = [regex]"'([^'\r\n]*[\u4e00-\u9fff][^'\r\n]*)'|`"([^`"\r\n]*[\u4e00-\u9fff][^`"\r\n]*)`""

$count = 0
$filesWithCjk = 0

foreach ($f in $htmlFiles) {
  $html = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  $slug = if ($f.Name -eq 'index.html') { '' } else { [System.IO.Path]::GetFileNameWithoutExtension($f.Name) }
  $zhUrl = if ($slug -eq '') { 'https://enzo.com.tw/' } else { "https://enzo.com.tw/$slug" }
  $enUrl = if ($slug -eq '') { 'https://enzo.com.tw/en/' } else { "https://enzo.com.tw/en/$slug" }

  # Strip HTML comments containing CJK
  $html = [regex]::Replace($html, '<!--[\s\S]*?-->', {
    param($m)
    if ($cjkRx.IsMatch($m.Value)) { return '' }
    return $m.Value
  })

  # Language & locale metadata
  $html = [regex]::Replace($html, '<html\s+lang="zh-Hant"', '<html lang="en"', 'IgnoreCase')
  $html = [regex]::Replace($html, '<meta\s+property="og:locale"\s+content="zh_TW"', '<meta property="og:locale" content="en_US"', 'IgnoreCase')
  $html = [regex]::Replace($html, '"inLanguage"\s*:\s*"zh-Hant"', '"inLanguage": "en"')

  # Remove any pre-existing hreflang links before injecting fresh ones
  $html = [regex]::Replace($html, '(?im)^\s*<link\s+rel="alternate"\s+hreflang="[^"]+"\s+href="[^"]+"\s*/?>\s*\r?\n?', '')

  # Rewrite canonical + inject bidirectional hreflang
  $hreflangBlock = "`n  <link rel=`"alternate`" hreflang=`"zh-Hant`" href=`"$zhUrl`" />`n  <link rel=`"alternate`" hreflang=`"en`" href=`"$enUrl`" />`n  <link rel=`"alternate`" hreflang=`"x-default`" href=`"$zhUrl`" />"
  $canonRx = [regex]'<link\s+rel="canonical"\s+href="https://enzo\.com\.tw/[^"]*"\s*/?>'
  if ($canonRx.IsMatch($html)) {
    $html = $canonRx.Replace($html, "<link rel=`"canonical`" href=`"$enUrl`" />$hreflangBlock", 1)
  } else {
    $html = $html -replace '</head>', "  <link rel=`"canonical`" href=`"$enUrl`" />$hreflangBlock`n</head>"
  }

  # Rewrite og:url
  $html = [regex]::Replace($html, '<meta\s+property="og:url"\s+content="https://enzo\.com\.tw/(?!en/)([^"]*)"', '<meta property="og:url" content="https://enzo.com.tw/en/$1"', 'IgnoreCase')

  # Rewrite relative asset / CSS / JS / data paths
  $html = [regex]::Replace($html, '(?<=[="' + "'" + '\(\s])(?<!https://enzo\.com\.tw/)(?<!\.\./)assets/', '../assets/')
  $html = [regex]::Replace($html, '(?<=[' + "'" + '"])(?:\./)?dark-theme\.css', '../dark-theme.css')
  $html = [regex]::Replace($html, '(?<=[' + "'" + '"])(?:\./)?theme-toggle\.js', '../theme-toggle.js')
  $html = [regex]::Replace($html, '(?<=[' + "'" + '"])(?:\./)?data/(?!en/)', '../data/en/')
  $html = [regex]::Replace($html, '(?<=[' + "'" + '"])/data/(?!en/)', '/data/en/')

  # Temporarily stash <script> and <style> blocks while translating HTML nodes/attrs
  $stashed = New-Object 'System.Collections.Generic.List[string]'
  $html = $styleBlockRx.Replace($html, {
    param($m)
    $idx = $stashed.Count
    $stashed.Add($m.Value)
    return "___STASH_BLOCK_${idx}___"
  })
  $html = $scriptBlockRx.Replace($html, {
    param($m)
    $openTag = $m.Groups[1].Value
    $body = $m.Groups[2].Value
    $closeTag = $m.Groups[3].Value
    $isLdJson = $openTag -match 'ld\+json'
    if ($isLdJson) {
      # Rewrite internal page URLs in JSON-LD to /en/ (leave assets/ untouched)
      $body = [regex]::Replace($body, '"(url|item)"\s*:\s*"https://enzo\.com\.tw/(?!en/|assets/)([^"]*)"', '"$1": "https://enzo.com.tw/en/$2"')
    }
    # Translate quoted strings inside script blocks containing CJK
    $body = $jsStrRx.Replace($body, {
      param($jm)
      if ($jm.Groups[1].Success) {
        $translated = Lookup-Trans $jm.Groups[1].Value 'js_sgl'
        return "'$translated'"
      } else {
        $translated = Lookup-Trans $jm.Groups[2].Value 'js_dbl'
        return "`"$translated`""
      }
    })
    $idx = $stashed.Count
    $stashed.Add("$openTag$body$closeTag")
    return "___STASH_BLOCK_${idx}___"
  })

  # Translate HTML attribute values containing CJK
  $html = $attrDblRx.Replace($html, {
    param($m)
    $translated = Lookup-Trans $m.Groups[1].Value 'attr_dbl'
    return "=`"$translated`""
  })
  $html = $attrSglRx.Replace($html, {
    param($m)
    $translated = Lookup-Trans $m.Groups[1].Value 'attr_sgl'
    return "='$translated'"
  })

  # Translate HTML text nodes containing CJK
  $html = $textNodeRx.Replace($html, {
    param($m)
    $raw = $m.Groups[1].Value
    if ($cjkRx.IsMatch($raw)) {
      return Lookup-Trans $raw 'text'
    }
    return $raw
  })

  # Restore stashed <script> and <style> blocks
  for ($i = $stashed.Count - 1; $i -ge 0; $i--) {
    $html = $html.Replace("___STASH_BLOCK_${i}___", $stashed[$i])
  }

  # Clean up JS template-literal UI labels, escaped-inch edge cases, and CJK JS comments
  if ($cjkRx.IsMatch($html)) {
    # 1. Strip standalone CJK JS comments (lines starting with whitespace + // containing CJK)
    $html = [regex]::Replace($html, '(?m)^\s*//[^\r\n]*[\u4e00-\u9fff][^\r\n]*\r?\n?', '')

    # 2. Fix escaped/unescaped inch-quote edge cases in meta tags, JSON-LD, and inline JS arrays
    $edgeFixes = [ordered]@{
      'Supports 55"–98" 大型互動與商用顯示器，最大承重 120 kg，配備煞車萬向輪與內建置物托盤，彈性移動於會議室與教學空間。' = 'Supports 55-inch to 98-inch large interactive and commercial displays up to 120 kg, featuring lockable caster wheels and built-in shelf tray for flexible room mobility.'
      'Jabra PanaCast 50 VBS — All-in-One Android 180° Panoramic Video System (with 10.1" 觸控面板） | 恩左科技' = 'Jabra PanaCast 50 VBS — All-in-One Android 180° Panoramic Video System (with 10.1-inch Touch Controller) | Enzo Technology'
      'Poly VVX 350 / VVX 450 — Classic VVX x50 Mid-Range & Executive Color IP Phones (6-Line 3.5-inch" VVX 350 / 12 線 4.3" VVX 450） | 恩左科技' = 'Poly VVX 350 / VVX 450 — Classic VVX x50 Mid-Range & Executive Color IP Phones (6-Line 3.5-inch VVX 350 / 12-Line 4.3-inch VVX 450) | Enzo Technology'
      '43-inch" 至 98\"to 98-inch' = '43-inch to 98-inch'
      '43-inch\" 至 98\"to 98-inch' = '43-inch to 98-inch'
      '4-inch" 觸控 · Android 13 · Teams 認證' = '4-inch Touch · Android 13 · Teams Certified'
      '7-inch" 觸控大屏 · Android 13 · Teams 旗艦' = '7-inch Large Touch · Android 13 · Teams Flagship'
      '2.4-inch" 彩屏 · Gigabit' = '2.4-inch Color Screen · Gigabit'
      '3.7-inch" 大屏 · 雙 USB' = '3.7-inch Large Display · Dual USB'
      '4.3-inch" 彩屏 · 雙 USB' = '4.3-inch Color Display · Dual USB'
      '7-inch" 彩色觸控 · 16 線路' = '7-inch Color Touch · 16 Lines'
      '4.3-inch" 可調彩屏 · Wi-Fi + 藍牙' = '4.3-inch Adjustable Color · Wi-Fi + Bluetooth'
      '7-inch" 可調觸控 · Wi-Fi + 藍牙' = '7-inch Adjustable Touch · Wi-Fi + Bluetooth'
      '7-inch" 觸控' = '7-inch Touch'
      '(10.1-inch)" 觸控屏＋UC Engine）' = '(10.1-inch Touch Screen + UC Engine)'
      'Includes 10.1-inch" 觸控板' = 'Includes 10.1-inch Touch Controller'
      '2.3-inch" 背光屏 · PoE / Gigabit' = '2.3-inch Backlit Display · PoE / Gigabit'
      '2.4-inch" 彩屏 · 4 線路 · 2000mAh 電池' = '2.4-inch Color Screen · 4 Lines · 2000mAh Battery'
      # Hub JS template-literal counts & CTA buttons
      '款 ${brandDisplayName} 產品' = '${brandDisplayName} products'
      '項 ${brandDisplayName} 產品' = '${brandDisplayName} products'
      '個 ${brandDisplayName} 產品系列（共' = '${brandDisplayName} series ('
      '款機型）' = ' models total)'
      '款 Cisco 主力視訊系統' = 'Cisco flagship video systems'
      '款 Jabra 產品' = 'Jabra products'
      '款設備' = 'devices'
      '款 Logitech 主力產品' = 'Logitech flagship products'
      '款 Poly 主力產品' = 'Poly flagship products'
      '款 Poly 原廠配件' = 'official Poly accessories'
      '款 Yealink 原廠配件' = 'official Yealink accessories'
      '組 HP Poly 耳麥系列' = 'HP Poly headset series'
      '組 Poly 耳麥系列' = 'Poly headset series'
      '個系列（共' = 'series ('
      '款型號）' = ' models total)'
      '款 Samsung 商用產品' = 'Samsung commercial products'
      '款 Yealink 產品' = 'Yealink products'
      '款話機' = 'IP phones'
      '顯示 <strong' = 'Showing <strong'
      '查看完整規格與型號對照' = 'View Specs & Comparison'
      '查看完整規格頁' = 'View Full Specs'
      '查看完整規格' = 'View Full Specs'
      '完整介紹與規格' = 'Overview & Specs'
      '系列介紹與規格' = 'Series Overview & Specs'
      '詢問此配件報價' = 'Request Accessory Quote'
      '原廠授權供貨' = 'Authorized Supply'
      '企業採購詢價' = 'Request Enterprise Quote'
      '會議室配件詢價' = 'Inquire Accessories'
      '線上諮詢' = 'Contact Sales'
      '預約規劃' = 'Book Consultation'
      '企業報價' = 'Request Quote'
      '預約展示' = 'Book Demo'
      '洽詢 IP-PBX 整合與報價' = 'Inquire IP-PBX Integration & Quote'
      '洽詢 ${p.name} 整合與報價' = 'Inquire ${p.name} Quote'
      '>詢價<' = '>Quote<'
      "`n              詢價`n" = "`n              Quote`n"
      "`r`n              詢價`r`n" = "`r`n              Quote`r`n"
      # Work Whiteboard JS template strings
      '已連結 Google（最後同步 ${lastSyncTimeStr}）' = 'Connected to Google (Last sync ${lastSyncTimeStr})'
      '同步完成：${calCount} 筆行事曆、${taskCount} 筆 Google Tasks' = 'Sync complete: ${calCount} calendar events, ${taskCount} Google Tasks'
      '${currentYear} 年 ${currentMonth + 1} 月' = '${currentYear}-${String(currentMonth + 1).padStart(2, "0")}'
      '${doneMonthTasks} / ${totalMonthTasks} 完成 (${pct}%)' = '${doneMonthTasks} / ${totalMonthTasks} done (${pct}%)'
      '+ 還有 ${tasks.length - maxVisible} 項' = '+ ${tasks.length - maxVisible} more'
      '>+ 新增<' = '>+ Add<'
      '>管理<' = '>Manage<'
      '${y} 年 ${m} 月 ${d} 日（${WEEKDAYS_ZH[jsDay]}）' = '${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}'
      '共 ${arr.length} 項' = '${arr.length} items'
      '>編輯<' = '>Edit<'
      '>刪除<' = '>Delete<'
      '已匯出 ${count} 筆本月事項為 .ics 行事曆檔' = 'Exported ${count} monthly items to .ics calendar file'
    }
    foreach ($ek in $edgeFixes.Keys) {
      if ($html.Contains($ek)) {
        $html = $html.Replace($ek, $edgeFixes[$ek])
      }
    }
  }

  $outPath = Join-Path $enDir $f.Name
  [System.IO.File]::WriteAllText($outPath, $html, $utf8NoBom)
  $count++
  if ($cjkRx.IsMatch($html)) { $filesWithCjk++ }
}

$missingPath = Join-Path $PSScriptRoot 'i18n-missing.tsv'
if ($missing.Count -gt 0) {
  $missLines = New-Object 'System.Collections.Generic.List[string]'
  $i = 1
  foreach ($m in ($missing | Sort-Object)) {
    $missLines.Add(("{0:D5}`t{1}" -f $i, $m))
    $i++
  }
  [System.IO.File]::WriteAllLines($missingPath, $missLines, $utf8NoBom)
} elseif (Test-Path $missingPath) {
  Remove-Item -Force $missingPath
}

Write-Host "BUILT=$count FILES_WITH_CJK=$filesWithCjk MISSING_STRINGS=$($missing.Count)"
