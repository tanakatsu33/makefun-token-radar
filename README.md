[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/tanakatsu33/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/tanakatsu33/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# SIGNAL / Token launch radar

An offline research terminal for protocols whose sealed DefiLlama snapshot records no token. SIGNAL ranks **198 protocols**, covers all **40 watchlist protocols**, and includes smaller candidates beyond the watchlist floor. Every candidate has a five-step research and farming playbook with estimated costs, timing, verification checks and principal-risk warnings.

## Conditional valuation

**V = round(TVL × category multiple × growth × maturity)**

- **Category multiple:** circulating market cap / TVL from positive recorded-token comparables (excluding CEX), winsorized to 0.05–3×. The category median shrinks toward the global median with weight `n / (n + 5)`; categories without peers use the global median. The no-peer global fallback is 0.25×.
- **Growth:** `1 + 0.35 × clamp(7d TVL change %, -50, 100) / 100`. Missing growth uses 0%.
- **Maturity:** `0.70 + 0.30 × clamp(tracking days, 0, 1095) / 1095`. Missing tracking age uses 365 days. All ages are measured at the frozen snapshot date.
- The displayed 0.5–2× valuation range is a sensitivity scenario, **not a confidence interval**.

Implied value is conditional on the snapshot and model, not a launch prediction, FDV estimate, promised airdrop or reward forecast. Tracking age is not proven time without a token. Missing token metadata does not prove a token does not exist. Circulating market cap is not FDV. Non-watchlist candidates require manual parent/independence checks because the snapshot omits parent relationships.

Plans are category-derived research guides, not confirmed eligibility instructions. Verify official domains, contracts, supported assets, minimums, jurisdictions and exit conditions before funding. Principal can be lost; gas estimates are not live quotes. See `lib/model.ts` for the complete deterministic model.

## Run

Requires Node **22.18+**, no installed dependencies and no network at runtime.

```sh
node main.ts --input input/snapshot.json --output /tmp/token-radar
```

The input defaults to `/input/snapshot.json` when present, otherwise the repository's `input/snapshot.json`. Output defaults to `MAKEFUN_OUTPUT_DIR`, otherwise `/output`. The normal run writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and the vendor-built `dossier.json`.

For development before screenshots exist:

```sh
node main.ts --preview --input input/snapshot.json --output /tmp/token-radar
```

Open `/tmp/token-radar/dashboard/index.html` in a browser. Everything works from disk, including its sibling `../data.js`; no server, external fonts or network assets are required.

## Dashboard views

- **Launch radar:** sortable value-ranked table with TVL, growth, tracking age and peer/growth/age factors. Search by protocol or chain; combine category, chain and watchlist/early filters.
- **Protocol dossier:** select a protocol or its playbook button to inspect the full-precision valuation decomposition, comparable evidence, sensitivity range and five-step playbook. Escape or Close returns to the board.
- **Token / product exclusions:** separate records with recorded token metadata or derivative, bridge, exchange and version exclusions, including the reason each was set aside.
- **Methodology:** explicit formulas, missing-data defaults and limitations. All calculations use only the sealed snapshot.

The three real Chromium captures in `screenshots/` show the board, a protocol dossier and a filtered board. `tools/screenshots.mjs` regenerates them with local Playwright (development tooling only).

## License

MIT; see `LICENSE`.
