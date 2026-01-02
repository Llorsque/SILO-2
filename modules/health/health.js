import { el, clear } from "../../core/dom.js";
import { sectionCard } from "../../core/layout.js";
import { loadDataset, loadMeta } from "../../core/storage.js";

const REQUIRED = ["Race","Ranking","Naam","Nat.","Opmerking","Wedstrijd","Locatie","Afstand","Datum","Seizoen","Sekse","winnaar"];

function norm(v){ return String(v ?? "").trim(); }
function lower(v){ return norm(v).toLowerCase(); }

function badge(ok, txt){
  return el("span", { class: "badge " + (ok ? "badge--ok" : "badge--bad") }, txt);
}

function countBy(rows, fn){
  const m = new Map();
  for(const r of rows){
    const k = fn(r);
    if(!k) continue;
    m.set(k, (m.get(k)||0)+1);
  }
  return Array.from(m.entries()).sort((a,b)=>b[1]-a[1]);
}

export function mountHealth(root){
  clear(root);

  const meta = loadMeta() || {};
  const rows = loadDataset() || [];
  const columns = meta.columns || (rows[0] ? Object.keys(rows[0]) : []);
  const missing = REQUIRED.filter(h => !columns.includes(h));

  const sample = meta.sampleRow || (rows[0] || null);

  // Quick distributions (best effort; use normalized fields if present)
  const byTournament = countBy(rows, r => r._toernooi_type || "");
  const byDistance = countBy(rows, r => r._afstand_key || "");
  const bySex = countBy(rows, r => r._sekse_key || "");
  const byYear = (() => {
    const m = new Map();
    for(const r of rows){
      const ys = r._seizoen_years;
      if(Array.isArray(ys)){
        for(const y of ys){
          if(!y) continue;
          m.set(String(y), (m.get(String(y))||0)+1);
        }
      }
    }
    return Array.from(m.entries()).sort((a,b)=>Number(a[0])-Number(b[0]));
  })();

  const colList = el("div", { class:"pillbox" },
    columns.map(c => el("span", { class:"pill" }, c))
  );

  const requiredTable = el("table", { class:"table" }, [
    el("thead", {}, el("tr", {}, [
      el("th", {}, "Vereist veld"),
      el("th", {}, "Status"),
      el("th", {}, "Voorbeeld (eerste rij)"),
    ])),
    el("tbody", {}, REQUIRED.map(h => {
      const ok = columns.includes(h);
      const val = sample && sample[h] != null ? String(sample[h]) : "—";
      return el("tr", {}, [
        el("td", {}, h),
        el("td", {}, ok ? badge(true, "OK") : badge(false, "Ontbreekt")),
        el("td", { class:"muted", style:"font-size:12px" }, val.slice(0,120))
      ]);
    }))
  ]);

  function smallDist(title, arr, max=12){
    return el("div", { class:"card card--sub" }, [
      el("div", { class:"card__title" }, title),
      arr.length ? el("div", { class:"muted", style:"font-size:12px; margin-top:6px; display:grid; gap:6px" },
        arr.slice(0,max).map(([k,v]) => el("div", { class:"row", style:"justify-content:space-between" }, [
          el("span", {}, k),
          el("span", { class:"muted" }, String(v))
        ]))
      ) : el("div", { class:"muted", style:"font-size:12px; margin-top:6px" }, "—")
    ]);
  }

  root.appendChild(sectionCard({
    title:"Data controle",
    subtitle:"Stap 0: controleer of SILO de juiste sheet/kolommen inleest en normaliseert.",
    children:[
      el("div", { class:"grid grid--3" }, [
        el("div", { class:"card card--sub" }, [
          el("div", { class:"card__title" }, "Bron"),
          el("div", { class:"muted", style:"font-size:12px; margin-top:6px" },
            `Sheet: ${meta.sheetName || "—"}`
          ),
          el("div", { class:"muted", style:"font-size:12px; margin-top:4px" },
            `Rijen: ${rows.length.toLocaleString("nl-NL")}`
          ),
          el("div", { class:"muted", style:"font-size:12px; margin-top:4px" },
            `Updated: ${meta.updatedAt || "—"}`
          ),
        ]),
        el("div", { class:"card card--sub" }, [
          el("div", { class:"card__title" }, "Kolommen"),
          el("div", { class:"muted", style:"font-size:12px; margin-top:6px" },
            missing.length ? `Ontbrekend: ${missing.join(", ")}` : "Alle vereiste kolommen aanwezig."
          ),
          el("div", { style:"height:10px" }),
          colList
        ]),
        el("div", { class:"card card--sub" }, [
          el("div", { class:"card__title" }, "Voorbeeldregel"),
          el("pre", { class:"pre", style:"margin-top:8px; max-height:220px; overflow:auto" },
            sample ? JSON.stringify(sample, null, 2) : "Geen sample beschikbaar."
          )
        ]),
      ]),
      el("div", { class:"hr" }),
      requiredTable,
      el("div", { class:"hr" }),
      el("div", { class:"grid grid--4" }, [
        smallDist("Toernooi-type (OS/WK)", byTournament),
        smallDist("Afstand key", byDistance),
        smallDist("Sekse", bySex),
        smallDist("Jaar (seizoen-years)", byYear, 20),
      ])
    ]
  }));
}
