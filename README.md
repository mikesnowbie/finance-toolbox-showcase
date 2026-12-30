# Finance Toolbox Showcase

**The design and architecture of a private household finance pipeline, built by directing AI coding agents.**

Finance-toolbox moves real balances, transactions, holdings, payroll and tax data between systems and turns them into reports. I can't make the code public because it handles my household's real financial data. This repo is the overview: what the pipeline does, how the pieces fit together, the technology at each step, and how I built it.

**Start with the diagram.** It shows the whole design on one page, from the data sources to the reports, with the AI agents and the tools I built with them alongside.

![Finance data flow diagram](docs/diagram.png)

<!-- showcase:stats:start -->
9 source types · 3 reports · 11 synced accounts · 357 mapped categories · 485 tests in 33 modules · 48 of 78 commits co-authored with Claude · Refreshed 2026-12-29
<!-- showcase:stats:end -->

Where to go from here:

- **[How it works](#how-it-works)**: each step of the pipeline and what it's built with.
- **[Design choices](#design-choices)**: the rules that keep the numbers trustworthy.
- **[How I built it](#how-i-built-it)**: how I directed AI agents to build it, one round at a time.
- **[Tools I built with AI agents](#tools-i-built-with-ai-agents)**: two tools from this work that you can use yourself.
- **[Sample outputs](#sample-outputs)**: a live demo with invented data, if you want to see the kind of reports the pipeline produces.

## The problem

Our household finances live in too many places: a budget app, a planning app, retirement plan and brokerage statements, payroll, tax documents, and government benefit statements. Each answers a different question, and none of them talk to each other. A straight answer, like what we actually spend in a year against what our plan assumes, meant pulling numbers by hand from each system and stitching them together.

So I built a local pipeline that answers it the same way every time.

## How it works

<!-- showcase:stages:start -->
| Step | What it does | Technology |
| --- | --- | --- |
| Sources | **Budget app (YNAB)**: Accounts, live balances, categories and transactions<br>**Budget register exports**: Years of transactions across several budgets<br>**Planning app (ProjectionLab)**: Investment and asset balances, plan scenarios, planned expenses, milestones and tax strategy<br>**Retirement plan statements**: Balances by tax treatment, holdings and fund mix<br>**Brokerage and education savings statements**: Holdings, values and fees<br>**Payroll**: Gross and net pay, taxes, deductions and benefit premiums<br>**Tax documents**: Prior-year return and total compensation<br>**Government benefit statements**: Earnings-based retirement benefit estimates by claiming age<br>**My own maps and records**: Account and category maps, fund classifications, insurance, estate and planning context | REST over HTTPS, CSV, JSON over a browser bridge, PDF, XML, local JSON |
| Extract | Pulls balances, transactions, holdings, pay, deductions, taxes and benefit estimates from every source. Holds every document parser | Python, Node, urllib, pdfplumber, Poppler, Apple Vision OCR, csv, ElementTree |
| Local cache | Keeps one cache per extract, stamped with its fetch time | JSON files |
| Category map | Normalizes category names from the budget, plan and payroll. The single naming authority across the reports | JSON, Mapping Editor in the browser, http.server |
| Transform | Computes net worth, trailing-12-month spending, the budget versus plan reconciliation, multi-year context, taxes and payroll checks. Works from the cache; the reconciliation can fetch live budget data if its cache doesn't match | Plain Python |
| Render | Pure functions from data to reports | Python to HTML, CSS and JavaScript, headless Chromium for PDF |
| Load | Compares live budget and retirement plan balances with the planning app, shows the diff, then writes the changes. A standalone sync asks first; the full refresh runs unattended | Python, my ProjectionLab Companion's Node CLI |
| Orchestration | One command line for extract, report, sync, mapping, planner questions and status | Python with argparse |
| Secrets | API keys never live in files. They are read once from the password manager, then from the system keychain | Python, 1Password CLI, macOS Keychain |
| Tests | Pin the report contracts, the parsers, the sync and the privacy gate | Python unittest, node --test for the MCP |
| Showcase | Rebuilds this page from the pipeline's structure behind a privacy gate | Python, git, gitleaks |
<!-- showcase:stages:end -->

The outputs are a planner-ready financial snapshot (net worth, spending against the plan, plan scenarios, holdings and fees, and open questions for the planner), a reconciliation of actual spending and payroll against the plan's assumptions, and an interactive explorer of years of spending down to each transaction. Supporting views cover the mapping editor, the sync diff and cache status.

## Design choices

- **Local-first.** Source documents, caches and mappings never leave my machine.
- **One category map is the authority.** Every category from every source maps explicitly. The snapshot and reconciliation refuse to run with an unmapped category. The spending history explorer flags unmapped ones rather than guessing.
- **Refresh live data before any claim.** Every figure carries its source's real as-of date. The full refresh syncs the planning app before reading it back, so a report never presents stale numbers as current.
- **Tests pin the report contracts.** Spending windows end at the last full month, and the reconciliation refuses to render if its math doesn't check. A cache is trusted only when it covers exactly the right window; otherwise the reconciliation refetches rather than reconcile the wrong period.
- **Agents work alongside the pipeline, not inside it.** The pipeline is deterministic. The agents help me build it and ask it questions.

## How I built it

I couldn't have built any of this without AI coding agents. My data skills in Excel and Power BI would have taken me part of the way, but not to a full pipeline. It worked because I could hand my ideas to AI to build, and then we improved them together.

It wasn't planned up front. It grew through round after round of "That was cool. Now, can you add this?" It started as two reports that pulled live data. Each round after that added one thing:

- splitting extract, transform and render, so layout work no longer needed a live data pull;
- a multi-year spending archive and an interactive explorer;
- payroll evidence to check the plan's assumptions;
- one canonical category map, with both reports rebuilt on it;
- more statement types, a plan picker, and a safe hand-off of the browser bridge;
- adapting to a major export format change in the planning app.

Each round went the same way. I described what I wanted, Claude Code wrote a plan, I reviewed it, the agent built it with tests, and I judged the result by how it behaved. What we learned went into a knowledge base the agents read at the start of every session. That includes rules learned the hard way, like never widening a data pull when a narrow field comes back empty.

## Tools I built with AI agents

I took a different path for each one. The YNAB tool started from an existing industry tool, Printing Press. The ProjectionLab one I built from scratch with Claude.

<!-- showcase:tools:start -->
- **[YNAB CLI and MCP server](https://printingpress.dev/library/other/ynab)** (agent skill, Go, mcp-go, Cobra). Built with [Printing Press](https://printingpress.dev), an open-source project that generates CLIs and MCP servers for AI agents. I used it to build the [first version](https://github.com/mvanhorn/printing-press-library/pull/1725), then [rebuilt it](https://github.com/mvanhorn/printing-press-library/pull/2719) on a newer release with new spending and transaction reports. Both were merged into the project's public library. Handles budget queries and reconciliation in Claude sessions, alongside the pipeline.
- **[ProjectionLab Companion](https://mikesnowbie.github.io/projectionlab-companion/)** (Node, Manifest V3 browser extension, TypeScript, MCP SDK, WebSocket bridge, Zod). Built from scratch with Claude. A local MCP server and browser extension that let AI apps read a ProjectionLab plan and, when allowed, update it. My pipeline drives the same bridge without an agent, both to read the plan and to sync balances. Anyone can use it: the program is on [npm](https://www.npmjs.com/package/projectionlab-companion), the extension is in [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/companion-for-projectionl/jpnngemacbibcickehgllhghhfgnlbdg), and the source and setup steps are on [GitHub](https://github.com/mikesnowbie/projectionlab-companion).
<!-- showcase:tools:end -->

## Sample outputs

The [live demo](https://mikesnowbie.github.io/finance-toolbox-showcase/demo/) shows what the outputs look like, using a made-up family. It isn't the product. It's separate code, modeled on the private reports and mapper, and it never connects to the pipeline, a budget app or a planning app. The extracts, the balance sync and the pipeline's own tests aren't in it.

- **Category mapper.** Map the last few categories from the family's budget, plan and payroll, then publish. The reports change with your map.
- **Reconciliation.** See what they spend against what their plan assumes, and what to change.
- **Spending explorer.** Go from yearly trends down to single transactions.
- **Financial snapshot.** Read the summary they would take to a financial planner.

Your changes stay in your browser and reset each day. The demo's code is in [docs/demo](docs/demo).

## How this page stays current

The figures, tables and diagram content on this page are generated. A private command, `finance.py showcase`, reads only the pipeline's structure: its module layout, commands, dependencies, test counts and git history. It never reads my figures. It runs every output through a privacy gate and rewrites only the marked blocks on this page. Then I redraw the diagram and review the diff before anything is pushed. The demo goes through the privacy gate too, and the same command tells me when a real report has changed since the demo was last matched to it.

## Questions

Ask in [Discussions](https://github.com/mikesnowbie/finance-toolbox-showcase/discussions), so the answer is there for everyone. You can also message me on LinkedIn. The link is on my [GitHub profile](https://github.com/mikesnowbie).

## License

The text and diagrams in this repo are licensed under [CC BY 4.0](LICENSE). The demo code in `docs/demo` and `tests` is under the [MIT License](docs/demo/LICENSE).
