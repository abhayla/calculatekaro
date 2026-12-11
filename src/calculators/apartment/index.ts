import { defineCalculator } from "../core/schema-validation";
import { computeApartment } from "./compute";
import { apartmentSchema } from "./params";

export default defineCalculator({
  manifest: {
    id: "apartment",
    name: "Pre-leased apartment",
    category: "Property",
    version: "1.0.0",
    icon: "🏢",
    blurb: "Under-construction flat with optional builder rent guarantee: loan, instalments or cash, sale or buy-back.",
  },
  schema: apartmentSchema,
  compute: computeApartment,
});
