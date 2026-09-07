const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

const source = path.resolve(__dirname, '..', 'PowerPulse-Hackathon-Pitch.pptx');
const output = path.resolve(__dirname, '..', 'PowerPulse-Hackathon-Pitch-Updated.pptx');

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function setText(shapeXml, shapeName, value) {
  const shapePattern = new RegExp(
    `(<p:sp>(?:(?!<p:sp>)[\\s\\S])*?<p:cNvPr\\s+[^>]*name="${shapeName}"(?:(?!<p:sp>)[\\s\\S])*?</p:sp>)`
  );
  return shapeXml.replace(shapePattern, (shape) => {
    let replaced = false;
    return shape.replace(/(<a:t>)([\s\S]*?)(<\/a:t>)/g, (match, open, oldValue, close) => {
      if (replaced) return `${open}${close}`;
      replaced = true;
      return `${open}${escapeXml(value)}${close}`;
    });
  });
}

function buildSlide(template, content) {
  let slide = template;
  for (const [shapeName, value] of Object.entries(content)) {
    slide = setText(slide, shapeName, value);
  }
  return slide;
}

async function main() {
  const zip = await JSZip.loadAsync(fs.readFileSync(source));
  const template = await zip.file('ppt/slides/slide7.xml').async('string');
  const templateRels = await zip.file('ppt/slides/_rels/slide7.xml.rels').async('string');

  const slides = [
    {
      number: '08',
      content: {
        'Text 9': '08',
        'Text 11': 'BUILT INTO THE PROTOTYPE',
        'Text 12': 'From appliance-level tracking to a clear next action.',
        'Text 13': 'PowerPulse already turns household energy data into a practical savings workflow: measure use, explain it, and help the household respond.',
        'Text 15': 'TRACK',
        'Text 16': 'Toggle appliances, see wattage and kWh, and identify the biggest consumer.',
        'Text 18': 'PLAN',
        'Text 19': 'Calculate day/night tariff costs and schedule high-power devices for cheaper hours.',
        'Text 21': 'FORECAST',
        'Text 22': 'Project the monthly bill, follow a budget, and show savings from a 10% reduction.',
        'Text 24': 'PROTOTYPE CAPABILITIES',
        'Text 25': 'Usage history  >  charts  >  rule-based insights  >  health alerts  >  shareable monthly report.',
      },
    },
    {
      number: '09',
      content: {
        'Text 9': '09',
        'Text 11': 'READY FOR A REAL-WORLD PILOT',
        'Text 12': 'Useful today, private by default, and designed to connect later.',
        'Text 13': 'The mobile prototype persists household data locally and includes an authenticated cloud-sync path, giving the product a credible route from demo to pilot.',
        'Text 15': 'PERSIST',
        'Text 16': 'Keep appliances, usage, budgets, schedules, rewards, and notifications between sessions.',
        'Text 18': 'ENGAGE',
        'Text 19': 'Use smart notifications, peak challenges, points, streaks, and badges to reinforce habits.',
        'Text 21': 'GROW',
        'Text 22': 'Connect smart meters or plugs and improve forecasts with real household data.',
        'Text 24': 'NEXT STEP',
        'Text 25': 'Run a household pilot  >  validate behaviour change  >  measure savings  >  refine the experience.',
      },
    },
  ];

  for (const slide of slides) {
    zip.file(`ppt/slides/slide${slide.number.replace(/^0/, '')}.xml`, buildSlide(template, slide.content));
    zip.file(`ppt/slides/_rels/slide${slide.number.replace(/^0/, '')}.xml.rels`, templateRels);
  }

  const presentationPath = 'ppt/presentation.xml';
  let presentation = await zip.file(presentationPath).async('string');
  presentation = presentation.replace(
    '</p:sldIdLst>',
    '  <p:sldId id="263" r:id="rId14"/>\n    <p:sldId id="264" r:id="rId15"/>\n  </p:sldIdLst>'
  );
  zip.file(presentationPath, presentation);

  const relsPath = 'ppt/_rels/presentation.xml.rels';
  let rels = await zip.file(relsPath).async('string');
  rels = rels.replace(
    '</Relationships>',
    '  <Relationship Id="rId14" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide8.xml"/>\n  <Relationship Id="rId15" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide9.xml"/>\n</Relationships>'
  );
  zip.file(relsPath, rels);

  const typesPath = '[Content_Types].xml';
  let types = await zip.file(typesPath).async('string');
  types = types.replace(
    '</Types>',
    '  <Override PartName="/ppt/slides/slide8.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>\n  <Override PartName="/ppt/slides/slide9.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>\n</Types>'
  );
  zip.file(typesPath, types);

  fs.writeFileSync(output, await zip.generateAsync({ type: 'nodebuffer' }));
  console.log(`Created ${output}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
