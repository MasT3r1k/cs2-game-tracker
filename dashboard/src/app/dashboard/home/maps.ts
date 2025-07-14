export const mapNameOverrides: Record<string, string> = {
  // Competitive / Active Duty
  de_dust2: "Dust II",
  de_inferno: "Inferno",
  de_mirage: "Mirage",
  de_nuke: "Nuke",
  de_overpass: "Overpass",
  de_vertigo: "Vertigo",
  de_anubis: "Anubis",
  de_ancient: "Ancient",

  // Retakes / Wingman / Community
  de_train: "Train",
  de_cache: "Cache",
  de_cbble: "Cobblestone",
  de_canals: "Canals",
  de_chlorine: "Chlorine",
  de_mutiny: "Mutiny",
  de_austria: "Austria",
  de_breach: "Breach",
  de_seaside: "Seaside",
  de_ruby: "Ruby",
  de_grind: "Grind",
  de_mocha: "Mocha",
  de_guard: "Guard",
  de_favela: "Favela",
  de_elysion: "Elysion",
  de_agency: "Agency",
  de_shipped: "Shipped",
  de_lite: "Lite",
  de_clan1_mill: "Mill",
  de_shortdust: "Shortdust",

  // Demolition / Arms Race
  ar_baggage: "Baggage",
  ar_shoots: "Shoots",
  ar_lake: "Lake",
  ar_safehouse: "Safehouse",
  ar_stmarc: "St. Marc",
  ar_monastery: "Monastery",
  ar_dizzy: "Dizzy",

  // Flying Scoutsman / Misc
  de_rialto: "Rialto",
  de_sugarcane: "Sugarcane",
  de_vertigodrop: "Vertigo Drop",
  gd_riptide: "Riptide",
  gd_crashsite: "Crashsite",

  // Hostage rescue
  cs_office: "Office",
  cs_italy: "Italy",
  cs_agency: "Agency",
  cs_militia: "Militia",
  cs_assault: "Assault",

  // Training / Unknown
  training1: "Training",
  workshop: "Workshop Map"
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export function normalizeMap(mapCode: string): string {
  return mapNameOverrides[mapCode] || capitalize(mapCode.replace(/^(de|cs|ar|gd)_/, ""));
}