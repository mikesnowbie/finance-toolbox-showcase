# Finance Toolbox Showcase

A design overview of finance-toolbox, the personal finance pipeline I built by directing AI coding agents. The code stays private because it handles my household's real financial data. It moves real balances, transactions, holdings, payroll and tax data between systems and turns them into reports. This repo shows how it works, the technology at each step, and how it was built, without any of my own figures.

![Finance data flow diagram](docs/diagram.png)

<!-- showcase:stats:start -->
9 source types · 3 reports · 440 tests in 32 modules · 34 of 64 commits co-authored with Claude · Refreshed 2026-12-26
<!-- showcase:stats:end -->

## The problem

Our household finances live in too many places: a budget app, a planning app, retirement plan and brokerage statements, payroll, tax documents, and government benefit statements. Each answers a different question, and none of them talk to each other. A straight answer, like what we actually spend in a year against what our plan assumes, meant pulling numbers by hand from each system and still wondering which one was current.

So I built a local pipeline that answers it the same way every time.

## How it works

<!-- showcase:stages:start -->
| Step | What it does | Technology |
| --- | --- | --- |
| Sources | Budget app (accounts, balances, categories, transactions), multi-year register exports, planning app (investments, assets, plan assumptions), retirement plan balances by tax treatment, brokerage holdings and fees, payroll (pay, deductions, benefit premiums, taxes), prior-year tax documents, government earnings and benefit statements, and my own account and category maps | REST over HTTPS, CSV, PDF, XML, local JSON |
| Extract | Pulls balances, transactions, holdings, pay, deduction and tax lines from every source. It's the only layer that touches the network, the browser bridge or a document | Python, urllib, pdfplumber, csv, ElementTree |
| Local cache | One validated cache per source, stamped with its fetch time | JSON, one file per source |
| Category map | Normalizes every category from every source; the single authority across all reports | JSON, plus a Mapping Editor on a local `http.server` |
| Transform | Computes net worth, trailing-12-month spending, the budget versus plan reconciliation and payroll checks, reading only the cache | Plain Python, no network |
| Render | Pure functions from data to reports | Python to HTML, CSS and JS, headless Chromium for PDF |
| Load | Syncs budget and retirement balances to the planning app after a reviewed diff | Python calling my ProjectionLab MCP's Node CLI |
| Orchestration | One command for extract, run, render, sync and status | `finance.py`, Python with argparse |
| Secrets | API keys never live in files | 1Password CLI, seeded once into the macOS Keychain |
| Tests | Pin the report contracts | Python unittest; `node --test` for the MCP |
<!-- showcase:stages:end -->

The outputs are a planner-ready financial snapshot (net worth, spending against the plan, plan scenarios, holdings and fees, and open questions for the planner), a reconciliation of actual spending and payroll against the plan's assumptions, and an interactive explorer of years of spending down to each transaction. Supporting views cover the mapping editor, the sync diff and cache status.

## Design choices

- **Local-first.** Source documents, caches and mappings never leave my machine.
- **One category map is the authority.** Every category from every source maps explicitly before a report runs. An unmapped one fails loudly instead of being guessed.
- **Refresh live data before any claim.** Every figure carries its source's real as-of date. The full refresh syncs the planning app before reading it back, so a report never presents stale numbers as current.
- **Tests pin the report contracts.** Spending windows end at the last full month, the reconciliation refuses to render if its math doesn't check, and offline renders never reach the network.
- **Agents work alongside the pipeline, not inside it.** The pipeline is deterministic. The agents help me build it and ask it questions.

## How I built it

I wouldn't have taken this on without coding agents. Without them, it would have stayed an idea.

It wasn't planned up front. It grew through round after round of "That was cool. Now, can you add this?" It started as two reports that pulled live data. Each round after that added one thing:

- splitting extract, transform and render, so layout work no longer needed a live data pull;
- a multi-year spending archive and an interactive explorer;
- payroll evidence to check the plan's assumptions;
- one canonical category map, with both reports rebuilt on it;
- more statement types, a plan picker, and a safe hand-off of the browser bridge;
- adapting to a major export format change in the planning app.

Each round went the same way. I described what I wanted, Claude Code wrote a plan, I reviewed it, the agent built it with tests, and I judged the result by how it behaved. What we learned went into a knowledge base the agents read at the start of every session. That includes rules learned the hard way, like never widening a data pull when a narrow field comes back empty.

## Tools I built along the way

<!-- showcase:tools:start -->
- **YNAB CLI and MCP server** (Go, with a local SQLite mirror and an agent skill). It handles budget queries and reconciliation in Claude sessions. [Contributed upstream](https://github.com/mvanhorn/printing-press-library/pull/1725).
- **ProjectionLab MCP** (TypeScript on Node, the MCP SDK, a Manifest V3 browser extension, and a localhost WebSocket bridge). Claude reads and updates my plan in conversation, and the pipeline drives the same bridge headless to read and to sync.
<!-- showcase:tools:end -->

## How this page stays current

This repo is generated. A private command, `finance.py showcase`, reads only the pipeline's structure: its module layout, commands, dependencies, test counts and git history. It never reads my figures. It runs every output through a privacy gate and rewrites only the marked blocks on this page. Then I redraw the diagram and review the diff before anything is pushed.

## License

The text and diagrams in this repo are licensed under [CC BY 4.0](LICENSE).
