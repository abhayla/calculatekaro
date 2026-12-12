import { listCalculators } from "../calculators/core/registry";
import { CALCULATOR_CATEGORIES, type CalculatorCategory } from "../calculators/core/types";

/**
 * The ONE calculator list behind the home page and the menu (owner decision 2026-12-12,
 * docs/plug-and-play/MIGRATION.md). It is the plug-and-play registry, so a new
 * `src/calculators/<id>/` folder appears here with no other change. An entry's `id` is
 * also its view id and its route (`pathForView(id)`).
 */
export interface CatalogueEntry {
  id: string;
  name: string;
  icon: string;
  category: CalculatorCategory;
  blurb: string;
  /** Can be ticked into the compare Workspace. False for a `standalone` tool (manifest flag), which is listed and opened but not compared. */
  comparable: boolean;
}

export function listCatalogue(): CatalogueEntry[] {
  const modules = listCalculators().map(({ manifest }) => ({
    id: manifest.id,
    name: manifest.name,
    icon: manifest.icon,
    category: manifest.category,
    blurb: manifest.blurb,
    comparable: manifest.standalone !== true,
  }));
  return modules;
}

/** Catalogue grouped in the shared category order; empty categories are dropped. */
export function catalogueByCategory(): { category: CalculatorCategory; entries: CatalogueEntry[] }[] {
  const all = listCatalogue();
  return CALCULATOR_CATEGORIES.map((category) => ({ category, entries: all.filter((e) => e.category === category) })).filter(
    (group) => group.entries.length > 0,
  );
}
