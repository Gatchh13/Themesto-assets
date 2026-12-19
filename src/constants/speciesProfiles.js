// ============================================================
// 🦎 SPECIES CARE PROFILES
// Maps common species names / aliases to recommended care ranges.
// All temperatures in °C; conversion is applied at display time via fmtTemp.
// Thresholds marked with `alert: true` are auto-applied when the user
// clicks "Apply to thresholds" in the Animal tab.
// ============================================================
export const SPECIES_PROFILES = {
  "Correlophus ciliatus": {
    displayName: "Crested Gecko", category: "Reptiles",
    aliases: ["crested gecko", "correlophus ciliatus", "crestie", "cgd"],
    tempDayMin: 22, tempDayMax: 26,
    tempNightMin: 18, tempNightMax: 22,
    humidityMin: 60, humidityMax: 80,
    uvIndexMin: 0, uvIndexMax: 2,
    notes: "Temperatures above 29°C are dangerous. Avoid sustained heat. Allow humidity to drop to 50% between misting cycles.",
    sources: "Reptiles Magazine, Josh's Frogs care sheets",
  },
  "Rhacodactylus leachianus": {
    displayName: "Leachie Gecko", category: "Reptiles",
    aliases: ["leachianus", "leachie", "rhacodactylus leachianus", "new caledonian giant gecko"],
    tempDayMin: 24, tempDayMax: 28,
    tempNightMin: 20, tempNightMax: 24,
    humidityMin: 60, humidityMax: 80,
    uvIndexMin: 0, uvIndexMax: 2,
    notes: "Similar husbandry to Crested Geckos but slightly warmer. Very sensitive to stress.",
    sources: "Leachie Society",
  },
  "Phelsuma grandis": {
    displayName: "Giant Day Gecko", category: "Reptiles",
    aliases: ["phelsuma grandis", "giant day gecko", "madagascar day gecko"],
    tempDayMin: 28, tempDayMax: 32,
    tempNightMin: 22, tempNightMax: 26,
    humidityMin: 50, humidityMax: 70,
    uvIndexMin: 2, uvIndexMax: 5,
    notes: "Requires UVB lighting and higher daytime temperatures. Provide basking spot at 35°C.",
    sources: "CGCA care sheets",
  },
  "Lepidodactylus lugubris": {
    displayName: "Mourning Gecko", category: "Reptiles",
    aliases: ["mourning gecko", "lepidodactylus lugubris"],
    tempDayMin: 22, tempDayMax: 28,
    tempNightMin: 18, tempNightMax: 22,
    humidityMin: 60, humidityMax: 80,
    uvIndexMin: 0, uvIndexMax: 1,
    notes: "Hardy and easy to keep. Parthenogenetic — colonies can be all-female.",
    sources: "Josh's Frogs",
  },
  "Anolis carolinensis": {
    displayName: "Green Anole", category: "Reptiles",
    aliases: ["green anole", "anolis carolinensis", "american anole"],
    tempDayMin: 24, tempDayMax: 29,
    tempNightMin: 18, tempNightMax: 22,
    humidityMin: 60, humidityMax: 80,
    uvIndexMin: 2, uvIndexMax: 5,
    notes: "Requires UVB and a thermal gradient with a basking spot around 32°C.",
    sources: "Reptiles Magazine",
  },
  "Triops longicaudatus": {
    displayName: "American Tadpole Shrimp", category: "Aquatic",
    aliases: ["triops longicaudatus", "triops", "tadpole shrimp", "american triops"],
    enclosureType: "aquarium",
    tempDayMin: 22, tempDayMax: 27,
    tempNightMin: 20, tempNightMax: 25,
    humidityMin: 100, humidityMax: 100,
    uvIndexMin: 0, uvIndexMax: 0,
    notes: "Requires distilled or spring water for hatching. Needs 12–14 hours of light per day. pH 7.0–8.0. Sensitive to chlorine — never use tap water.",
    sources: "Triops.com, Aquatic Arts care guides",
  },
  "Triops cancriformis": {
    displayName: "European Tadpole Shrimp", category: "Aquatic",
    aliases: ["triops cancriformis", "european triops", "cancriformis"],
    enclosureType: "aquarium",
    tempDayMin: 20, tempDayMax: 25,
    tempNightMin: 18, tempNightMax: 22,
    humidityMin: 100, humidityMax: 100,
    uvIndexMin: 0, uvIndexMax: 0,
    notes: "Slightly cooler water than T. longicaudatus. Omnivorous benthic feeders — will scavenge substrate. pH 7.0–8.0.",
    sources: "European Triops Society, Triopsking care sheets",
  },
  "Lactuca sativa": {
    displayName: "Lettuce (Hydroponics)", category: "Hydroponics",
    aliases: ["lettuce", "lactuca sativa", "hydroponic lettuce", "leafy greens"],
    enclosureType: "hydroponics",
    tempDayMin: 18, tempDayMax: 24,
    tempNightMin: 15, tempNightMax: 18,
    humidityMin: 50, humidityMax: 70,
    uvIndexMin: 0, uvIndexMax: 0,
    notes: "Requires pH 5.8–6.2. Ideal EC 1.2–1.8 mS/cm. Keep water highly oxygenated with an air pump. Harvest outer leaves continuously for ongoing yield.",
    sources: "Hydroponics Research Institute, Maximum Yield magazine",
  },
  "Solanum lycopersicum": {
    displayName: "Tomato (Agriculture)", category: "Agriculture",
    aliases: ["tomato", "solanum lycopersicum", "tomatoes"],
    enclosureType: "agriculture",
    tempDayMin: 21, tempDayMax: 29,
    tempNightMin: 16, tempNightMax: 20,
    humidityMin: 65, humidityMax: 85,
    uvIndexMin: 4, uvIndexMax: 8,
    notes: "Heavy feeder — requires regular fertilization. Deep soil watering every 2–3 days. Strong full-spectrum light required for fruiting. Pinch suckers for higher yield.",
    sources: "University of Florida IFAS Extension, RHS Grow Your Own",
  },
};

// Looks up a profile by species string — tries exact key match first, then aliases.
// Returns null if no profile is found.
export function lookupSpeciesProfile(speciesStr) {
  if (!speciesStr) return null;
  const lower = speciesStr.toLowerCase().trim();
  for (const [key, profile] of Object.entries(SPECIES_PROFILES)) {
    if (lower === key.toLowerCase()) return profile;
    if (profile.aliases.some(a => lower.includes(a))) return profile;
  }
  return null;
}
