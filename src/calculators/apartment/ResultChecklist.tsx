const QUESTIONS = [
  "Is the project registered with the state RERA authority? Note the registration number and check the project page yourself.",
  "Is the rent guarantee written into the registered agreement for sale, with the amount, the years and what happens if it stops? A brochure or email is not enough.",
  "Who pays if the builder stops: is there a bank guarantee, an escrow account or only a promise?",
  "What is the possession date in the agreement, and what delay interest does the builder owe you?",
  "Which banks have approved a loan for this project? Ask for the sanction letters of other buyers.",
  "How did this builder's earlier projects do on possession dates and on assured rent?",
  "What is the carpet area and the price per sq ft, and how does it compare with ready flats nearby?",
  "Are flats in the same project being resold, and at what price?",
];

export function ResultChecklist() {
  return (
    <details className="apt-block apt-check">
      <summary><b>Check before you pay: questions for the builder</b> (a calculator cannot answer these)</summary>
      <ul>{QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ul>
      <p className="apt-note">General checklist, not legal advice. Ask a lawyer to read the agreement.</p>
    </details>
  );
}
