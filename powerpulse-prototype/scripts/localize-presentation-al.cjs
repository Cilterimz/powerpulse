const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

const source = path.resolve(__dirname, '..', 'PowerPulse-Hackathon-Pitch-Updated.pptx');
const output = path.resolve(__dirname, '..', 'PowerPulse-Hackathon-Pitch-Shqip.pptx');

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function setText(slideXml, shapeName, value) {
  const pattern = new RegExp(
    `(<p:sp>(?:(?!<p:sp>)[\\s\\S])*?<p:cNvPr\\s+[^>]*name="${shapeName}"(?:(?!<p:sp>)[\\s\\S])*?</p:sp>)`
  );
  return slideXml.replace(pattern, (shape) => {
    let written = false;
    return shape.replace(/(<a:t>)([\s\S]*?)(<\/a:t>)/g, (match, open, oldValue, close) => {
      if (written) return `${open}${close}`;
      written = true;
      return `${open}${escapeXml(value)}${close}`;
    });
  });
}

const nav = { 'Text 4': 'Funksionet', 'Text 6': 'Kursimet', 'Text 8': 'Si funksionon' };
const copy = {
  1: {
    'Text 11': 'ENERGJI MË E ZGJUAR PËR ÇDO SHTËPI',
    'Text 12': 'Kupto ku shkon energjia në shtëpi, përpara se të vijë fatura.',
    'Text 13': 'PowerPulse e kthen konsumin e energjisë në udhëzime të qarta, në kohë reale. Ndiq pajisjet, zbulo zakonet e kushtueshme, reago ndaj pikut dhe shpërblehu kur kursen.',
    'Text 15': 'Fillo kursimin', 'Text 17': 'Shiko funksionet', 'Text 19': 'Përdorim live', 'Text 21': 'Parashikim kostoje', 'Text 23': 'Shpërblime kursimi',
    'Text 27': 'Përdorim i ulët', 'Text 29': 'Ngarkesa tani', 'Text 31': 'Kosto e sotme: EUR 1.24', 'Text 33': 'Sot', 'Text 36': 'Koha ideale', 'Text 37': 'Natën',
    'Text 40': 'Frigoriferi', 'Text 41': '500 W aktiv', 'Text 42': 'Ndezur', 'Text 45': 'Laptopi', 'Text 46': '70 W aktiv', 'Text 47': 'Ndezur', 'Text 50': 'Lavastovilja', 'Text 51': 'Përdore më vonë për të kursyer', 'Text 52': 'Fikur',
    'Text 53': 'PREZANTIM PËR JURINË E HACKATHON-IT',
  },
  2: {
    'Text 11': 'PROBLEMI', 'Text 12': 'Shumica e familjeve e kuptojnë shpërdorimin vetëm kur vjen fatura mujore.',
    'Text 13': 'Atëherë është vonë për të ndryshuar rezultatin. Familjet kanë nevojë për informacion të qartë në momentin kur një vendim mund të ulë koston.',
    'Text 17': 'PA QARTËSI', 'Text 18': 'Matësi tregon një numër, por jo pajisjen që po shkakton rritjen e konsumit.',
    'Text 22': 'PA KOHËZIM', 'Text 23': 'Përdoruesit nuk e dinë kur pajisjet me fuqi të lartë kushtojnë më pak.',
    'Text 27': 'PA MOTIVIM', 'Text 28': 'Ndryshimet e vogla nuk duken; prandaj zakonet e mira nuk zgjasin.',
    'Text 30': 'PowerPulse lidh konsumin e energjisë me veprimin e dobishëm.',
  },
  3: {
    'Text 11': 'ZGJIDHJA', 'Text 12': 'Një pamje e qartë e energjisë së shtëpisë.',
    'Text 13': 'Ekrani kryesor përgjigjet brenda sekondash: Çfarë është ndezur? Sa po kushton? Cili është veprimi më i mirë tani?',
    'Text 17': 'Përdorim i ulët', 'Text 19': 'Ngarkesa tani', 'Text 21': 'Kosto e sotme: EUR 1.24', 'Text 23': 'Sot', 'Text 26': 'Koha ideale', 'Text 27': 'Natën',
    'Text 30': 'Frigoriferi', 'Text 31': '500 W aktiv', 'Text 32': 'Ndezur', 'Text 35': 'Laptopi', 'Text 36': '70 W aktiv', 'Text 37': 'Ndezur', 'Text 40': 'Lavastovilja', 'Text 41': 'Përdore më vonë për të kursyer', 'Text 42': 'Fikur',
    'Text 44': 'NGARKESA LIVE', 'Text 46': 'Konsumi aktual i shtëpisë, jo vetëm një numër i paqartë nga matësi.',
    'Text 48': 'KOSTOJA SOT', 'Text 50': 'Një vlerësim në euro e bën ndikimin menjëherë të kuptueshëm.',
    'Text 52': 'KOHA IDEALE', 'Text 53': 'Natën', 'Text 54': 'Sugjerimi i thjeshtë tregon kur pajisjet fleksibile kushtojnë më pak.',
  },
  4: {
    'Text 11': 'GJITHÇKA NË NJË PAMJE', 'Text 12': 'Kupto shtëpinë pa lexuar matësin.',
    'Text 13': 'I ndërtuar për familje, jo për ekspertë energjie. PowerPulse shpjegon konsumin me gjuhë të thjeshtë dhe e bën kursimin të matshëm.',
    'Text 17': 'Panel energjie live', 'Text 18': 'Ngarkesa, përdorimi ditor dhe kostoja e vlerësuar shihen menjëherë.',
    'Text 22': 'Pajisjet', 'Text 23': 'Ndiq pajisjet aktive, krahaso fuqinë dhe gjej çfarë konsumon më shumë.',
    'Text 27': 'Koha më e mirë', 'Text 28': 'Mëso kur pajisjet me fuqi të lartë kanë kosto më të ulët.',
    'Text 32': 'Sfida kursimi në pik', 'Text 33': 'Objektivi i qartë dhe shpërblimi e kthejnë ngarkesën e lartë në veprim.',
    'Text 35': 'PARIMI I DIZAJNIT', 'Text 36': 'Shpjego energjinë përmes vendimeve të përditshme, jo paneleve teknike.',
  },
  5: {
    'Text 11': 'NDËRTUAR RRETH SJELLJES', 'Text 12': 'Nga vetëdija te veprimi brenda sekondash.',
    'Text 13': 'PowerPulse e vendos informacionin pranë momentit që ka rëndësi: tregon ndikimin, sugjeron ndryshimin dhe e bën progresin të dukshëm.',
    'Text 17': 'Shiko ndryshimin', 'Text 18': 'Ngarkesa dhe kostoja reagojnë kur pajisja ndizet ose fiket.',
    'Text 23': 'Merr sugjerimin', 'Text 24': 'Udhëzimi i qartë tregon çfarë mund të presë ose të fiket.',
    'Text 29': 'Vepro', 'Text 30': 'Zhvendos përdorimin fleksibil në tarifën e natës ose ule ngarkesën tani.',
    'Text 35': 'Krijo zakonin', 'Text 36': 'Pikët dhe sfidat e bëjnë kursimin të përsëritshëm.',
    'Text 38': 'Aplikacioni e bën ndikimin të dukshëm kur veprimi ende mund ta ndryshojë rezultatin.',
  },
  6: {
    'Text 11': 'SFIDA E KURSIMIT NË PIK', 'Text 12': 'Ktheje momentin e ngarkesës së lartë në veprim konkret.',
    'Text 13': 'Në vend të një alarmi që injorohet, PowerPulse jep objektiv të arritshëm, hapa të thjeshtë dhe arsye të qartë për të vepruar.',
    'Text 17': 'Alarm piku', 'Text 19': 'Ule me', 'Text 21': 'Kërkesë e lartë tani', 'Text 22': 'Fik pajisjet e rënda', 'Text 23': 'Fitimi më i shpejtë',
    'Text 25': 'Lëre lavastoviljen për natën', 'Text 26': 'Kosto më e ulët', 'Text 28': 'Fito pikë shpërblimi', 'Text 29': '50 pikë',
    'Text 31': 'ALARM PIKU', 'Text 32': 'Ule me 300 W', 'Text 35': '72% e objektivit lidhet me veprime të lehta',
    'Text 36': 'Fik pajisjet e rënda', 'Text 37': 'Fitimi më i shpejtë', 'Text 38': 'Lëre lavastoviljen për natën', 'Text 39': 'Kosto më e ulët', 'Text 40': 'Fito pikë shpërblimi', 'Text 41': '50 pikë',
  },
  7: {
    'Text 11': 'PËRMBLEDHJE', 'Text 12': 'PowerPulse e bën energjinë e shtëpisë të dukshme, personale dhe më të lehtë për t’u përmirësuar.',
    'Text 13': 'Një produkt praktik për një problem të përditshëm: kupto çfarë po konsumon, vepro para se të rritet kostoja dhe ndërto zakone më të mira me kohë.',
    'Text 15': 'SHIKO', 'Text 16': 'Përdorimin live të pajisjeve dhe vlerësimin e kostos.',
    'Text 18': 'VEPRO', 'Text 19': 'Sugjerime që e bëjnë vendimin e radhës të qartë.',
    'Text 21': 'KURSE', 'Text 22': 'Sfida dhe shpërblime që forcojnë zakonet.',
    'Text 24': 'DEMO LIVE', 'Text 25': 'Shfaq ngarkesën  >  gjej pajisjet aktive  >  reago ndaj pikut  >  shpjego shpërblimin.',
    'Text 27': 'Energjia e shtëpisë, e qartë.',
  },
  8: {
    'Text 11': 'ÇFARË OFRON PROTOTIPI', 'Text 12': 'Nga ndjekja e pajisjes te veprimi i qartë.',
    'Text 13': 'PowerPulse e kthen të dhënën e energjisë në një proces praktik kursimi: mat përdorimin, shpjegon ndikimin dhe ndihmon familjen të reagojë.',
    'Text 15': 'NDIQ', 'Text 16': 'Ndez ose fik pajisjet, shiko watt-et e kWh dhe identifiko konsumuesin kryesor.',
    'Text 18': 'PLANIFIKO', 'Text 19': 'Llogarit koston ditë/natë dhe planifiko pajisjet e fuqishme në orët më të lira.',
    'Text 21': 'PARASHIKO', 'Text 22': 'Projekto faturën mujore, ndiq buxhetin dhe shiko kursimin nga 10% ulje.',
    'Text 24': 'KAPACITETET E PROTOTIPIT', 'Text 25': 'Histori përdorimi  >  grafikë  >  rekomandime  >  alarme pajisjesh  >  raport mujor i ndashëm.',
    'Text 27': 'Energjia e shtëpisë, e qartë.',
  },
  9: {
    'Text 11': 'GATI PËR NJË PILOT REAL', 'Text 12': 'I dobishëm sot, privat si parazgjedhje dhe i gatshëm të lidhet nesër.',
    'Text 13': 'Prototipi ruan të dhënat e familjes në pajisje dhe përfshin hyrje e sinkronizim në cloud, duke krijuar bazë reale për një pilot.',
    'Text 15': 'RUAJ', 'Text 16': 'Mbaj pajisjet, përdorimin, buxhetet, planifikimet, shpërblimet dhe njoftimet mes sesioneve.',
    'Text 18': 'ANGAZHO', 'Text 19': 'Përdor njoftime të zgjuara, sfida në pik, pikë, seri ditësh dhe shenja arritjeje për të forcuar zakonet.',
    'Text 21': 'ZGJERO', 'Text 22': 'Lidhu me matës ose priza inteligjente dhe përmirëso parashikimet me të dhëna reale.',
    'Text 24': 'HAPI I ARDHSHËM', 'Text 25': 'Pilot me familje  >  mat ndryshimin e sjelljes  >  vlerëso kursimet  >  përmirëso përvojën.',
    'Text 27': 'Energjia e shtëpisë, e qartë.',
  },
};

async function main() {
  const zip = await JSZip.loadAsync(fs.readFileSync(source));
  for (const [number, replacements] of Object.entries(copy)) {
    const entry = `ppt/slides/slide${number}.xml`;
    let slide = await zip.file(entry).async('string');
    for (const [shapeName, value] of Object.entries({ ...nav, ...replacements })) {
      slide = setText(slide, shapeName, value);
    }
    zip.file(entry, slide);
  }
  fs.writeFileSync(output, await zip.generateAsync({ type: 'nodebuffer' }));
  console.log(`Created ${output}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
