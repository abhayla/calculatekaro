# Calculator #1 — Value Proposition & Use-Case Space (the BA work that should have come first)

Research-grounded (India, FY2025-26). This is the product thinking that should have preceded the build.

## Why anyone uses this (value proposition)
For a **business owner / self-employed professional**, the after-tax cost gap between buying a
₹20–50L car **personally vs. through the business**, **cash vs. loan**, routinely runs **₹3–15 lakh
over 5 years**, is **non-obvious even to a CA**, and **flips** with actor type, tax slab, EV-vs-ICE,
business-use %, and resale treatment. The tool gives a personalized, quantified answer + threshold
insights — replacing a CA consult for a common, high-stakes decision. A generic EMI calculator
cannot answer "personal or firm? cash or loan?" — that's the differentiated value.

## The 3 actors (we modeled only 2 — missed the PRIMARY user)
| Actor | Depreciation (Sec 32) | Loan interest | GST ITC | Role in tool |
|---|---|---|---|---|
| Salaried individual | No | No | No (blocked) | **Baseline** (no benefit) — not the target |
| **Self-employed / proprietor / professional** | **Yes** 15% WDV (40% EV) | **Yes** (×business-use%) | No | **PRIMARY USER** — MISSING from v1 |
| Company / LLP / firm | Yes | Yes | No | Modeled |

## Use-case / combination space (actor × financing × asset × use-%)
CORE: self-employed loan/cash · company loan/cash · salaried loan/cash (baseline) — new ICE, 100% biz.
HIGH: EV (40% depr + 5% GST) · business-use % (pro-rated deductions) · employer/operating LEASE (CTC arbitrage).
MEDIUM: used car (higher rate, lower base) · resale/exit (block-of-assets STCG recapture; personal car = no tax) · tax-slab input.
NICHE: commercial/hire 30% depreciation · running-cost deductions · 80EEB (largely expired).

## "Aha" outputs that maximize usefulness (mostly missing in v1)
1. Effective after-tax cost across scenarios (have it — but for the wrong actor set).
2. **Break-even interest rate**: "loan beats cash if your capital earns > post-tax rate (~6.3% at 30% slab)."
3. **Tax-slab threshold**: where company/self-employed pulls decisively ahead of personal.
4. **EV vs ICE** net saving (GST differential + 40% vs 15% depreciation).
5. **Resale net recovery** (personal = full; business = less STCG on block exit).
6. Year-by-year cash flow showing when the business buyer overtakes the personal buyer.

## Prioritized roadmap (proposed v2 — needs user prioritization + G1 for any new UI)
P1: add the **self-employed actor**; **tax-slab input**; **business-use % slider**; break-even & tax-threshold "aha" lines.
P2: **EV vs ICE toggle**; **resale/exit at year N** (with STCG for business); GST on-road computation.
P3: **lease vs buy**; new-vs-used; commercial 30% rate; running-cost deductions.

## Honest gap (this build)
v1 covers person×company × cash×loan = ~15% of the valuable surface, and omits the primary user
(self-employed) and the highest-leverage levers (tax slab, business-use %, EV, resale). Net-effective
cost math is correct for what it models; the SCOPE was too narrow because the value/use-case research
was done after building instead of before.
