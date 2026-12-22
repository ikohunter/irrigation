import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Format: [tipe, kode, tahun, sumberAir, area, kondisi, kalibrasi, kapasitasTangki, grade, rpm, hm, thermal, ampere, keterangan]
const ENGINE_ROWS: Array<[
  string, string, number | null, string, string, string, string,
  number | null, string, string, string, string, string, string | null
]> = [
  ["DEC","DEC0001",1997,"Deep Well","Divisi 2","Ready","Belum",null,"Good","Normal","Normal","Normal","Rusak",null],
  ["DEC","DEC0002",1997,"Deep Well","Divisi 2","Ready","Belum",null,"Good","Normal","Normal","Normal","Rusak",null],
  ["DEC","DEC0003",1997,"Deep Well","Divisi 2","Ready","Belum",null,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0012",1997,"Deep Well","Divisi 2","Ready","Belum",976.8,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0017",1997,"Deep Well","Divisi 2","Ready","Belum",933.12,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0018",1997,"Deep Well","Divisi 2","Ready","Belum",976.8,"Good","Normal","Normal","Normal","Rusak",null],
  ["DEC","DEC0019",1997,"Deep Well","Divisi 2","Ready","Belum",976.8,"Good","Normal","Normal","Rusak","Normal",null],
  ["DEC","DEC0021",1997,"Deep Well","Divisi 2","Ready","Belum",976.8,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0023",1997,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Rusak",null],
  ["DED","DED0003",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0005",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0007",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0008",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0009",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0010",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0011",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Good","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0017",2005,"Deep Well","Divisi 2","Ready","Belum",799.2,"Poor","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0022",2005,"Deep Well","Divisi 2","FADA","Belum",781.44,"Average","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0025",2005,"Deep Well","Divisi 2","Ready","Belum",799.2,"Average","Normal","Normal","Normal","Rusak",null],
  ["DEM","DEM0026",2005,"Deep Well","Divisi 2","FADA","Belum",781.44,"Average","Normal","Normal","Normal","Rusak",null],
  ["DEM","DEM0028",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Average","Rusak","Normal","Normal","Rusak",null],
  ["DEM","DEM0029",2005,"Deep Well","Divisi 2","Ready","Belum",781.44,"Average","Normal","Normal","Normal","Normal",null],
  ["IBN","IBN0053",2012,"Reservoir","Divisi 2","Ready","Belum",null,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0053",2018,"Reservoir","Divisi 2","Ready","Belum",385.7,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0055",2018,"Reservoir","Divisi 2","Ready","Belum",499.2,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0056",2018,"Reservoir","Divisi 2","Ready","Belum",404.7,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0057",2018,"Reservoir","Divisi 2","Ready","Belum",399.0,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0058",2018,"Reservoir","Divisi 2","Ready","Belum",505.6,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0169",2021,"Reservoir","Divisi 2","Ready","Belum",504.0,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0197",2022,"Deep Well","Divisi 2","Ready","Belum",799.2,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0201",2022,"Reservoir","Divisi 2","Ready","Belum",399.0,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0202",2022,"Reservoir","Divisi 2","Ready","Belum",451.2,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0236",2024,"Reservoir","Divisi 2","Ready","Belum",990.0,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0244",2025,"Reservoir","Divisi 2","Ready","Belum",394.8,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0245",2025,"Reservoir","Divisi 2","Ready","Belum",441.0,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0246",2025,"Reservoir","Divisi 2","Ready","Belum",472.5,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0253",2025,"Reservoir","Divisi 2","Dipinjam","Belum",438.75,"Good","Normal","Normal","Normal","Normal","Dipinjam Kelapa"],
  ["SPM","SPM0075",2011,"Reservoir","Divisi 2","Dipinjam","Belum",781.44,"Poor","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0077",2011,"Reservoir","Kijung","Ready","Belum",435.24,"Average","Normal","Normal","Normal","Normal","lakop ke kijung"],
  ["DEC","DEC0006",1997,"Deep Well","Kijung","Perbaikan","Belum",943.695,"Good","Normal","Normal","Normal","Normal","Divisi 2"],
  ["DEC","DEC0010",1997,"Deep Well","Kijung","Ready","Belum",949.087,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0024",1997,"Deep Well","Kijung","Ready","Belum",955.503,"Good","Normal","Normal","Normal","Normal","Divisi 2"],
  ["DED","DED0001",2005,"Deep Well","Kijung","Ready","Belum",763.253,"Good","Normal","Normal","Normal","Normal","Dipinjam Banana"],
  ["DED","DED0006",2005,"Deep Well","Kijung","Dipinjam","Belum",757.258,"Good","Normal","Normal","Normal","Normal","Dipinjam Banana"],
  ["DED","DED0032",2005,"Deep Well","Kijung","Dipinjam","Belum",750.19,"Good","Normal","Normal","Normal","Normal","Dipinjam Banana"],
  ["DEM","DEM0012",2005,"Deep Well","Kijung","Dipinjam","Belum",783.435,"Good","Normal","Normal","Normal","Normal","Dipinjam Banana"],
  ["DEM","DEM0013",2005,"Deep Well","Kijung","FADA","Belum",764.411,"Average","Normal","Normal","Normal","Normal","FADA"],
  ["DEM","DEM0016",2005,"Deep Well","Kijung","Ready","Belum",756.846,"Poor","Normal","Normal","Normal","Normal","Lakop"],
  ["DEM","DEM0020",2005,"Deep Well","Kijung","Ready","Belum",770.493,"Poor","Normal","Normal","Normal","Normal","Dipinjam Banana"],
  ["DEM","DEM0021",2005,"Deep Well","Kijung","Dipinjam","Belum",760.338,"Average","Normal","Normal","Normal","Normal","Dipinjam Banana"],
  ["DEM","DEM0027",2005,"Deep Well","Kijung","FADA","Belum",766.847,"Average","Normal","Normal","Normal","Rusak","FADA"],
  ["SPC","SPC0059",2018,"Reservoir","Kijung","Perbaikan","Belum",388.811,"Average","Normal","Normal","Normal","Normal","Overhoul"],
  ["SPC","SPC0060",2018,"Reservoir","Kijung","Ready","Belum",395.743,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0196",2022,"Reservoir","Kijung","Ready","Belum",369.104,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0198",2022,"Reservoir","Kijung","Ready","Belum",365.39,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0199",2022,"Reservoir","Kijung","Ready","Belum",380.657,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0200",2022,"Deep Well","Kijung","Ready","Belum",776.392,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0237",2024,"Reservoir","Kijung","Ready","Belum",784.273,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0238",2024,"Reservoir","Kijung","Ready","Belum",385.398,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0239",2025,"Reservoir","Kijung","Ready","Belum",385.747,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0240",2025,"Reservoir","Kijung","Ready","Belum",394.708,"Good","Normal","Normal","Normal","Normal",null],
  ["SPE","SPE0006",2023,"Reservoir","Kijung","Ready","Belum",null,"Good","Tidak Ada","Tidak Ada","Tidak Ada","Tidak Ada",null],
  ["SPE","SPE0007",2023,"Reservoir","Kijung","Ready","Belum",null,"Good","Tidak Ada","Tidak Ada","Tidak Ada","Tidak Ada",null],
  ["SPE","SPE0008",2023,"Reservoir","Kijung","Ready","Belum",null,"Good","Tidak Ada","Tidak Ada","Tidak Ada","Tidak Ada",null],
  ["SPE","SPE0009",2023,"Reservoir","Kijung","Ready","Belum",null,"Good","Tidak Ada","Tidak Ada","Tidak Ada","Tidak Ada",null],
  ["SPM","SPM0056",2011,"Reservoir","Kijung","Ready","Belum",390.454,"Poor","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0062",2011,"Reservoir","Kijung","Perbaikan","Belum",380.494,"Average","Normal","Normal","Normal","Normal","Perpak diesel"],
  ["SPM","SPM0065",2011,"Reservoir","Kijung","FADA","Belum",384.67,"Average","Normal","Normal","Normal","Normal","FADA"],
  ["SPM","SPM0066",2011,"Reservoir","Kijung","Ready","Belum",385.685,"Good","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0067",2011,"Reservoir","Lakop","Ready","Belum",380.517,"Average","Normal","Normal","Normal","Normal","Kijung ke lakop"],
  ["SPM","SPM0071",2011,"Reservoir","Kijung","Ready","Belum",387.9,"Average","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0074",2011,"Reservoir","Kijung","Ready","Belum",386.646,"Average","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0094",2012,"Reservoir","Kijung","FADA","Belum",388.029,"Poor","Normal","Normal","Normal","Normal","FADA"],
  ["SPM","SPM0096",2012,"Reservoir","Kijung","FADA","Belum",386.738,"Poor","Normal","Normal","Normal","Normal","FADA"],
  ["SPM","SPM0098",2012,"Reservoir","Kijung","Ready","Belum",382.924,"Average","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0110",2012,"Reservoir","Kijung","Ready","Belum",382.399,"Average","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0008",1997,"Deep Well","Lakop","Ready","Belum",938.196,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0009",1997,"Deep Well","Lakop","Ready","Belum",938.196,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0011",1997,"Deep Well","Lakop","Ready","Belum",938.196,"Average","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0014",1997,"Deep Well","Lakop","Ready","Belum",938.196,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0015",1997,"Deep Well","Lakop","Ready","Belum",938.196,"Good","Normal","Normal","Normal","Normal",null],
  ["DEC","DEC0022",1997,"Deep Well","Lakop","Ready","Belum",938.196,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0002",2005,"Deep Well","Lakop","Ready","Belum",751.961,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0004",2005,"Deep Well","Lakop","Ready","Belum",569.415,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0030",2005,"Deep Well","Lakop","Ready","Belum",753.984,"Good","Normal","Normal","Normal","Normal",null],
  ["DED","DED0033",2005,"Deep Well","Lakop","Ready","Belum",722.568,"Poor","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0014",2005,"Deep Well","Lakop","Ready","Belum",773.143,"Good","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0018",2005,"Deep Well","Lakop","Ready","Belum",774.928,"Good","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0024",2005,"Deep Well","Lakop","Ready","Belum",774.928,"Average","Normal","Normal","Normal","Normal",null],
  ["DEM","DEM0030",2005,"Deep Well","Lakop","FADA","Belum",755.769,"Average","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0054",2018,"Reservoir","Lakop","Ready","Belum",381.14,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0203",2022,"Deep Well","Lakop","Ready","Belum",743.512,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0204",2022,"Reservoir","Lakop","Ready","Belum",387.66,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0205",2022,"Reservoir","Lakop","Ready","Belum",393.12,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0206",2022,"Reservoir","Lakop","Ready","Belum",398.736,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0241",2025,"Reservoir","Lakop","Ready","Belum",381.14,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0242",2025,"Reservoir","Lakop","Ready","Belum",381.14,"Good","Normal","Normal","Normal","Normal",null],
  ["SPC","SPC0243",2025,"Reservoir","Lakop","Ready","Belum",773.143,"Good","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0057",2011,"Reservoir","Lakop","Ready","Belum",382.674,"Poor","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0076",2011,"Reservoir","Lakop","Ready","Belum",382.674,"Good","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0078",2011,"Reservoir","Lakop","FADA","Belum",378.603,"Poor","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0081",2011,"Reservoir","Divisi 2","Ready","Belum",null,"Poor","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0093",2012,"Reservoir","Lakop","Ready","Belum",381.14,"Good","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0097",2012,"Reservoir","Divisi 2","Dipinjam","Belum",null,"Average","Normal","Normal","Normal","Normal","divisi 2 ke kijung"],
  ["SPM","SPM0122",2014,"Reservoir","Lakop","Ready","Belum",382.674,"Poor","Normal","Normal","Normal","Normal",null],
  ["SPM","SPM0127",2014,"Reservoir","Lakop","Ready","Belum",373.116,"Average","Normal","Normal","Normal","Normal",null],
];

// Format: [tipe, kode, areaRaw, kondisi, panjangPe, grade, pressureGauge, speedController]
const IRRIGATOR_ROWS: Array<[string, string, string, string, string, string, string, string]> = [
  ["BTI","BTI0006","Lakop","Ready","360","Good","Normal","Normal"],
  ["BTI","BTI0010","Divisi 2","Ready","340","Good","Normal","Normal"],
  ["BTI","BTI0011","Lakop ( Div 2 )","Ready","250","Good","Normal","Normal"],
  ["BTI","BTI0012","Divisi 2","Ready","230","Good","Normal","Normal"],
  ["BTI","BTI0014","Divisi 2 (Kijung)","Ready","150","Good","Normal","Normal"],
  ["BTI","BTI0015","Kijung (Lakop)","Ready","400","Good","Normal","Normal"],
  ["BTI","BTI0016","Kijung","Ready","330","Good","Normal","Normal"],
  ["BTI","BTI0017","Lakop","Ready","320","Good","Normal","Normal"],
  ["BTI","BTI0018","Kijung","Ready","350","Good","Normal","Normal"],
  ["BTI","BTI0019","Divisi 2","Ready","370","Good","Normal","Normal"],
  ["BTI","BTI0020","Divisi 2","Ready","250","Good","Normal","Normal"],
  ["BTI","BTI0021","Kijung","Ready","350","Good","Normal","Normal"],
  ["BTI","BTI0022","Divisi 2","Ready","227","Good","Normal","Normal"],
  ["BTI","BTI0023","Divisi 2","Ready","360","Good","Normal","Normal"],
  ["BTI","BTI0045","Kijung","Ready","400","Good","Normal","Normal"],
  ["BTI","BTI0046","Lakop","Ready","200","Good","Normal","Normal"],
  ["BTI","BTI0047","Lakop","Ready","370","Good","Normal","Normal"],
  ["BTI","BTI0048","Kijung","Ready","370","Good","Normal","Normal"],
  ["BTI","BTI0049","Kijung","Perbaikan","390","Good","Normal","Normal"],
  ["BTI","BTI0050","Lakop","Ready","384","Good","Normal","Normal"],
  ["BTI","BTI0051","Kijung","Ready","370","Good","Normal","Normal"],
  ["BTI","BTI0052","Kijung (Lakop)","Ready","335","Good","Normal","Normal"],
  ["BTI","BTI0053","Lakop","Ready","360","Good","Normal","Normal"],
  ["BTI","BTI0055","Divisi 2","Ready","320","Good","Normal","Normal"],
  ["BTI","BTI0060","Divisi 2","Ready","330","Good","Normal","Normal"],
  ["BTI","BTI0070","Divisi 2","Ready","196","Good","Normal","Normal"],
  ["BTI","BTI0075","Divisi 2","Ready","200","Good","Normal","Normal"],
  ["BTI","BTI0079","Lakop","Ready","374","Good","Normal","Normal"],
  ["ITI","ITI0003","Kijung","Ready","380","Poor","Normal","Normal"],
  ["ITI","ITI0004","Lakop","Ready","360","Poor","Normal","Normal"],
  ["ITI","ITI0005","Divisi 2","Ready","350","Poor","Normal","Normal"],
  ["ITI","ITI0006","Divisi 2","Ready","340","Poor","Normal","Normal"],
  ["ITI","ITI0016","Lakop","Ready","340","Poor","Normal","Normal"],
  ["ITI","ITI0018","Kijung","Ready","370","Poor","Normal","Normal"],
  ["ITI","ITI0019","Kijung","FADA","-","Poor","Normal","Normal"],
  ["ITI","ITI0022","Lakop ( Kijung )","Ready","200","Poor","Normal","Normal"],
  ["ITI","ITI0023","Lakop","Ready","300","Poor","Normal","Normal"],
  ["ITI","ITI0024","Divisi 2","Ready","200","Poor","Normal","Normal"],
  ["ITI","ITI0028","Divisi 2","Ready","200","Poor","Normal","Normal"],
  ["ITI","ITI0061","Kijung","Ready","300","Average","Normal","Normal"],
  ["ITI","ITI0062","Lakop","Ready","320","Poor","Normal","Normal"],
  ["ITI","ITI0064","Divisi 2","Ready","360","Average","Normal","Normal"],
  ["ITI","ITI0065","Divisi 2","Ready","375","Average","Normal","Normal"],
  ["ITI","ITI0066","Lakop","Ready","400","Average","Normal","Normal"],
  ["ITI","ITI0067","Kijung","Ready","390","Average","Normal","Normal"],
  ["ITI","ITI0068","Kijung","Ready","370","Average","Normal","Normal"],
  ["ITI","ITI0069","Divisi 2","Ready","380","Average","Normal","Normal"],
  ["ITI","ITI0070","Lakop","Ready","270","Average","Normal","Normal"],
  ["ITI","ITI0071","Lakop","FADA","-","Average","Normal","Normal"],
  ["ITI","ITI0072","Kijung","Ready","390","Average","Normal","Normal"],
  ["ITI","ITI0074","Kijung","Ready","400","Average","Normal","Normal"],
  ["ITI","ITI0076","Lakop","Ready","400","Average","Normal","Normal"],
  ["ITI","ITI0082","Divisi 2","Ready","236","Average","Normal","Normal"],
  ["ITI","ITI0085","Divisi 2","Ready","350","Average","Normal","Normal"],
  ["ITI","ITI0086","Lakop","Ready","383","Average","Normal","Normal"],
  ["ITI","ITI0087","Divisi 2","Ready","370","Average","Normal","Normal"],
  ["ITI","ITI0088","Lakop","Ready","350","Average","Normal","Normal"],
  ["ITI","ITI0089","Lakop","Ready","380","Average","Normal","Normal"],
  ["ITI","ITI0090","Kijung","Ready","360","Average","Normal","Normal"],
  ["ITI","ITI0130","Lakop","Ready","300","Good","Normal","Normal"],
  ["ITI","ITI0131","Divisi 2","Ready","190","Good","Normal","Normal"],
  ["ITI","ITI0132","Lakop","Ready","380","Good","Normal","Normal"],
  ["ITI","ITI0133","Divisi 2","Ready","300","Good","Normal","Normal"],
  ["ITI","ITI0134","Divisi 2","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0135","Kijung","FADA","-","Poor","Normal","Normal"],
  ["ITI","ITI0143","Kijung","Ready","370","Good","Normal","Normal"],
  ["ITI","ITI0160","Kijung","Ready","360","Good","Normal","Normal"],
  ["ITI","ITI0161","Lakop ( Div 2 )","Ready","180","Good","Normal","Normal"],
  ["ITI","ITI0162","Divisi 2","Ready","220","Good","Normal","Normal"],
  ["ITI","ITI0163","Divisi 2","Ready","300","Good","Normal","Normal"],
  ["ITI","ITI0164","Divisi 2","Ready","250","Good","Normal","Normal"],
  ["ITI","ITI0171","Kijung","Ready","380","Good","Normal","Normal"],
  ["ITI","ITI0172","Kijung","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0173","Lakop","Ready","360","Good","Normal","Normal"],
  ["ITI","ITI0174","Lakop","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0175","Divisi 2 (Kijung)","Ready","390","Good","Normal","Normal"],
  ["ITI","ITI0176","Divisi 2","Ready","210","Good","Normal","Normal"],
  ["ITI","ITI0177","Divisi 2","Ready","350","Good","Normal","Normal"],
  ["ITI","ITI0243","Kijung","Ready","380","Good","Normal","Normal"],
  ["ITI","ITI0244","Divisi 2","Ready","220","Good","Normal","Normal"],
  ["ITI","ITI0266","Lakop","Ready","340","Good","Normal","Normal"],
  ["ITI","ITI0267","Lakop","Ready","371","Good","Normal","Normal"],
  ["ITI","ITI0268","Kijung","Ready","340","Good","Normal","Normal"],
  ["ITI","ITI0275","Divisi 2","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0277","Divisi 2","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0278","Divisi 2","Ready","350","Good","Normal","Normal"],
  ["ITI","ITI0279","Lakop","Ready","300","Good","Normal","Normal"],
  ["ITI","ITI0280","Kijung","Ready","370","Good","Normal","Normal"],
  ["ITI","ITI0281","Kijung","Ready","380","Good","Normal","Normal"],
  ["ITI","ITI0314","Kijung","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0315","Kijung","Ready","400","Good","Normal","Normal"],
  ["ITI","ITI0316","Kijung","Ready","400","Good","Normal","Normal"],
];

// Format: [kodePipa, area, jenisPipa, uom, good, average, poor, reject]
const PIPA_ROWS: Array<[string, string, string, string, number, number, number, number]> = [
  ["PIP-LKP-GLV", "Lakop", "Galvanis", "Btg", 1178, 0, 0, 223],
  ["PIP-LKP-HDPE", "Lakop", "HDPE", "Btg", 3083, 0, 0, 12],
  ["PIP-LKP-PEROL", "Lakop", "PE ROL EX IRRIGATOR", "Meter", 2551, 0, 0, 0],
  ["PIP-KJG-GLV", "Kijung", "Galvanis", "Btg", 597, 0, 0, 555],
  ["PIP-KJG-HDPE", "Kijung", "HDPE", "Btg", 3679, 0, 99, 0],
  ["PIP-KJG-PEROL", "Kijung", "PE ROL EX IRRIGATOR", "Meter", 9755, 0, 0, 0],
  ["PIP-DV2-GLV", "Divisi 2", "Galvanis", "Btg", 0, 1784, 686, 413],
  ["PIP-DV2-HDPE", "Divisi 2", "HDPE", "Btg", 0, 4420, 1, 0],
  ["PIP-DV2-PEROL", "Divisi 2", "PE ROL EX IRRIGATOR", "Meter", 5108, 0, 0, 0],
];

function normalizeArea(raw: string): string {
  if (raw.startsWith("Kijung")) return "Kijung";
  if (raw.startsWith("Lakop")) return "Lakop";
  return "Divisi 2";
}

async function main() {
  console.log("Mengimpor Master Data Irigasi Estate PG 1...");

  // 1. Pastikan 3 Wilayah resmi PG 1 ada
  const areas = [
    { kode: "Kijung", nama: "Kijung", estate: "Estate PG 1" },
    { kode: "Lakop", nama: "Lakop", estate: "Estate PG 1" },
    { kode: "Divisi 2", nama: "Divisi 2", estate: "Estate PG 1" },
  ];
  const areaMap: Record<string, number> = {};
  for (const a of areas) {
    const w = await prisma.wilayah.upsert({
      where: { kode: a.kode },
      update: { nama: a.nama, estate: a.estate, deletedAt: null },
      create: a,
    });
    areaMap[a.kode] = w.id;
  }

  // 1b. Seed 4 Otoritas Resmi (1 Admin Master + 3 User Area)
  const adminRole = await prisma.role.upsert({
    where: { name: "ADMIN" },
    update: {},
    create: { name: "ADMIN", description: "Admin Master - akses penuh seluruh area." },
  });
  const userRole = await prisma.role.upsert({
    where: { name: "USER" },
    update: {},
    create: { name: "USER", description: "User Area - mengelola data area masing-masing." },
  });

  const accounts = [
    {
      username: "admin",
      email: "admin@ggp.co.id",
      name: "Admin Master PG 1",
      password: "AdminGGP2026!",
      jabatan: "Admin Master Irigasi PG 1",
      roleId: adminRole.id,
      wilayahId: null as number | null,
    },
    {
      username: "lakop",
      email: "lakop@ggp.co.id",
      name: "Petugas Area Lakop",
      password: "LakopGGP2026!",
      jabatan: "Penanggung Jawab Area Lakop",
      roleId: userRole.id,
      wilayahId: areaMap["Lakop"],
    },
    {
      username: "kijung",
      email: "kijung@ggp.co.id",
      name: "Petugas Area Kijung",
      password: "KijungGGP2026!",
      jabatan: "Penanggung Jawab Area Kijung",
      roleId: userRole.id,
      wilayahId: areaMap["Kijung"],
    },
    {
      username: "divisi2",
      email: "divisi2@ggp.co.id",
      name: "Petugas Area Divisi 2",
      password: "Divisi2GGP2026!",
      jabatan: "Penanggung Jawab Area Divisi 2",
      roleId: userRole.id,
      wilayahId: areaMap["Divisi 2"],
    },
  ];

  for (const acc of accounts) {
    const hash = await bcrypt.hash(acc.password, 12);
    await prisma.user.upsert({
      where: { username: acc.username },
      update: {
        name: acc.name,
        jabatan: acc.jabatan,
        roleId: acc.roleId,
        wilayahId: acc.wilayahId,
        isActive: true,
        deletedAt: null,
      },
      create: {
        username: acc.username,
        email: acc.email,
        name: acc.name,
        passwordHash: hash,
        jabatan: acc.jabatan,
        roleId: acc.roleId,
        wilayahId: acc.wilayahId,
        isActive: true,
      },
    });
  }

  // Soft-delete data preview lama agar statistik 100% sesuai Excel
  await prisma.engine.updateMany({
    where: { kodeUnit: { startsWith: "ENG-PG1-" } },
    data: { deletedAt: new Date() },
  });
  await prisma.irrigator.updateMany({
    where: { kodeUnit: { startsWith: "IRR-PG1-" } },
    data: { deletedAt: new Date() },
  });
  await prisma.pipa.updateMany({
    where: { kodePipa: { in: ["PIP-HDPE-6IN", "PIP-ALU-4IN", "PIP-PVC-4IN"] } },
    data: { deletedAt: new Date() },
  });

  // 2. Seed 106 EngineIrigasi
  for (const [tipe, kode, tahun, sumberAir, area, kondisi, kalibrasi, kapasitasTangki, grade, rpm, hm, thermal, ampere, keterangan] of ENGINE_ROWS) {
    const wilayahId = areaMap[normalizeArea(area)];
    await prisma.engine.upsert({
      where: { kodeUnit: kode },
      update: {
        tipe,
        merek: tipe,
        tahunPerolehan: tahun,
        sumberAir,
        kalibrasi,
        kapasitasTangki,
        grade,
        rpm,
        hm,
        thermalIndicator: thermal,
        ampereCharge: ampere,
        wilayahId,
        kondisi,
        statusKetersediaan: kondisi,
        catatan: keterangan,
        deletedAt: null,
      },
      create: {
        kodeUnit: kode,
        tipe,
        merek: tipe,
        tahunPerolehan: tahun,
        sumberAir,
        kalibrasi,
        kapasitasTangki,
        grade,
        rpm,
        hm,
        thermalIndicator: thermal,
        ampereCharge: ampere,
        wilayahId,
        kondisi,
        statusKetersediaan: kondisi,
        catatan: keterangan,
      },
    });
  }

  // 3. Seed 92 IrigatorIrigasi
  for (const [tipe, kode, areaRaw, kondisi, panjangPe, grade, pressureGauge, speedController] of IRRIGATOR_ROWS) {
    const wilayahId = areaMap[normalizeArea(areaRaw)];
    await prisma.irrigator.upsert({
      where: { kodeUnit: kode },
      update: {
        tipe,
        merek: tipe,
        namaUnit: `${tipe} - ${kode}`,
        panjangPe,
        grade,
        pressureGauge,
        speedController,
        wilayahId,
        lokasiOperasional: areaRaw,
        kondisi,
        statusPenggunaan: kondisi,
        deletedAt: null,
      },
      create: {
        kodeUnit: kode,
        tipe,
        merek: tipe,
        namaUnit: `${tipe} - ${kode}`,
        panjangPe,
        grade,
        pressureGauge,
        speedController,
        wilayahId,
        lokasiOperasional: areaRaw,
        kondisi,
        statusPenggunaan: kondisi,
      },
    });
  }

  // 4. Seed 9 PipaIrigasi
  for (const [kodePipa, area, jenisPipa, satuan, good, average, poor, reject] of PIPA_ROWS) {
    const wilayahId = areaMap[area];
    const stok = good + average + poor + reject;
    await prisma.pipa.upsert({
      where: { kodePipa },
      update: {
        jenisPipa,
        diameter: jenisPipa === "PE ROL EX IRRIGATOR" ? "Roll PE" : "Standard",
        satuan,
        good,
        average,
        poor,
        reject,
        stok,
        wilayahId,
        lokasiPenyimpanan: `Area ${area}`,
        kondisi: good > 0 ? "Good" : average > 0 ? "Average" : "Poor",
        deletedAt: null,
      },
      create: {
        kodePipa,
        jenisPipa,
        diameter: jenisPipa === "PE ROL EX IRRIGATOR" ? "Roll PE" : "Standard",
        satuan,
        good,
        average,
        poor,
        reject,
        stok,
        wilayahId,
        lokasiPenyimpanan: `Area ${area}`,
        kondisi: good > 0 ? "Good" : average > 0 ? "Average" : "Poor",
      },
    });
  }

  const [engCount, irrCount, pipaCount] = await Promise.all([
    prisma.engine.count({ where: { deletedAt: null } }),
    prisma.irrigator.count({ where: { deletedAt: null } }),
    prisma.pipa.count({ where: { deletedAt: null } }),
  ]);

  console.log(`Selesai! Engine aktif: ${engCount}, Irrigator aktif: ${irrCount}, Pipa aktif: ${pipaCount}`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
