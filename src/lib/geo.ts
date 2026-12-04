/** Countries with a province picker in address forms, and their provinces. */

export const SPAIN_PROVINCES = [
  "A Coruña", "Álava", "Albacete", "Alicante", "Almería", "Asturias", "Ávila", "Badajoz", "Barcelona", "Burgos",
  "Cáceres", "Cádiz", "Cantabria", "Castellón", "Ceuta", "Ciudad Real", "Córdoba", "Cuenca", "Gipuzkoa", "Girona",
  "Granada", "Guadalajara", "Huelva", "Huesca", "Illes Balears", "Jaén", "La Rioja", "Las Palmas", "León", "Lleida",
  "Lugo", "Madrid", "Málaga", "Melilla", "Murcia", "Navarra", "Ourense", "Palencia", "Pontevedra", "Salamanca",
  "Santa Cruz de Tenerife", "Segovia", "Sevilla", "Soria", "Tarragona", "Teruel", "Toledo", "Valencia", "Valladolid",
  "Bizkaia", "Zamora", "Zaragoza",
].sort((a, b) => a.localeCompare(b, "es"));

/**
 * Italian provinces, metropolitan cities and equivalent bodies (Italian names, as used in addresses).
 * Friuli-Venezia Giulia keeps its four historical areas; Sardinia uses the 2025 arrangement.
 */
export const ITALY_PROVINCES = [
  // Piemonte
  "Alessandria", "Asti", "Biella", "Cuneo", "Novara", "Torino", "Verbano-Cusio-Ossola", "Vercelli",
  // Valle d'Aosta
  "Aosta",
  // Lombardia
  "Bergamo", "Brescia", "Como", "Cremona", "Lecco", "Lodi", "Mantova", "Milano", "Monza e Brianza", "Pavia", "Sondrio", "Varese",
  // Trentino-Alto Adige
  "Bolzano", "Trento",
  // Veneto
  "Belluno", "Padova", "Rovigo", "Treviso", "Venezia", "Verona", "Vicenza",
  // Friuli-Venezia Giulia
  "Gorizia", "Pordenone", "Trieste", "Udine",
  // Liguria
  "Genova", "Imperia", "La Spezia", "Savona",
  // Emilia-Romagna
  "Bologna", "Ferrara", "Forlì-Cesena", "Modena", "Parma", "Piacenza", "Ravenna", "Reggio Emilia", "Rimini",
  // Toscana
  "Arezzo", "Firenze", "Grosseto", "Livorno", "Lucca", "Massa-Carrara", "Pisa", "Pistoia", "Prato", "Siena",
  // Umbria
  "Perugia", "Terni",
  // Marche
  "Ancona", "Ascoli Piceno", "Fermo", "Macerata", "Pesaro e Urbino",
  // Lazio
  "Frosinone", "Latina", "Rieti", "Roma", "Viterbo",
  // Abruzzo
  "Chieti", "L'Aquila", "Pescara", "Teramo",
  // Molise
  "Campobasso", "Isernia",
  // Campania
  "Avellino", "Benevento", "Caserta", "Napoli", "Salerno",
  // Puglia
  "Bari", "Barletta-Andria-Trani", "Brindisi", "Foggia", "Lecce", "Taranto",
  // Basilicata
  "Matera", "Potenza",
  // Calabria
  "Catanzaro", "Cosenza", "Crotone", "Reggio Calabria", "Vibo Valentia",
  // Sicilia
  "Agrigento", "Caltanissetta", "Catania", "Enna", "Messina", "Palermo", "Ragusa", "Siracusa", "Trapani",
  // Sardegna
  "Cagliari", "Gallura Nord-Est Sardegna", "Medio Campidano", "Nuoro", "Ogliastra", "Oristano", "Sassari", "Sulcis Iglesiente",
].sort((a, b) => a.localeCompare(b, "it"));

export const COUNTRIES = ["España", "Italia"] as const;
export type Country = (typeof COUNTRIES)[number];

export const PROVINCES_BY_COUNTRY: Record<Country, string[]> = {
  España: SPAIN_PROVINCES,
  Italia: ITALY_PROVINCES,
};

export const provincesFor = (country: string | null | undefined): string[] =>
  PROVINCES_BY_COUNTRY[(country ?? "") as Country] ?? [];

/** Spanish postal codes start with the province number (01 Álava … 52 Melilla). */
const SPAIN_ZIP_PROVINCES = [
  "Álava", "Albacete", "Alicante", "Almería", "Ávila", "Badajoz", "Illes Balears", "Barcelona", "Burgos", "Cáceres",
  "Cádiz", "Castellón", "Ciudad Real", "Córdoba", "A Coruña", "Cuenca", "Girona", "Granada", "Guadalajara", "Gipuzkoa",
  "Huelva", "Huesca", "Jaén", "León", "Lleida", "La Rioja", "Lugo", "Madrid", "Málaga", "Murcia",
  "Navarra", "Ourense", "Asturias", "Palencia", "Las Palmas", "Pontevedra", "Salamanca", "Santa Cruz de Tenerife", "Cantabria", "Segovia",
  "Sevilla", "Soria", "Tarragona", "Teruel", "Toledo", "Valencia", "Valladolid", "Bizkaia", "Zamora", "Zaragoza",
  "Ceuta", "Melilla",
];

/** Province for a Spanish postal code ("33001" → "Asturias"), or null. */
export function provinceFromZip(country: string | null | undefined, zip: string | null | undefined): string | null {
  if ((country ?? "España") !== "España") return null;
  const m = zip?.trim().match(/^(\d{2})\d{3}$/);
  if (!m) return null;
  return SPAIN_ZIP_PROVINCES[Number(m[1]) - 1] ?? null;
}
