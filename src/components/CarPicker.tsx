import { brands, modelsFor, variantsFor } from "../lib/car-models";
import { ROAD_TAX_STATES, type Fuel } from "../lib/derive";
import { onRoadPrice } from "../lib/derive";
import type { CarSelection } from "../lib/car-selection";
import { inrShort } from "../lib/format";

interface CarPickerProps {
  car: CarSelection;
  /** ex-showroom price + derived GST% / road-tax% currently in effect. */
  price: number;
  gstPct: number;
  roadTaxPct: number;
  onCarChange: (next: CarSelection) => void;
}

const MANUAL = "__manual__";
const FUELS: Fuel[] = ["petrol", "diesel", "ev", "cng", "hybrid"];

/**
 * Brand → Model → Variant → State picker (G1 decision D1). Auto-fills the car
 * and derives GST + road tax; "Other / enter manually" swaps in fuel + segment
 * fields for the long tail. The derived chips show what was computed.
 */
export function CarPicker({ car, price, gstPct, roadTaxPct, onCarChange }: CarPickerProps) {
  const onBrand = (brand: string) => {
    if (brand === MANUAL) {
      onCarChange({ ...car, manual: true });
      return;
    }
    const model = modelsFor(brand)[0];
    const v = variantsFor(brand, model)[0];
    onCarChange({
      ...car,
      manual: false,
      brand,
      model,
      variant: v.variant,
      fuel: v.fuel,
      cc: v.cc,
      lengthMm: v.lengthMm,
    });
  };

  const onModel = (model: string) => {
    const v = variantsFor(car.brand, model)[0];
    onCarChange({ ...car, model, variant: v.variant, fuel: v.fuel, cc: v.cc, lengthMm: v.lengthMm });
  };

  const onVariant = (variant: string) => {
    const v = variantsFor(car.brand, car.model).find((x) => x.variant === variant);
    if (!v) return;
    onCarChange({ ...car, variant, fuel: v.fuel, cc: v.cc, lengthMm: v.lengthMm });
  };

  const onRoad = onRoadPrice({ exShowroom: price, roadTaxPct });
  const segLabel = car.fuel === "ev" ? "EV" : `${car.cc}cc · ${car.lengthMm}mm`;

  return (
    <div>
      <div className="picker-grid">
        <div className="fld-sel">
          <label htmlFor="pk-brand">Brand</label>
          <select
            id="pk-brand"
            aria-label="Brand"
            value={car.manual ? MANUAL : car.brand}
            onChange={(e) => onBrand(e.target.value)}
          >
            {brands().map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
            <option value={MANUAL}>— Other / enter manually —</option>
          </select>
        </div>

        {car.manual ? (
          <>
            <div className="fld-sel">
              <label htmlFor="pk-fuel">Fuel</label>
              <select
                id="pk-fuel"
                aria-label="Fuel"
                value={car.fuel}
                onChange={(e) => onCarChange({ ...car, fuel: e.target.value as Fuel })}
              >
                {FUELS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="fld-sel">
              <label htmlFor="pk-cc">Engine (cc)</label>
              <select
                id="pk-cc"
                aria-label="Engine size"
                value={String(car.cc)}
                onChange={(e) => onCarChange({ ...car, cc: Number(e.target.value) })}
              >
                <option value="0">EV (0)</option>
                <option value="1000">≤1200cc</option>
                <option value="1400">&gt;1200cc</option>
                <option value="1499">≤1500cc (diesel)</option>
                <option value="1600">&gt;1500cc (diesel)</option>
              </select>
            </div>
            <div className="fld-sel">
              <label htmlFor="pk-len">Length</label>
              <select
                id="pk-len"
                aria-label="Length band"
                value={String(car.lengthMm)}
                onChange={(e) => onCarChange({ ...car, lengthMm: Number(e.target.value) })}
              >
                <option value="3990">≤4000mm (small)</option>
                <option value="4300">&gt;4000mm (mid/large)</option>
              </select>
            </div>
          </>
        ) : (
          <>
            <div className="fld-sel">
              <label htmlFor="pk-model">Model</label>
              <select
                id="pk-model"
                aria-label="Model"
                value={car.model}
                onChange={(e) => onModel(e.target.value)}
              >
                {modelsFor(car.brand).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="fld-sel">
              <label htmlFor="pk-variant">Variant</label>
              <select
                id="pk-variant"
                aria-label="Variant"
                value={car.variant}
                onChange={(e) => onVariant(e.target.value)}
              >
                {variantsFor(car.brand, car.model).map((v) => (
                  <option key={v.variant} value={v.variant}>
                    {v.variant}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <div className="fld-sel">
          <label htmlFor="pk-state">Registration state</label>
          <select
            id="pk-state"
            aria-label="Registration state"
            value={car.state}
            onChange={(e) => onCarChange({ ...car, state: e.target.value })}
          >
            {ROAD_TAX_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="derived-chips">
        <span className="dchip g">
          GST (derived): <b>{gstPct}%</b> <span className="new">· 2025 regime, cess abolished</span>
        </span>
        <span className="dchip g">
          Road tax (derived): <b>{roadTaxPct}%</b> · {car.state}
        </span>
        <span className="dchip">
          On-road price: <b>{inrShort(onRoad)}</b>
        </span>
        <span className="dchip">
          {car.fuel} · <b>{segLabel}</b>
        </span>
      </div>
    </div>
  );
}
