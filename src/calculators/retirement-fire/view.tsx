import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import retirement, { answerFor } from "./index";
import { planFrom } from "./plan";
import { monthRowsFor, TABLE_COLUMNS } from "./table-rows";

/** The answer first: one sentence, three tiles, then the whole plan by year, each year opening into its months. */
export default function RetirementFireView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(retirement.schema), ...inputs };
  const answer = answerFor(typed, globals);
  const rows = monthRowsFor(planFrom(typed, globals), result.startDate);
  return (
    <div className="rv-view">
      <p className="rv-headline">{answer.headline}</p>
      {answer.captions.map((caption) => <p key={caption} className="rv-caption">{caption}</p>)}
      <dl className="rv-tiles">
        {answer.tiles.map((tile) => (
          <div key={tile.label}>
            <dt>{tile.label}</dt>
            <dd>{tile.value}{tile.sub ? <small className="rv-caption"> {tile.sub}</small> : null}</dd>
          </div>
        ))}
      </dl>
      {rows.length > 0 ? <YearMonthTable ariaLabel="Savings, money taken out and money left by year" columns={TABLE_COLUMNS} months={rows} /> : null}
    </div>
  );
}
