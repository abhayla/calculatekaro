import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { App } from "./App";

// Render the app AT the car route: the Car Buy page is the registry module opened on its own URL.
beforeEach(() => {
  window.history.replaceState({}, "", "/car-cost-calculator");
});

afterEach(cleanup);

describe("App: Car Buy page served from the registry module", () => {
  it("opens the car page at its old URL with the module's form and result", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Car Buy Calculator" })).toBeInTheDocument();
    expect(screen.getByTestId("car-headline")).toHaveTextContent(/^Net cost over 6 years: ₹/);
    expect(screen.getByText("Full cost breakdown")).toBeInTheDocument();
  });

  it("asks for one buyer type and generic car specs, never brand, model or state", () => {
    render(<App />);
    expect(screen.getByLabelText(/Who is buying/)).toBeInTheDocument();
    expect(screen.getByLabelText(/How it is acquired/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Car price/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Brand")).toBeNull();
    expect(screen.queryByLabelText("Registration state")).toBeNull();
    expect(screen.queryByLabelText(/GST/)).toBeNull();
    expect((screen.getByLabelText(/^Fuel/) as HTMLSelectElement).innerHTML).not.toMatch(/ev|electric/i);
  });

  it("re-derives GST to 18% and the result when the car becomes a small car", () => {
    render(<App />);
    expect(screen.getByText(/GST inside the price: 40%/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Engine size/), { target: { value: "upto1200" } });
    fireEvent.change(screen.getByLabelText(/Car length/), { target: { value: "upto4m" } });
    expect(screen.getByText(/GST inside the price: 18%/)).toBeInTheDocument();
  });

  it("recomputes the headline live when the buyer type changes", () => {
    render(<App />);
    const before = screen.getByTestId("car-headline").textContent;
    fireEvent.change(screen.getByLabelText(/Who is buying/), { target: { value: "co" } });
    expect(screen.getByTestId("car-headline").textContent).not.toEqual(before);
    expect(within(screen.getByTestId("car-others")).getByText(/this card/)).toBeInTheDocument();
  });

  it("ranks the employer car as the cheapest of the default comparison", () => {
    const { container } = render(<App />);
    const rows = container.querySelectorAll("#ranks .rankrow");
    expect(within(rows[0] as HTMLElement).getByText("CHEAPEST")).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText(/Salaried · Employer-provided/i)).toBeInTheDocument();
  });

  it("navigates to the home list and back into the calculator", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /CalculateKaro home/i }));
    expect(screen.getByText("Compare any two money decisions")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Car Buy/i }));
    expect(screen.getByRole("heading", { level: 1, name: "Car Buy Calculator" })).toBeInTheDocument();
  });
});
