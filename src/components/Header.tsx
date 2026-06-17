import { LogoIcon } from "./icons";

export function Header({ tenureMonths }: { tenureMonths: number }) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="logo" aria-hidden="true">
          <LogoIcon />
        </div>
        <div>
          <h1>Calculator</h1>
          <p>Car — Loan vs Full payment · Person vs Company · Combo B · Light Dashboard</p>
        </div>
      </div>
      <div className="head-pills">
        <span className="ctx-pill">India · INR</span>
        <span className="ctx-pill">Tenure {tenureMonths} mo</span>
        <span className="live">
          <span className="dot"></span> Live
        </span>
      </div>
    </header>
  );
}
