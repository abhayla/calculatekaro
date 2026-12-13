import { defineCalculator } from "../core/schema-validation";
import { computeApartment } from "./compute";
import { apartmentSchema } from "./params";

export default defineCalculator({
  manifest: {
    id: "apartment",
    name: "Pre-leased Apartment",
    category: "Property",
    version: "1.0.0",
    icon: "🏢",
    chartInResults: true,
    blurb: "Is a builder rent-guarantee flat worth it?",
  },
  schema: apartmentSchema,
  compute: computeApartment,
});
