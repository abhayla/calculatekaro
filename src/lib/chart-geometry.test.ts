import { describe, it, expect } from "vitest";
import { depreciationSchedule } from "./car-finance";
import { deriveDepreciationChart } from "./chart-geometry";

describe("deriveDepreciationChart", () => {
  const rows = depreciationSchedule(1_750_000, 15, 6, false, 25.17);
  const chart = deriveDepreciationChart(rows);

  it("emits one point per schedule year", () => {
    expect(chart.points).toHaveLength(6);
    expect(chart.points[0].row.year).toBe(1);
    expect(chart.points[5].row.year).toBe(6);
  });

  it("car-value line descends (lower SVG y = higher value) as book value falls", () => {
    // closing value drops each year, so its plotted y grows (moves down the canvas).
    for (let i = 1; i < chart.points.length; i++) {
      expect(chart.points[i].valueY).toBeGreaterThan(chart.points[i - 1].valueY);
    }
  });

  it("cumulative company-benefit line rises (y shrinks) as the benefit accrues", () => {
    for (let i = 1; i < chart.points.length; i++) {
      expect(chart.points[i].cumulativeY).toBeLessThan(chart.points[i - 1].cumulativeY);
    }
  });

  it("keeps every point inside the plot area and builds a closed area path", () => {
    for (const p of chart.points) {
      expect(p.valueY).toBeGreaterThanOrEqual(chart.plotTop);
      expect(p.valueY).toBeLessThanOrEqual(chart.plotBottom);
      expect(p.x).toBeGreaterThanOrEqual(chart.plotLeft);
      expect(p.x).toBeLessThanOrEqual(chart.plotRight);
    }
    expect(chart.valueAreaPath.endsWith("Z")).toBe(true);
    expect(chart.valueLinePath.startsWith("M")).toBe(true);
  });
});
