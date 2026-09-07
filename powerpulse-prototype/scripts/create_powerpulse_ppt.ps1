$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$outFile = Join-Path $root "PowerPulse_Prezantimi_SQ.pptx"
$buildDir = Join-Path $root ".pptx_build"

if (Test-Path $buildDir) {
  Remove-Item -LiteralPath $buildDir -Recurse -Force
}
New-Item -ItemType Directory -Path $buildDir | Out-Null

function Write-Utf8NoBom($path, $content) {
  $dir = Split-Path -Parent $path
  if (!(Test-Path $dir)) {
    New-Item -ItemType Directory -Path $dir | Out-Null
  }
  $encoding = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($path, $content, $encoding)
}

function X($text) {
  return [System.Security.SecurityElement]::Escape([string]$text)
}

function TextParagraph($text, $size, $color, $bold = $false) {
  $b = if ($bold) { '<a:b/>' } else { '' }
  return @"
<a:p>
  <a:r>
    <a:rPr lang="sq-AL" sz="$size" dirty="0">$b<a:solidFill><a:srgbClr val="$color"/></a:solidFill></a:rPr>
    <a:t>$(X $text)</a:t>
  </a:r>
  <a:endParaRPr lang="sq-AL" sz="$size" dirty="0"/>
</a:p>
"@
}

function Shape($id, $name, $x, $y, $cx, $cy, $paragraphs) {
  return @"
<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="$id" name="$name"/>
    <p:cNvSpPr txBox="1"/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm>
      <a:off x="$x" y="$y"/>
      <a:ext cx="$cx" cy="$cy"/>
    </a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
    <a:ln><a:noFill/></a:ln>
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" anchor="t"/>
    <a:lstStyle/>
    $paragraphs
  </p:txBody>
</p:sp>
"@
}

function Panel($id, $name, $x, $y, $cx, $cy, $fill, $line = "22304A") {
  return @"
<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="$id" name="$name"/>
    <p:cNvSpPr/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm>
      <a:off x="$x" y="$y"/>
      <a:ext cx="$cx" cy="$cy"/>
    </a:xfrm>
    <a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>
    <a:solidFill><a:srgbClr val="$fill"/></a:solidFill>
    <a:ln w="12700"><a:solidFill><a:srgbClr val="$line"/></a:solidFill></a:ln>
  </p:spPr>
</p:sp>
"@
}

$slides = @(
  @{
    Title = "PowerPulse"
    Subtitle = "Energjia në shtëpi bëhet e dukshme para se të vijë fatura."
    Bullets = @(
      "Live load, kosto, parashikim fature",
      "Sugjerime sipas tarifës ditë/natë",
      "Sfida kursimi dhe rewards"
    )
  },
  @{
    Title = "Problemi"
    Subtitle = "Përdoruesit e kuptojnë konsumin shumë vonë."
    Bullets = @(
      "Fatura vjen pasi sjellja e shtrenjtë ka ndodhur",
      "kWh janë të vështira për përdorues normalë",
      "Nuk dihet cila pajisje po shkakton kosto",
      "Rrjeti ka nevojë për ulje ngarkese gjatë pikut"
    )
  },
  @{
    Title = "Zgjidhja"
    Subtitle = "Nga të dhënat te veprimi, brenda një aplikacioni."
    Bullets = @(
      "Dashboard në kohë reale për ngarkesë dhe kosto",
      "Tracking në nivel pajisjeje",
      "Parashikim i faturës mujore",
      "Planifikim i pajisjeve në tarifa më të lira",
      "Insights, alerts, challenges dhe rewards"
    )
  },
  @{
    Title = "Demo e Produktit"
    Subtitle = "Rrjedha: shiko, kupto, vepro, ndërto zakone."
    Bullets = @(
      "Home: current load, today kWh, est. cost, budget forecast",
      "Appliances: shto, ndiz/fik, ndrysho wattage, schedule night",
      "Insights: charts, top appliance, forecast, CO2, health alerts",
      "Challenges: ul ngarkesën me target konkret",
      "Rewards: points, streaks dhe badges"
    )
  },
  @{
    Title = "Pse Ka Rëndësi"
    Subtitle = "Vlerë për familje dhe për kompani energjie."
    Bullets = @(
      "Familjet shmangin surprizat në faturë",
      "Utilities mund të ndikojnë në peak demand",
      "Rewards mund të lidhen me partnerë dhe programe ESG",
      "Mund të rritet drejt smart meters, smart plugs dhe utility APIs"
    )
  },
  @{
    Title = "Çfarë Kam Ndërtuar"
    Subtitle = "Një prototip funksional me mendim produkti dhe bazë teknike."
    Bullets = @(
      "React Native + Expo mobile app",
      "Zustand local-first state dhe persisted storage",
      "Tariff-aware calculations dhe bill forecasting",
      "Usage history, reports, notifications dhe challenges",
      "Supabase schema me row-level security"
    )
  },
  @{
    Title = "Hapat e Ardhshëm"
    Subtitle = "Nga prototip në pilot real."
    Bullets = @(
      "Integrim me smart meter ose smart plug",
      "Forecasting më i saktë nga histori reale",
      "Partner rewards me kompani energjie ose biznese lokale",
      "Pilot me familje për të matur ndryshimin e sjelljes"
    )
  },
  @{
    Title = "Mbyllja"
    Subtitle = "Njerëzit nuk mund të ulin diçka që nuk e shohin."
    Bullets = @(
      "PowerPulse e bën energjinë të dukshme",
      "E përkthen përdorimin në rekomandime praktike",
      "Mund të bëhet platformë për demand response dhe customer engagement"
    )
  }
)

Write-Utf8NoBom (Join-Path $buildDir "[Content_Types].xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>
  <Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>
$(($slides | ForEach-Object -Begin {$i=1} -Process {"  <Override PartName=`"/ppt/slides/slide$i.xml`" ContentType=`"application/vnd.openxmlformats-officedocument.presentationml.slide+xml`"/>"; $i++}) -join "`n")
</Types>
"@

Write-Utf8NoBom (Join-Path $buildDir "_rels/.rels") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>
"@

$slideIds = ($slides | ForEach-Object -Begin {$i=1} -Process {"    <p:sldId id=`"$([int](255 + $i))`" r:id=`"rId$($i + 1)`"/>"; $i++}) -join "`n"
$presRels = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
$(($slides | ForEach-Object -Begin {$i=1} -Process {"  <Relationship Id=`"rId$($i + 1)`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide`" Target=`"slides/slide$i.xml`"/>"; $i++}) -join "`n")
  <Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>
  <Relationship Id="rId100" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>
</Relationships>
"@

Write-Utf8NoBom (Join-Path $buildDir "ppt/presentation.xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
$slideIds
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="wide"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>
"@
Write-Utf8NoBom (Join-Path $buildDir "ppt/_rels/presentation.xml.rels") $presRels

Write-Utf8NoBom (Join-Path $buildDir "ppt/presProps.xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentationPr xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>
"@
Write-Utf8NoBom (Join-Path $buildDir "ppt/viewProps.xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:viewPr xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>
"@

Write-Utf8NoBom (Join-Path $buildDir "ppt/theme/theme1.xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="PowerPulse">
  <a:themeElements>
    <a:clrScheme name="PowerPulse">
      <a:dk1><a:srgbClr val="0B1220"/></a:dk1>
      <a:lt1><a:srgbClr val="EAF0FF"/></a:lt1>
      <a:dk2><a:srgbClr val="16233A"/></a:dk2>
      <a:lt2><a:srgbClr val="F7FAFF"/></a:lt2>
      <a:accent1><a:srgbClr val="4DA3FF"/></a:accent1>
      <a:accent2><a:srgbClr val="16BD66"/></a:accent2>
      <a:accent3><a:srgbClr val="FFD166"/></a:accent3>
      <a:accent4><a:srgbClr val="FF4D6D"/></a:accent4>
      <a:accent5><a:srgbClr val="7F92B8"/></a:accent5>
      <a:accent6><a:srgbClr val="22304A"/></a:accent6>
      <a:hlink><a:srgbClr val="4DA3FF"/></a:hlink>
      <a:folHlink><a:srgbClr val="7F92B8"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="PowerPulse">
      <a:majorFont><a:latin typeface="Aptos Display"/></a:majorFont>
      <a:minorFont><a:latin typeface="Aptos"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="PowerPulse">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>
"@

Write-Utf8NoBom (Join-Path $buildDir "ppt/slideMasters/slideMaster1.xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
  <p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles>
</p:sldMaster>
"@
Write-Utf8NoBom (Join-Path $buildDir "ppt/slideMasters/_rels/slideMaster1.xml.rels") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>
"@
Write-Utf8NoBom (Join-Path $buildDir "ppt/slideLayouts/slideLayout1.xml") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
</p:sldLayout>
"@
Write-Utf8NoBom (Join-Path $buildDir "ppt/slideLayouts/_rels/slideLayout1.xml.rels") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>
"@

for ($i = 0; $i -lt $slides.Count; $i++) {
  $s = $slides[$i]
  $slideNo = $i + 1
  $title = TextParagraph $s.Title 4300 "EAF0FF" $true
  $subtitle = TextParagraph $s.Subtitle 1900 "9DB0D8" $false
  $bullets = ($s.Bullets | ForEach-Object { TextParagraph "• $_" 1850 "EAF0FF" $false }) -join "`n"
  $footer = TextParagraph "PowerPulse | Hackathon Prototype" 1050 "5A7099" $false
  $slideXml = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="0B1220"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      $(Panel 2 "Accent" 0 0 152400 6858000 "16BD66" "16BD66")
      $(Panel 3 "MainPanel" 731520 823000 10728960 5210000 "101A2E" "22304A")
      $(Shape 4 "Title" 975360 1036320 9700000 720000 $title)
      $(Shape 5 "Subtitle" 975360 1783080 9300000 520000 $subtitle)
      $(Shape 6 "Bullets" 1112520 2667000 9400000 2600000 $bullets)
      $(Shape 7 "Footer" 975360 6035040 4300000 250000 $footer)
      $(Shape 8 "Number" 10668000 5852160 520000 300000 $(TextParagraph ("0" + $slideNo).Substring([Math]::Max(0, ("0" + $slideNo).Length - 2)) 1550 "4DA3FF" $true))
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>
"@
  Write-Utf8NoBom (Join-Path $buildDir "ppt/slides/slide$slideNo.xml") $slideXml
  Write-Utf8NoBom (Join-Path $buildDir "ppt/slides/_rels/slide$slideNo.xml.rels") @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>
"@
}

if (Test-Path $outFile) {
  Remove-Item -LiteralPath $outFile -Force
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($buildDir, $outFile)
Remove-Item -LiteralPath $buildDir -Recurse -Force

Write-Output "Created $outFile"
