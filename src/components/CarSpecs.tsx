import { type Inputs } from "../lib/car-finance";
import { FUELS, onRoadPrice, roadTaxRefPct, ROAD_TAX_STATES, type Fuel } from "../lib/derive";
import type { CarSelection } from "../lib/car-selection";
import { inrShort } from "../lib/format";

interface CarSpecsProps {
  car: CarSelection;
  inputs: Inputs;
  onCarChange: (next: CarSelection) => void;
  onInputChange: (patch: Partial<Inputs>) => void;
}

function parseNum(raw: string): number {
  if (raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Generic car-spec inputs (no brand/model/state): fuel + engine cc + length
 * auto-derive the GST band; GST % and road-tax % are also directly editable. This
 * keeps the calculator usable for ANY car in ANY state without a catalogue.
 */
export function CarSpecs({ car, inputs, onCarChange, onInputChange }: CarSpecsProps) {
  const onRoad = onRoadPrice({ exShowroom: inputs.price, roadTaxPct: inputs.roadTaxPct });

  return (
    <div>
      <div className="picker-grid">
        <div className="fld-sel">
          <label htmlFor="cs-fuel">Fuel</label>
          <select
            id="cs-fuel"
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
          <label htmlFor="cs-cc">Engine (cc)</label>
          <input
            id="cs-cc"
            className="spec-in"
            type="number"
            aria-label="Engine cc"
            value={car.cc}
            onChange={(e) => onCarChange({ ...car, cc: parseNum(e.target.value) })}
          />
        </div>
        <div className="fld-sel">
          <label htmlFor="cs-len">Length (mm)</label>
          <input
            id="cs-len"
            className="spec-in"
            type="number"
            aria-label="Length mm"
            value={car.lengthMm}
            onChange={(e) => onCarChange({ ...car, lengthMm: parseNum(e.target.value) })}
          />
        </div>
        <div className="fld-sel">
          <label htmlFor="cs-gst">GST % (auto · editable)</label>
          <input
            id="cs-gst"
            className="spec-in"
            type="number"
            step="0.1"
            aria-label="GST percent"
            value={inputs.gstPct}
            onChange={(e) => onInputChange({ gstPct: parseNum(e.target.value) })}
          />
        </div>
        <div className="fld-sel">
          <label htmlFor="cs-road">Road tax %</label>
          <input
            id="cs-road"
            className="spec-in"
            type="number"
            step="0.1"
            aria-label="Road tax percent"
            value={inputs.roadTaxPct}
            onChange={(e) => onInputChange({ roadTaxPct: parseNum(e.target.value) })}
          />
        </div>
        <div className="fld-sel">
          <label htmlFor="cs-state">State (pre-fills road tax)</label>
          <select
            id="cs-state"
            aria-label="State road-tax reference"
            defaultValue=""
            onChange={(e) =>
              e.target.value && onInputChange({ roadTaxPct: roadTaxRefPct(e.target.value) })
            }
          >
            <option value="">— reference —</option>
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
          GST: <b>{inputs.gstPct}%</b>{" "}
          <span className="new">· from {car.fuel} {car.cc}cc / {car.lengthMm}mm, 2025 regime</span>
        </span>
        <span className="dchip">
          Road tax: <b>{inputs.roadTaxPct}%</b>
        </span>
        <span className="dchip">
          On-road price: <b>{inrShort(onRoad)}</b>
        </span>
      </div>
    </div>
  );
}
