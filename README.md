# Expense & Budget Visualizer

A mobile-friendly web app to track daily spending, visualize category breakdowns, and manage a monthly budget limit.

Built as a submission for **CodingCamp-30Mar26** by **Muh Adib Aulia Hanif**.

---

## Features

- **Add transactions** — item name, amount, and category
- **Custom categories** — add your own on top of the defaults (Food, Transport, Fun)
- **Pie chart** — live spending breakdown by category
- **Monthly limit** — set a budget cap with a progress bar and over-limit warnings
- **Monthly summary** — navigate month by month, view stats and category breakdowns
- **Persistent storage** — all data saved in browser localStorage, survives page refresh

## Tech Stack

| Layer      | Technology              |
|------------|-------------------------|
| Structure  | HTML5                   |
| Styling    | Tailwind CSS (CDN)      |
| Logic      | Vanilla JavaScript (ES6)|
| Charts     | Chart.js (CDN)          |
| Storage    | Browser localStorage    |

No frameworks, no build tools, no backend.

## Project Structure

```
├── index.html        # App shell and markup
├── css/
│   └── style.css     # Custom overrides (animations, field styles)
├── js/
│   └── app.js        # All app logic
├── CONSTRAIT.md      # Project constraints
└── README.md
```

## Getting Started

Just open `index.html` in any modern browser — no install or setup needed.

```bash
open index.html
```

Works in Chrome, Firefox, Edge, and Safari.

## Author

**Muh Adib Aulia Hanif**
CodingCamp-30Mar26
