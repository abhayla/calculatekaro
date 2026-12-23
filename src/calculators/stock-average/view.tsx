import { ResultByYear } from "../../components/ResultByYear";
import type { CalculatorViewProps } from "../core/views";
import { defaultsFor } from "../core/schema-validation";
import stock, { analyse, headlineFor } from "./index";
import { moneyText, priceText, profitText, sharesText } from "./format";

const ARITHMETIC_ONLY = "Arithmetic only. This page does not tell you to buy or sell.";
const COMPARE_CAPTION =
  "Compare treats all buys as made on the start date and values the shares at your current price, so its return figure is not your real return. The buy-more figures are not used in Compare.";
const TAX_LINE = "The tax in Compare is the long-term equity rate on a gain, because Compare counts the holding as about a year or more. Your real tax depends on your dates. Not tax advice.";
const TABLE_CAPTION = "Before tax. The price is held at your current price. Open a year to see its months.";

/** The answer first: the average price in one sentence, the holding as typed, the what-if, then the value by year. */
export default function StockAverageView({ inputs, result, showTax }: CalculatorViewProps) {
  const typed = { ...defaultsFor(stock.schema), ...inputs };
  const a = analyse(typed);
  const hasPrice = a.currentPrice !== null;
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed)}</p>
      <p className="rv-caption">{ARITHMETIC_ONLY}</p>
      <dl className="rv-tiles">
        <div><dt>Shares</dt><dd>{sharesText(a.shares)}</dd></div>
        <div><dt>Money spent</dt><dd>{moneyText(a.spent)}</dd></div>
        <div><dt>Value now</dt><dd>{hasPrice ? moneyText(a.value) : "Type the current price"}</dd></div>
        {hasPrice ? <div><dt>Profit or loss</dt><dd>{profitText(a.profit, a.spent)}</dd></div> : null}
      </dl>
      {a.extra ? (
        <p className="rv-caption">
          After buying {sharesText(a.extra.shares)} more at {priceText(a.extra.price)}: {sharesText(a.extra.newShares)} shares, {moneyText(a.extra.newSpent)} spent
          {a.extra.worth === null ? "." : `, worth ${moneyText(a.extra.worth)}.`}
        </p>
      ) : null}
      <p className="rv-caption">{COMPARE_CAPTION}</p>
      {showTax ? <p className="rv-caption">{TAX_LINE}</p> : null}
      <ResultByYear result={result} valueLabel="Value" caption={TABLE_CAPTION} />
    </div>
  );
}
