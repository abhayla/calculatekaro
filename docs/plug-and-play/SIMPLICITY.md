# Simplicity rules for every calculator

Owner decision 2026-12-13 (apartment simplification thread). The owner's principle: **use the user's numbers as typed; never second-guess them.** Existing and future calculators follow these rules. Enforced where a test can: `src/calculators/core/simplicity.test.ts`.

1. Ask only what the user can read off a document or already knows (total price, loan amount, rate, tenure). Never ask for a forecast when a stated constant will do.
2. One money-in number: the all-in price, not its parts (no GST / stamp duty / registration buckets; it all leaves the user's pocket).
3. One field per fact. If two fields calculate the same thing, merge them. Do not split one idea into several (guarantee years is one number; one rent; one exit price).
4. No benchmarks, "typical" ranges, warnings about market norms, or hidden haircuts that second-guess the user's numbers.
5. Risks are stress rows, not inputs. A stress-only value is a `hidden: true` field: validated and defaulted, never rendered.
6. Show a field only when it applies (`showWhen`, data not code).
7. Any typed future value shows its implied yearly rate as a plain echo, with no warning threshold.
8. No figure appears twice on a page: inputs above, results below. A calculator with a result view has no figure list under its inputs; warnings appear in its results.
9. Fixed calculator names, auto-numbered (`Fixed Deposit`, `Fixed Deposit #2`). No name box.
10. At most **12 visible fields at defaults** (`MAX_VISIBLE_FIELDS`), rupees before percentages, plain wording for timing fields ("Rent starts: from booking / after possession").
11. No brokerage, sale tax or exit-cost inputs. Tax lives only in the Workspace's optional tax layer.
12. The result view may place the overlay chart of every calculator the user added (`manifest.chartInResults`, `CalculatorViewProps.chart`); otherwise the Comparison card shows it.

Contract additions: `InputField.hidden`, `InputField.showWhen`, `CalculatorManifest.chartInResults` (see `src/calculators/core/types.ts`).
Pending audit: car (20 visible fields). Others are within the limit but still to be reviewed against rules 2 to 4; one PR each, field list shown to the owner first.
