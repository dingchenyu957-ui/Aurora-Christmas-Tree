export interface ThemeConfig {
  auroraPrimary: string; auroraSecondary: string; auroraAccent: string;
  treePrimary: string; treeHighlight: string; ribbonColor: string; starColor: string;
  ornamentColors: string[]; groundReflectionColor: string;
  bloomStrength: number; glowIntensity: number; auroraIntensity: number; starHalo: number; reflectionStrength: number;
}
export const THEMES: Record<string, ThemeConfig> = {
  "Original Aurora": { auroraPrimary: "#18e39c", auroraSecondary: "#7938df", auroraAccent: "#42dfe6", treePrimary: "#668fce", treeHighlight: "#edf7ff", ribbonColor: "#dbedff", starColor: "#eef8ff", ornamentColors: ["#d82d3e", "#eac26c", "#4285c7", "#4b9d78"], groundReflectionColor: "#568ca6", bloomStrength: 0.52, glowIntensity: 1, auroraIntensity: 1, starHalo: 1, reflectionStrength: 0.7 },
  "Classic Christmas": { auroraPrimary: "#145e49", auroraSecondary: "#9d303b", auroraAccent: "#ddb568", treePrimary: "#167354", treeHighlight: "#f9e1ae", ribbonColor: "#f6d9a0", starColor: "#fff0c7", ornamentColors: ["#c81831", "#eac26c", "#c81831", "#eac26c"], groundReflectionColor: "#907d70", bloomStrength: 0.52, glowIntensity: 1, auroraIntensity: 1, starHalo: 1, reflectionStrength: 0.7 },
  "Ice Crystal": { auroraPrimary: "#4bc9dc", auroraSecondary: "#8c7dd2", auroraAccent: "#b7efff", treePrimary: "#68b5df", treeHighlight: "#f4ffff", ribbonColor: "#d5f4ff", starColor: "#f1ffff", ornamentColors: ["#82cef4", "#e3f6ff", "#7da5de", "#c1b7ed"], groundReflectionColor: "#82cde9", bloomStrength: 0.52, glowIntensity: 1, auroraIntensity: 1, starHalo: 1, reflectionStrength: 0.7 },
  "Violet Dream": { auroraPrimary: "#9554d5", auroraSecondary: "#e15caa", auroraAccent: "#a6b5f8", treePrimary: "#a071d1", treeHighlight: "#ffe8f5", ribbonColor: "#f4bde5", starColor: "#fff1fd", ornamentColors: ["#db76aa", "#dba890", "#b58bdf", "#f2cde7"], groundReflectionColor: "#ae85c5", bloomStrength: 0.52, glowIntensity: 1, auroraIntensity: 1, starHalo: 1, reflectionStrength: 0.7 },
  "Rose Gold": { auroraPrimary: "#c27a87", auroraSecondary: "#ae79a3", auroraAccent: "#e7c6a3", treePrimary: "#c59b96", treeHighlight: "#fff0dc", ribbonColor: "#f4d2b8", starColor: "#fff1d9", ornamentColors: ["#cf8c80", "#e4c598", "#bc8494", "#f1dec6"], groundReflectionColor: "#ba9998", bloomStrength: 0.52, glowIntensity: 1, auroraIntensity: 1, starHalo: 1, reflectionStrength: 0.7 },
};
export const ORNAMENT_TYPES = ["Baubles", "Bells", "Snowflakes", "Candy canes", "Stars", "Bows", "Icicles"] as const;
export interface OrnamentSettings { enabled: boolean[]; count: number; size: number; density: number; }
export const DEFAULT_ORNAMENTS: OrnamentSettings = { enabled: ORNAMENT_TYPES.map(() => true), count: 88, size: 1, density: 1 };
