import { ResultByYear } from "../../components/ResultByYear";
import type { CalculatorViewProps } from "../core/views";

/** The answer sits in the card above; this view adds the year-by-year table that opens into months. */
export default function ResultView({ result }: CalculatorViewProps) {
  return (
    <div className="rv-view">
      <ResultByYear
        result={result}
        valueLabel="Net worth"
        caption="Before tax. Paid out is the EMI, upkeep and the savings you invest; received is rent or the sale at the end. Net worth is what you would have if you sold everything that month. Open a year to see its months."
      />
    </div>
  );
}
