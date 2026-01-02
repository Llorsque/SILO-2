import { saveDataset } from "./storage.js";

function findSheetName(wb, preferred){
  const names = wb.SheetNames || [];
  if(!names.length) return null;

  const exact = names.find(n => n === preferred);
  if(exact) return exact;

  const lower = preferred.toLowerCase();
  const ci = names.find(n => String(n).toLowerCase() === lower);
  if(ci) return ci;

  const ciTrim = names.find(n => String(n).trim().toLowerCase() === lower);
  if(ciTrim) return ciTrim;

  return null;
}

function norm(v){ return String(v ?? "").trim(); }
function lower(v){ return norm(v).toLowerCase(); }

// Excel date serial -> yyyy-mm-dd
function excelDateToISO(serial){
  // Excel serial date: days since 1899-12-30 (with 1900 leap bug)
  // We'll use UTC to avoid TZ drift.
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(ms);
  if(Number.isNaN(d.getTime())) return "";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth()+1).padStart(2,"0");
  const day = String(d.getUTCDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}

function parseDateISO(v){
  if(v == null || v === "") return "";
  if(v instanceof Date && !Number.isNaN(v.getTime())){
    const y=v.getFullYear();
    const m=String(v.getMonth()+1).padStart(2,"0");
    const d=String(v.getDate()).padStart(2,"0");
    return `${y}-${m}-${d}`;
  }
  if(typeof v === "number"){
    if(v > 20000 && v < 60000) return excelDateToISO(v);
    // Might be yyyymmdd
    if(v > 19000101 && v < 21001231){
      const s=String(Math.trunc(v));
      return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    }
  }
  const s = norm(v);
  if(!s) return "";
  // dd-mm-yyyy or dd/mm/yyyy
  const m1 = s.match(/^(\d{1,2})[\-/](\d{1,2})[\-/](\d{4})$/);
  if(m1){
    const dd=String(m1[1]).padStart(2,"0");
    const mm=String(m1[2]).padStart(2,"0");
    const yy=m1[3];
    return `${yy}-${mm}-${dd}`;
  }
  // yyyy-mm-dd
  const m2 = s.match(/^(\d{4})[\-/](\d{1,2})[\-/](\d{1,2})$/);
  if(m2){
    const yy=m2[1];
    const mm=String(m2[2]).padStart(2,"0");
    const dd=String(m2[3]).padStart(2,"0");
    return `${yy}-${mm}-${dd}`;
  }
  // last resort: Date.parse
  const t = Date.parse(s);
  if(!Number.isNaN(t)){
    const d = new Date(t);
    const y=d.getFullYear();
    const m=String(d.getMonth()+1).padStart(2,"0");
    const day=String(d.getDate()).padStart(2,"0");
    return `${y}-${m}-${day}`;
  }
  return "";
}

function seasonYears(v){
  if(v == null || v === "") return [];
  if(v instanceof Date && !Number.isNaN(v.getTime())){
    const y=v.getFullYear();
    return (y>=1900 && y<=2100) ? [y] : [];
  }
  if(typeof v === "number"){
    if(v >= 1900 && v <= 2100) return [Math.trunc(v)];
    // sometimes stored as excel serial; interpret year from date
    if(v > 20000 && v < 60000){
      const iso = excelDateToISO(v);
      const y = Number(iso.slice(0,4));
      return (y>=1900 && y<=2100) ? [y] : [];
    }
  }
  const s = norm(v);
  const matches = s.match(/(?:19|20)\d{2}/g) || [];
  const years = Array.from(new Set(matches.map(x => Number(x)).filter(n => n>=1900 && n<=2100)));
  if(years.length) return years;
  const digits = Number(s.replace(/[^0-9]/g,""));
  if(Number.isFinite(digits) && digits>=1900 && digits<=2100) return [digits];
  return [];
}

function toernooiType(wedstrijd){
  const s = lower(wedstrijd);
  if(
    s.includes("olympische spelen") ||
    s.includes("olympic games") ||
    s.includes("olympics") ||
    (s.includes("olympic") && s.includes("games")) ||
    s === "os" || s.startsWith("os ") || s.endsWith(" os") ||
    s.includes("olymp")
  ) return "OS";

  if(
    s.includes("wereldkampioenschap") ||
    s.includes("world championship") ||
    s.includes("world championships") ||
    s.includes("world champ") ||
    s === "wk" || s.startsWith("wk ") || s.endsWith(" wk")
  ) return "WK";

  return "";
}

function afstandKey(v){
  const s = lower(v);
  if(!s) return "";
  if(s.includes("eindklassement") || s.includes("overall")) return "Eindklassement";
  if(s.includes("500")) return "500m";
  if(s.includes("1000")) return "1000m";
  if(s.includes("1500")) return "1500m";
  return "";
}

function sekseKey(v){
  const s = lower(v);
  if(s === "man" || s === "mannen" || s === "m") return "man";
  if(s === "vrouw" || s === "vrouwen" || s === "v") return "vrouw";
  return "";
}

function isFinalA(v){
  const s = lower(v);
  return s === "final a" || s.includes("final a");
}

function normalizeRows(rows){
  return rows.map((r) => {
    const race = r["Race"];
    const ranking = r["Ranking"];
    const naam = r["Naam"];
    const nat = r["Nat."];
    const wedstrijd = r["Wedstrijd"];
    const locatie = r["Locatie"];
    const afstand = r["Afstand"];
    const datum = r["Datum"];
    const seizoen = r["Seizoen"];
    const sekse = r["Sekse"];

    const iso = parseDateISO(datum);
    const years = seasonYears(seizoen);

    const row = { ...r };

    row._race_norm = lower(race);
    row._is_finalA = isFinalA(race);

    const rn = Number(String(ranking).replace(",","."));
    row._ranking_num = Number.isFinite(rn) ? rn : null;

    row._naam_norm = norm(naam);
    row._nat_norm = norm(nat).toUpperCase();

    row._wedstrijd_norm = lower(wedstrijd);
    row._toernooi_type = toernooiType(wedstrijd);

    row._locatie_norm = lower(locatie);
    row._afstand_key = afstandKey(afstand);

    row._datum_iso = iso;
    row._datum_ms = iso ? Date.parse(iso+"T00:00:00Z") : null;

    row._seizoen_years = years;
    row._seizoen_display = years.length ? Math.max(...years) : null;

    row._sekse_key = sekseKey(sekse);

    // Stable event key for "zelfde uitslag"
    row._event_key = [
      row._wedstrijd_norm,
      row._locatie_norm,
      row._afstand_key,
      row._datum_iso,
      row._race_norm,
      row._sekse_key,
      String(row._seizoen_display ?? "")
    ].join("||");

    return row;
  });
}

export async function importExcelFile(file){
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type:"array" });

  // HARD contract: use ONLY sheet 'results'
  const sheetName = findSheetName(wb, "results");
  if(!sheetName){
    throw new Error("SILO verwacht een tabblad genaamd 'results'. Geen ander tabblad wordt geïmporteerd.");
  }
  const ws = wb.Sheets[sheetName];
  if(!ws) throw new Error("Tabblad 'results' is leeg of niet leesbaar.");

  const rowsRaw = XLSX.utils.sheet_to_json(ws, { defval:"" });
  const rows = normalizeRows(rowsRaw);

  const columns = rowsRaw[0] ? Object.keys(rowsRaw[0]) : [];
  const required = ["Race","Ranking","Naam","Nat.","Opmerking","Wedstrijd","Locatie","Afstand","Datum","Seizoen","Sekse","winnaar"];
  const missingRequired = required.filter(h => !columns.includes(h));

  const meta = {
    sheetName,
    rowCount: rows.length,
    columns,
    missingRequired,
    sampleRow: rowsRaw[0] || null,
    updatedAt: new Date().toISOString(),
    normalized: true
  };

  await saveDataset(rows, meta);
  return rows;
}
