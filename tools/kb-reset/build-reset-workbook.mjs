import fs from "node:fs/promises";
import { FileBlob, SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = new URL("../../", import.meta.url).pathname;
const currentPath = `${root}knowledge-base.xlsx`;
const outputDir = `${root}outputs/knowledge-base-reset`;

await fs.mkdir(outputDir, { recursive: true });

const current = await SpreadsheetFile.importXlsx(await FileBlob.load(currentPath));
const currentSummary = await current.inspect({
  kind: "workbook,sheet,table",
  maxChars: 6000,
  tableMaxRows: 4,
  tableMaxCols: 8,
  tableMaxCellChars: 70,
});
console.log("CURRENT WORKBOOK\n" + currentSummary.ndjson);

const workbook = Workbook.create();
const destinations = workbook.worksheets.add("Destinations");
const choices = workbook.worksheets.add("Choices");

destinations.showGridLines = false;
choices.showGridLines = false;

destinations.mergeCells("A1:P1");
destinations.getRange("A1").values = [["STRIVE KNOWLEDGE BASE — RESET"]];
destinations.mergeCells("A2:P2");
destinations.getRange("A2").values = [["Italy is the first live collection. Published rows are the only destinations the website may recommend."]];

const headers = [[
  "Status", "Destination", "Country", "Latitude", "Longitude", "Match paths",
  "One-line hook", "Things to do", "Gateway IATA", "Arrival steps", "Access",
  "Daily budget low (USD, excl. flights)", "Daily budget high (USD, excl. flights)",
  "Primary source URL", "Hero photo URL", "Photo credit URL",
]];
destinations.getRange("A3:P3").values = headers;

const italyRows = [
  ["Draft","Dolomites","Italy",46.5405,12.1357,"adventure_extreme, adventure_standard","Jagged limestone ranges where a gentle valley day can become a hut-to-hut expedition.","Hike Tre Cime di Lavaredo\nAttempt a via ferrata with a guide\nSleep in a mountain rifugio","VCE","Approx. 2–3 hr after landing: direct shuttle or drive from Venice Airport to Cortina d'Ampezzo; allow 3–4 hr by public transport and extra time to reach individual trailheads.","Moderate",110,230,"https://www.italia.it/en/italy/dolomites","",""],
  ["Draft","Gran Paradiso National Park","Italy",45.6080,7.3580,"adventure_extreme","Glacial valleys, alpine refuges and ibex country with demanding routes above Cogne.","Trek from Valnontey toward the refuges\nWatch for ibex and chamois\nClimb or hike with an alpine guide","TRN","Approx. 2–2.5 hr after landing by car from Turin Airport to Cogne; public transport normally takes 3–4 hr via Turin and Aosta, followed by a regional bus.","Hard",95,190,"https://www.italia.it/en/italy/things-to-do/national-parks-in-northern-italy","",""],
  ["Draft","Gulf of Orosei and Selvaggio Blu","Italy",40.1050,9.6300,"adventure_extreme","A limestone coast where isolated coves are reached by exposed trekking, scrambling and boats.","Trek sections of Selvaggio Blu\nReach Cala Goloritzé on foot\nExplore the coast by small boat","OLB","Approx. 2.5–3.5 hr after landing: drive from Olbia Airport to Santa Maria Navarrese or Baunei. The full trek requires a guide, arranged transfers and staged supplies.","Hard",115,230,"https://www.italia.it/en/italy/things-to-do/best-hiking-trails-in-italy","",""],
  ["Draft","Stromboli","Italy",38.7890,15.2130,"adventure_extreme","An active volcanic island reached by sea, with black beaches and a constantly changing mountain.","Join an authorised volcano excursion\nWatch Sciara del Fuoco from the sea\nWalk between the port and quiet coves","CTA","Approx. 4–6 hr after landing: 1.5–2 hr transfer from Catania Airport to Milazzo, then roughly 2–3 hr by hydrofoil. Weather and seasonal schedules can extend the journey.","Hard",120,240,"https://www.italia.it/en/italy/things-to-do/7-archipelagos-of-italy-to-revitalize-yourself","",""],
  ["Draft","Gran Sasso and Campo Imperatore","Italy",42.4750,13.5600,"adventure_standard","A high Apennine plateau of open roads, medieval villages and serious mountain trails.","Hike beneath Corno Grande\nDrive across Campo Imperatore\nVisit Rocca Calascio and Santo Stefano di Sessanio","FCO","Approx. 2.5–3 hr after landing by car from Rome Fiumicino to Campo Imperatore or Santo Stefano di Sessanio. Public transport is fragmented and usually requires a regional bus plus taxi.","Moderate",80,165,"https://www.italia.it/en/abruzzo/gran-sasso","",""],
  ["Draft","Marettimo","Italy",37.9680,12.0560,"adventure_standard, peace_hidden","A small mountainous island with sea caves, footpaths and almost no road traffic.","Hike to Punta Troia Castle\nCircle sea caves by boat\nWalk toward Pizzo Falcone","TPS","Approx. 2–3 hr after landing: 20–30 min from Trapani Airport to Trapani port, then about 1.25–2 hr by hydrofoil depending on the service.","Moderate",95,185,"https://www.italia.it/en/sicily/trapani/marettimo-island","",""],
  ["Draft","Cinque Terre on Foot","Italy",44.1460,9.6540,"adventure_standard","Five cliff villages connected by steep paths, local trains and a coastline best understood on foot.","Walk selected village-to-village trails\nClimb through terraced vineyards\nUse the local train when trails close","PSA","Approx. 1.5–2.5 hr after landing: train from Pisa Airport via Pisa Centrale and La Spezia, then continue on the frequent Cinque Terre local line.","Moderate",125,250,"https://www.italia.it/en/liguria/la-spezia/cinque-terre-national-park","",""],
  ["Draft","Val d'Orcia Road Journey","Italy",43.0580,11.6050,"adventure_standard, peace_established","A slow road journey through Renaissance farmland, thermal springs and hill towns.","Drive between Pienza and Montalcino\nSoak at Bagni San Filippo\nWalk sections of the Via Francigena","FLR","Approx. 2–2.5 hr after landing by car from Florence Airport to Pienza or San Quirico d'Orcia. Public transport is possible but slow and poorly suited to moving between villages.","Easy",125,250,"https://www.italia.it/en/tuscany/siena/val-d-orcia","",""],
  ["Draft","Lake Orta","Italy",45.7980,8.4070,"peace_hidden","A smaller, quieter lake centred on stone villages and the monastery island of San Giulio.","Boat to Isola San Giulio\nCycle part of the lake circuit\nStay in Orta San Giulio","MXP","Approx. 1–1.25 hr after landing by car from Milan Malpensa. By public transport allow roughly 2–2.5 hr using trains and a final local connection.","Easy",105,210,"https://www.italia.it/en/piedmont/novara/ciclabile-lago-d-orta","",""],
  ["Draft","Procida","Italy",40.7610,14.0230,"peace_hidden","A compact island of working harbours, pastel houses and a deliberately slower pace.","Walk Marina Corricella\nClimb to Terra Murata\nSpend a quiet afternoon at Chiaia or Pozzo Vecchio","NAP","Approx. 1.5–2.5 hr after landing: 20–40 min from Naples Airport to Molo Beverello or Porta di Massa, then roughly 40–60 min by ferry or hydrofoil.","Easy",95,185,"https://www.italia.it/en/campania/things-to-do/procida","",""],
  ["Draft","Pantelleria","Italy",36.7870,11.9920,"peace_hidden, adventure_standard","A remote volcanic island of dammusi, natural hot water and black-rock coves closer to Tunisia than Sicily.","Soak at Lake Mirror of Venus\nDrive the island's volcanic coast\nStay in a traditional dammuso","PMO","Approx. 3–6 hr after landing in Palermo when connections align: transfer to a domestic flight of about 1 hr to Pantelleria. Ferry alternatives are much longer and seasonal.","Moderate",115,235,"https://www.italia.it/en/sicily/trapani/pantelleria","",""],
  ["Draft","Cilento Coast","Italy",40.0000,15.3700,"peace_hidden, adventure_standard","A long southern coast of fishing villages, clear coves and inland trails beyond the Amalfi crowds.","Explore Palinuro's coast and caves\nHike the Primula trail\nVisit Paestum or quieter hill villages","NAP","Approx. 2.5–3.5 hr after landing: train or drive from Naples Airport toward Agropoli, Palinuro or Marina di Camerota; the southern villages require the longest final transfer.","Moderate",85,175,"https://www.italia.it/en/campania/things-to-do/cilento","",""],
  ["Draft","Ischia","Italy",40.7300,13.9100,"peace_established","A well-connected island combining thermal gardens, beaches and comfortable resort infrastructure.","Spend a day in thermal gardens\nWalk Ischia Ponte\nChoose a beach base near Forio or Sant'Angelo","NAP","Approx. 1.5–2.5 hr after landing: 20–40 min to a Naples port, followed by roughly 50–90 min by ferry or hydrofoil depending on the arrival port.","Easy",125,260,"https://www.italia.it/en/campania/ischia","",""],
  ["Draft","San Vito Lo Capo","Italy",38.1750,12.7350,"peace_established","A broad sandy bay with straightforward beach facilities and the Zingaro reserve nearby.","Settle into the main beach\nDay-trip to the Zingaro reserve\nExplore the Trapani coast","PMO","Approx. 1.25–1.75 hr after landing by car or prebooked transfer from Palermo Airport. Public buses are slower and schedules vary by season.","Easy",105,220,"https://www.italia.it/it/sicilia/san-vito-lo-capo","",""],
  ["Draft","Lake Garda","Italy",45.4920,10.6090,"peace_established","A highly serviced lake where historic towns, boats and gentle outdoor days are easy to combine.","Stay in Sirmione or Peschiera\nUse ferries between lake towns\nMix swimming with castles and easy walks","VRN","Approx. 30–60 min after landing by car from Verona Airport to the southern lake. Public transport usually requires an airport bus to Verona, then train or bus.","Easy",125,260,"https://www.italia.it/en/italy/lake-garda","",""],
  ["Draft","Forte dei Marmi","Italy",43.9590,10.1700,"peace_established","A polished Tuscan beach base built around comfort, organised beach clubs and easy days.","Reserve a beach club\nCycle the seafront\nUse the town as a base for Lucca or Pietrasanta","PSA","Approx. 35–60 min after landing from Pisa Airport by car. Train travel is also practical via Pisa Centrale to Forte dei Marmi–Seravezza–Querceta, followed by a short taxi.","Easy",180,360,"https://www.italia.it/en/italy/things-to-do/surfing-in-italy-unmissable-destinations","",""],
  ["Draft","Matera","Italy",40.6670,16.6060,"culture_history","A continuously inhabited cave city where streets, homes and churches are cut into pale stone.","Walk both Sassi districts\nCross into Murgia Materana Park\nVisit rupestrian churches","BRI","Approx. 1.25–1.75 hr after landing by direct airport shuttle or car from Bari Airport. Rail travel usually requires changing to the local Ferrovie Appulo Lucane network.","Easy",95,195,"https://www.italia.it/en/basilicata/matera","",""],
  ["Draft","Ravenna","Italy",44.4180,12.2040,"culture_history","A calm city holding one of Europe's richest groups of early Christian mosaics.","Visit San Vitale and Galla Placidia\nSee Sant'Apollinare Nuovo\nCycle through the compact centre","BLQ","Approx. 1.5–2 hr after landing: airport shuttle to Bologna Centrale, then a direct regional train to Ravenna. Driving normally takes around 1–1.5 hr.","Easy",90,180,"https://www.italia.it/en/emilia-romagna/ravenna","",""],
  ["Draft","Urbino","Italy",43.7250,12.6370,"culture_history","A compact hill city built around a Renaissance palace, Raphael and a living university.","Explore the Ducal Palace\nVisit Raphael's house\nWalk to the Albornoz viewpoint","BLQ","Approx. 2.5–3.5 hr after landing by car from Bologna Airport. Public transport generally requires a train to Pesaro followed by a bus up to Urbino.","Moderate",85,170,"https://www.italia.it/en/marche/urbino","",""],
  ["Draft","Lecce","Italy",40.3520,18.1700,"culture_history","A southern city where ornate Baroque stone, evening street life and Salento food meet.","Walk Piazza Duomo and Santa Croce\nTaste Salento cooking\nUse the city for coastal day trips","BDS","Approx. 40–60 min after landing from Brindisi Airport using a direct transfer, bus or car. Rail options normally involve reaching Brindisi station first.","Easy",95,195,"https://www.italia.it/en/puglia/lecce","",""],
  ["Draft","Ferrara","Italy",44.8350,11.6190,"culture_history","A Renaissance city designed at human scale, with intact walls best explored by bicycle.","Cycle the city walls\nVisit Castello Estense\nWalk the Addizione Erculea","BLQ","Approx. 45–75 min after landing: airport shuttle to Bologna Centrale, then a 25–50 min train to Ferrara. Driving is usually about 45–60 min.","Easy",90,180,"https://whc.unesco.org/en/list/733/","",""],
  ["Draft","Mantua and Sabbioneta","Italy",45.1570,10.7910,"culture_history","Two Gonzaga cities showing both an evolved Renaissance capital and a planned ideal town.","Walk the Prince's Route in Mantua\nVisit Palazzo Te\nContinue by road to Sabbioneta","VRN","Approx. 45–75 min after landing by car or train from Verona Airport to Mantua. Add roughly 45–60 min by road for Sabbioneta; public transport between the two is limited.","Easy",95,190,"https://www.italia.it/en/lombardy/things-to-do/mantua-sabbioneta-gonzaga-itinerary","",""],
  ["Draft","Bologna","Italy",44.4949,11.3426,"culture_history, culture_nightlife","A university city where medieval porticoes, serious food culture and late evenings share the same streets.","Walk the UNESCO porticoes\nEat through the Quadrilatero\nJoin the evening energy around the university district","BLQ","Approx. 20–35 min after landing using the airport monorail or taxi to the historic centre.","Easy",115,230,"https://www.italia.it/it/emilia-romagna/bologna","",""],
  ["Draft","Milan Navigli","Italy",45.4520,9.1730,"culture_nightlife","Canals, aperitivo and dense nightlife in a city built for easy international access.","Start with aperitivo along the canals\nMove between bars and live-music venues\nExplore Porta Ticinese after dark","MXP","Approx. 60–90 min after landing: 45–55 min by Malpensa Express to central Milan, then 15–30 min by metro or tram to Navigli.","Easy",155,310,"https://www.italia.it/en/lombardy/milan/the-navigli","",""],
  ["Draft","Naples","Italy",40.8520,14.2680,"culture_history, culture_nightlife","A dense, theatrical city where ancient streets, food and social life continue late into the night.","Walk Spaccanapoli\nEat through the historic centre\nSpend the evening around Chiaia or Piazza Bellini","NAP","Approx. 20–40 min after landing by airport bus or taxi to Napoli Centrale or the historic centre, depending on traffic.","Easy",95,195,"https://www.italia.it/en/campania/napoli","",""],
  ["Draft","Palermo","Italy",38.1167,13.3615,"culture_history, culture_nightlife","A layered Mediterranean capital of markets, Arab-Norman monuments and noisy nights in old neighbourhoods.","Explore Arab-Norman Palermo\nEat through Ballarò and Vucciria\nContinue into the evening around Kalsa","PMO","Approx. 45–70 min after landing by airport train, bus or taxi to central Palermo.","Easy",85,180,"https://www.italia.it/en/sicily/palermo","",""],
  ["Draft","Rimini","Italy",44.0678,12.5695,"culture_nightlife, peace_established","A highly organised Adriatic beach city with a historic centre and a large summer social scene.","Use the serviced beach\nWalk the Roman centre\nExplore summer clubs and neighbouring coastal towns","BLQ","Approx. 1.5–2 hr after landing: airport transfer to Bologna Centrale, then a direct high-speed or regional train to Rimini.","Easy",105,225,"https://www.italia.it/en/emilia-romagna/rimini","",""],
  ["Draft","Turin","Italy",45.0703,7.6869,"culture_history, culture_nightlife","A refined former capital with royal architecture, contemporary culture and a strong evening ritual around aperitivo.","Explore the Savoy residences\nVisit cinema or Egyptian collections\nSpend the evening in San Salvario or Quadrilatero Romano","TRN","Approx. 30–50 min after landing by airport train, bus or taxi to central Turin.","Easy",105,220,"https://www.italia.it/en/piedmont/turin","",""],
  ["Draft","Syracuse and Ortigia","Italy",37.0755,15.2866,"culture_history, peace_established","An ancient Greek city whose historic island centre opens directly onto the sea.","Walk Ortigia at dusk\nVisit the archaeological park\nSwim or take a small coastal boat trip","CTA","Approx. 1–1.5 hr after landing by direct bus or car from Catania Airport to Syracuse; add a short taxi or walk to accommodation on Ortigia.","Easy",100,205,"https://www.italia.it/en/sicily/siracusa/fonte-aretusa","",""],
];
const lastDestinationRow = 3 + italyRows.length;
const publishedItalyRows = italyRows.map(([, ...row]) => ["Published", ...row]);
destinations.getRange(`A4:P${lastDestinationRow}`).values = publishedItalyRows;

const destinationTable = destinations.tables.add(`A3:P${lastDestinationRow}`, true, "DestinationsTable");
destinationTable.style = "TableStyleMedium2";
destinationTable.showFilterButton = true;

destinations.getRange("A4:A203").dataValidation = { rule: { type: "list", formula1: "'Choices'!$H$8:$H$9" } };
destinations.getRange("K4:K203").dataValidation = { rule: { type: "list", formula1: "'Choices'!$J$8:$J$10" } };
destinations.freezePanes.freezeRows(3);
destinations.freezePanes.freezeColumns(3);

destinations.getRange("A1:P1").format = {
  fill: "#050505", font: { bold: true, color: "#FFFFFF", size: 16 },
  horizontalAlignment: "left", verticalAlignment: "center",
};
destinations.getRange("A2:P2").format = {
  fill: "#161616", font: { color: "#D0D0D0", italic: true, size: 10 },
  horizontalAlignment: "left", verticalAlignment: "center",
};
destinations.getRange("A3:P3").format = {
  fill: "#272727", font: { bold: true, color: "#FFFFFF", size: 10 },
  wrapText: true, verticalAlignment: "center",
  borders: { bottom: { style: "medium", color: "#000000" } },
};
destinations.getRange(`A4:P${lastDestinationRow}`).format = {
  fill: "#F2F2F2", font: { color: "#333333", italic: true, size: 10 },
  verticalAlignment: "top", wrapText: true,
};
destinations.getRange("D4:E203").format.numberFormat = "0.0000";
destinations.getRange("L4:M203").format.numberFormat = "$#,##0";
destinations.getRange("A1:P1").format.rowHeight = 31;
destinations.getRange("A2:P2").format.rowHeight = 27;
destinations.getRange("A3:P3").format.rowHeight = 34;
destinations.getRange(`A4:P${lastDestinationRow}`).format.rowHeight = 88;

const widths = {
  A: 12, B: 27, C: 14, D: 12, E: 12, F: 31, G: 48, H: 42, I: 14, J: 58,
  K: 12, L: 22, M: 23, N: 38, O: 34, P: 34,
};
for (const [column, width] of Object.entries(widths)) destinations.getRange(`${column}:${column}`).format.columnWidth = width;

choices.mergeCells("A1:J1");
choices.getRange("A1").values = [["HOW THE RESET WORKS"]];
choices.mergeCells("A2:J2");
choices.getRange("A2").values = [["The website may recommend only Published rows. Every result must come from the Destinations sheet."]];
choices.mergeCells("A3:J3");
choices.getRange("A3").values = [["Use one or more exact Match path keys, separated by commas. Add a path only when the destination clearly satisfies its inclusion rule."]];
choices.mergeCells("A4:J4");
choices.getRange("A4").values = [["External airport, map, or photo services may enrich a listed destination, but they may never create or rank a destination."]];

choices.getRange("A7:E7").values = [["Path key", "First choice", "Second choice", "Include when", "Do not include when"]];
const pathRows = [
  ["adventure_extreme", "Adventure", "Extreme", "The difficulty, terrain or final approach is central to the reward.", "The experience is passive or access is effortless."],
  ["adventure_standard", "Adventure", "Standard", "The place feels active or unusual but remains realistically accessible.", "There is no meaningful adventure component."],
  ["peace_hidden", "Peace", "Hidden Gems", "The place is quiet, secluded or meaningfully removed from crowds.", "The destination depends on busy, mainstream tourism."],
  ["peace_established", "Peace", "Established", "The place is comfortable, connected and suitable for an easier family pace.", "The arrival is complex or comfort is difficult to arrange."],
  ["culture_history", "Culture", "Culture & History", "Art, architecture, tradition, food or historical depth define the visit.", "Culture is only a minor side activity."],
  ["culture_nightlife", "Culture", "Nightlife", "Bars, music, social energy or late-night culture define the experience.", "Evenings are quiet or nightlife is incidental."],
];
choices.getRange("A8:E13").values = pathRows;
choices.getRange("H7:H9").values = [["Allowed status"], ["Draft"], ["Published"]];
choices.getRange("J7:J10").values = [["Allowed access"], ["Easy"], ["Moderate"], ["Hard"]];

const choicesTable = choices.tables.add("A7:E13", true, "MatchPathsTable");
choicesTable.style = "TableStyleMedium2";

choices.getRange("A1:J1").format = { fill: "#050505", font: { bold: true, color: "#FFFFFF", size: 16 }, verticalAlignment: "center" };
choices.getRange("A2:J4").format = { fill: "#161616", font: { color: "#D0D0D0", size: 10 }, wrapText: true, verticalAlignment: "center" };
choices.getRange("A7:J7").format = { fill: "#272727", font: { bold: true, color: "#FFFFFF", size: 10 }, wrapText: true };
choices.getRange("A8:E13").format = { verticalAlignment: "top", wrapText: true };
choices.getRange("H8:H9").format = { fill: "#EEEEEE" };
choices.getRange("J8:J10").format = { fill: "#EEEEEE" };
choices.getRange("A1:J1").format.rowHeight = 31;
choices.getRange("A2:J4").format.rowHeight = 32;
choices.getRange("A7:J7").format.rowHeight = 30;
choices.getRange("A8:F13").format.rowHeight = 55;
const choiceWidths = { A: 23, B: 14, C: 20, D: 48, E: 44, F: 3, G: 3, H: 18, I: 3, J: 18 };
for (const [column, width] of Object.entries(choiceWidths)) choices.getRange(`${column}:${column}`).format.columnWidth = width;
choices.freezePanes.freezeRows(7);

const destinationsPreview = await workbook.render({ sheetName: "Destinations", range: `A1:P${lastDestinationRow}`, scale: 0.8, format: "png" });
await fs.writeFile(`${outputDir}/destinations-preview.png`, new Uint8Array(await destinationsPreview.arrayBuffer()));
const choicesPreview = await workbook.render({ sheetName: "Choices", range: "A1:J13", scale: 1, format: "png" });
await fs.writeFile(`${outputDir}/choices-preview.png`, new Uint8Array(await choicesPreview.arrayBuffer()));

const verifyDestinations = await workbook.inspect({ kind: "table", range: `Destinations!A1:P${lastDestinationRow}`, include: "values,formulas", tableMaxRows: 35, tableMaxCols: 16, tableMaxCellChars: 180 });
console.log("RESET DESTINATIONS\n" + verifyDestinations.ndjson);
const verifyChoices = await workbook.inspect({ kind: "table", range: "Choices!A1:J13", include: "values,formulas", tableMaxRows: 15, tableMaxCols: 10 });
console.log("RESET CHOICES\n" + verifyChoices.ndjson);
const formulaErrors = await workbook.inspect({ kind: "match", searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A", options: { useRegex: true, maxResults: 100 }, summary: "formula error scan" });
console.log("FORMULA ERRORS\n" + formulaErrors.ndjson);

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(`${outputDir}/STRIVE-Knowledge-Base.xlsx`);
