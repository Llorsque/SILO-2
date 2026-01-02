import { el, clear } from "../../core/dom.js";
import { sectionCard } from "../../core/layout.js";

export function mountOverview(root){
  clear(root);
  root.appendChild(sectionCard({
    title:"Overzicht (deprecated)",
    subtitle:"Deze route gebruiken we niet meer. Gebruik Biografie of Data controle.",
    children:[ el("div", { class:"notice" }, "Ga terug naar Menu.") ]
  }));
}
