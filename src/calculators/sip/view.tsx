import { ResultByYear } from "../../components/ResultByYear";
import type { CalculatorViewProps } from "../core/views";

/** The answer sits in the card above; this view adds the year-by-year table that opens into months. */
export default function ResultView({ result }: CalculatorViewProps) {
  return (
    <div className="rv-view">
      <ResultByYear result={result} valueLabel="Value" />
    </div>
  );
}
