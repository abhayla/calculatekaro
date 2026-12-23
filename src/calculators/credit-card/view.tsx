import { ResultByYear } from "../../components/ResultByYear";
import type { CalculatorViewProps } from "../core/views";

/** The answer sits in the card above; this view adds the year-by-year table that opens into months. */
export default function ResultView({ result }: CalculatorViewProps) {
  return (
    <div className="rv-view">
      <ResultByYear
        result={result}
        outLabel="Paid"
        inLabel={null}
        valueLabel="Still owed"
        valueSign={-1}
        skipExit
        caption="What you pay the card each year and what you still owe at the end of it. Open a year to see its months."
      />
    </div>
  );
}
