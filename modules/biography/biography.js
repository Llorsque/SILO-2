import { el, clear } from "../../core/dom.js";
import { sectionCard } from "../../core/layout.js";
import { loadDataset } from "../../core/storage.js";

export function mountBiography(root){
  clear(root);
  const rows = loadDataset();
  root.appendChild(sectionCard({
    title:"Biografie",
    subtitle:"Stap 0 placeholder (hier bouwen we later het rijderprofiel).",
    children:[
      el("div", { class:"notice" }, rows ? `Dataset geladen: ${rows.length.toLocaleString("nl-NL")} rijen.` : "Geen dataset geladen."),
      el("div", { class:"muted", style:"font-size:12px; margin-top:8px" }, "Volgende stap: rijder selecteren + kerninfo + timeline.")
    ]
  }));
}
