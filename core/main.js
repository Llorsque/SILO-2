import { router } from "./router.js";
import { initDataset } from "./storage.js";

import { mountHome } from "../modules/home/home.js";
import { mountDashboard } from "../modules/dashboard/dashboard.js";
import { mountFilters } from "../modules/filters/filters.js";
import { mountHeadToHead } from "../modules/headtohead/headtohead.js";
import { mountChampions } from "../modules/champions/champions.js";
import { mountBiography } from "../modules/biography/biography.js";
import { mountSettings } from "../modules/settings/settings.js";
import { mountHealth } from "../modules/health/health.js";

const root = document.getElementById("appRoot");

function safe(fn, route){
  return () => {
    try{
      fn(root);
    }catch(err){
      console.error(`[SILO] Module crash in route "${route}"`, err);
      root.innerHTML = "";
      const pre = document.createElement("pre");
      pre.className = "notice notice--error";
      pre.textContent = `Module crash: ${route}\n\n` + (err?.stack || String(err));
      root.appendChild(pre);
    }
  };
}

document.getElementById("btnGoHome").addEventListener("click", () => router.go("home"));
const btnSettings = document.getElementById("btnGoSettings");
if(btnSettings) btnSettings.addEventListener("click", () => router.go("settings"));

router.register("home", safe(mountHome, "home"));
router.register("dashboard", safe(mountDashboard, "dashboard"));
router.register("filters", safe(mountFilters, "filters"));
router.register("headtohead", safe(mountHeadToHead, "headtohead"));
router.register("champions", safe(mountChampions, "champions"));

(async () => {
  await initDataset();
  router.start();
})();
