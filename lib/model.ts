// Extended from the kit's SnapshotProtocol / Snapshot -> buildBoard -> buildRadar structure.
// Conditional launch value, NOT launch probability, FDV, reward value or investment advice.
// V = round(TVL * M * G * A).
// M = median positive recorded-token market-cap/TVL ratios in category, clamped [0.05,3],
// shrunk toward global median by n/(n+5). MCAP is a circulating-cap proxy, not FDV.
// G = 1 + 0.35 * clamp(change_7d,-50,100)/100 (missing -> 0%).
// A = 0.70 + 0.30 * min(tracking_age_days,1095)/1095 (missing ->365 days).
// Tracking age is not proof of time without a token. All time comes from as_of, never Date.now().
export interface SnapshotProtocol {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; gecko_id: string | null; symbol: string | null;
}
export interface Snapshot { as_of: string; source: string; floor_usd: number; protocols: SnapshotProtocol[]; watchlist: string[] }
export interface FarmStep { text: string; cost: string; time: string }
export const MODEL = { version: 'signal-2', growth_weight: 0.35, growth_floor: -50, growth_cap: 100, prior: 5, multiple_floor: 0.05, multiple_cap: 3 };
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const median = (xs: number[]) => { const a = xs.slice().sort((a,b)=>a-b); return a.length ? (a[Math.floor((a.length-1)/2)] + a[Math.floor(a.length/2)])/2 : 0.25; };
const r4 = (n: number) => Math.round(n * 10000)/10000;
export function ageDays(asOf: string, listed: string | null): number | null {
  if (!listed) return null;
  const age = (Date.parse(asOf) - Date.parse(listed))/86400000;
  return Number.isFinite(age) ? Math.max(0, Math.floor(age)) : null;
}
export function isPreToken(p: SnapshotProtocol): boolean { return p.gecko_id === null && p.symbol === null && p.mcap_usd === null; }
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) return 'Token metadata recorded';
  if (['Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX'].includes(p.category ?? '')) return 'Derivative / bridge / exchange category';
  if (/\b(wrapped|staked|staking|bridged)\b/i.test(p.name)) return 'Derivative product name';
  if (/\s(v\d+(\.\d+)?|\d+\.\d+)$/i.test(p.name)) return 'Versioned product, parent unclear';
  if (/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i.test(p.name)) return 'Exchange-linked product';
  return null;
}
export function comparables(snapshot: Snapshot) {
  const peers = snapshot.protocols.filter(p => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX');
  const ratio = (p: SnapshotProtocol) => clamp(p.mcap_usd! / p.tvl_usd, 0.05, 3);
  const global = median(peers.map(ratio));
  const categories = [...new Set(snapshot.protocols.map(p=>p.category ?? 'Other'))];
  return Object.fromEntries(categories.map(category => {
    const set = peers.filter(p=>(p.category ?? 'Other')===category);
    const n = set.length, weight = n/(n+MODEL.prior), raw = n ? median(set.map(ratio)) : global;
    return [category, { n, raw: r4(raw), global: r4(global), multiple: (raw*weight + global*(1-weight)), peers: set.map(p=>({ name:p.name, ratio:r4(ratio(p)) })) }];
  }));
}
export function impliedValue(p: SnapshotProtocol, asOf: string, multiple: number) {
  const age = ageDays(asOf, p.listed_at);
  const growthPct = clamp(p.change_7d ?? 0, -50, 100);
  const growthMult = 1 + growthPct/100*0.35;
  const maturityMult = 0.7 + 0.3*clamp(age ?? 365,0,1095)/1095;
  return { implied: Math.max(1,Math.round(p.tvl_usd*multiple*growthMult*maturityMult)), age, growthPct, growthMult, maturityMult };
}
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = p.chains[0] ?? 'the documented network';
  const c = (p.category ?? '').toLowerCase();
  const expensive = /ethereum|bitcoin/i.test(chain), gas = expensive ? '$5–30' : '$0.10–3';
  const hold = age !== null && age < 180 ? 45 : 30;
  let action = `Check ${p.name}'s documented supported assets and entry route on ${chain}; if a public deposit exists, test the smallest supported amount, capped at $50. Do not invent an unsupported USDC deposit.`;
  let risk = 'Unknown access and withdrawal terms: skip if documentation does not resolve them.';
  if (/curator|allocator|yield|vault/.test(c)) { action = `Find a ${p.name}-managed vault on ${chain}; verify the curator and contract in official docs. If public, deposit $50 of its supported underlying, then record shares and the redeem preview.`; risk='Vault strategy loss, manager changes and withdrawal queues; do not lever the position.'; }
  else if (/lend|cdp|collateral/.test(c)) { action=`Open ${p.name} on ${chain}, verify a supported supply or collateral market, approve only $50 of its underlying and supply it. Record receipt shares; skip borrowing and recursive loops.`; risk='Bad debt, oracle failure and depeg risk; even an unborrowed supply can lose capital.'; }
  else if (/dex/.test(c)) { action=`On ${p.name} on ${chain}, check token contracts and pool depth. If supported, swap $10 with at most 0.5% slippage; optionally add $40 to a liquid pair only after reading pool mechanics.`; risk='Slippage, impermanent loss and malicious assets; avoid wash trades or volume loops.'; }
  else if (/rwa|cedefi/.test(c)) { action=`Check ${p.name}'s issuer, country restrictions, KYC and minimum subscription on ${chain}. If eligible and the minimum is at most $100, test a $50 subscription; otherwise skip, do not bypass restrictions.`; risk='Issuer default, custody, KYC and redemption gates; token rewards are not a reason to bypass eligibility.'; }
  else if (/basis/.test(c)) { action=`Read ${p.name}'s basis strategy and redemption terms on ${chain}; if public entry is available, test $50 of the specified collateral with no extra leverage and save the receipt.`; risk='Funding-rate reversal, exchange custody and hedging failure can impair principal.'; }
  else if (/perpetual|derivative|prediction/.test(c)) { action=`Check ${p.name}'s supported collateral and jurisdiction on ${chain}. If eligible, test a $10 deposit and withdrawal first. Do not open leveraged or directional trades solely for hypothetical rewards.`; risk='Liquidation, market losses and trading fees; a deposit may not qualify for any reward.'; }
  else if (/chain|payments/.test(c)) { action=`Read ${p.name}'s official wallet and payment guide for ${chain}. If a public route exists, send a $5 test to another wallet you control, verify receipt, then test the return route; no repetitive volume farming.`; risk='Network fees, bridge exposure and payment routing failures; transfers do not imply reward eligibility.'; }
  else if (/insurance/.test(c)) { action=`Inspect ${p.name}'s coverage exclusions and claims process on ${chain}; obtain a $50 coverage quote only for exposure you already have. Buy only if the premium is justified without any reward.`; risk='Excluded events and claim rejection; a policy is an expense, not recoverable farming capital.'; }
  else if (/restak|staking pool/.test(c)) { action=`Verify ${p.name}'s native staking asset and operator on ${chain}. If available, test $50 at most and save the receipt; read slashing and unbonding conditions before confirming.`; risk='Slashing, receipt depeg and unbonding delays; do not restake recursively.'; }
  return [
    {text:`Verify ${p.name}'s official domain and contract from independent sources. The sealed snapshot supplies no URL, reward program or supported-asset list. Stop if current token or access checks contradict this record.`,cost:'$0',time:'10–15 minutes before funding'},
    {text:`Use an isolated wallet on ${chain}; reserve native gas, approve only the test amount, and simulate the transaction if the wallet supports it. Never enter a seed phrase into an app.`,cost:`${gas} estimated gas per transaction, variable`,time:'5–10 minutes'},
    {text:action,cost:`$5–100 principal or quoted premium, plus ${gas} gas; verify minimums`,time:'15–25 minutes; skip if inaccessible'},
    {text:`Monitor the receipt, fees and withdrawal preview weekly for ${hold} days; keep dated transaction hashes. ${risk} No repeat transaction is required merely to appear active.`,cost:'capital at risk and opportunity cost; $0 for read-only checks',time:`${hold} days, 5 minutes weekly; not an eligibility window`},
    {text:`Test a partial withdrawal using ${p.name}'s documented redeem route, then revoke unused approvals. Check only officially announced rewards; never assume a points page or a future airdrop exists.`,cost:`${gas} estimated exit gas; protocol penalties or queues may apply`,time:'10–20 minutes plus documented withdrawal delay'}
  ];
}
export function stepText(s: FarmStep) { return `${s.text} Cost: ${s.cost}. Time: ${s.time}.`; }
export function buildBoard(snapshot: Snapshot) {
  const watch = new Set(snapshot.watchlist), comps = comparables(snapshot);
  return snapshot.protocols.filter(p=>watch.has(p.slug) || exclusionReason(p)===null).map(p=>{
    const comp = comps[p.category ?? 'Other'], v = impliedValue(p,snapshot.as_of,comp.multiple);
    return { ...p, rank:0, token_status:'no token recorded', watchlist:watch.has(p.slug), age_days:v.age,
      implied_value_usd:v.implied, low_usd:Math.round(v.implied*0.5), high_usd:Math.round(v.implied*2),
      model:{ multiple:comp.multiple, peer_count:comp.n, growth_pct:v.growthPct, growth_multiplier:v.growthMult, maturity_multiplier:v.maturityMult },
      farm_steps:farmSteps(p,v.age).map(stepText) };
  }).sort((a,b)=>b.implied_value_usd-a.implied_value_usd || (a.slug<b.slug?-1:1)).map((r,i)=>({...r,rank:i+1}));
}
export type BoardRow = ReturnType<typeof buildBoard>[number];
export function buildRadar(snapshot: Snapshot) {
  const board = buildBoard(snapshot), ids=new Set(board.map(p=>p.slug));
  return { board, radar:{ as_of:snapshot.as_of, source:snapshot.source, model:MODEL, watchlist_size:snapshot.watchlist.length,
    universe:snapshot.protocols.length, early_size:board.filter(p=>p.tvl_usd<snapshot.floor_usd).length,
    comparables:comparables(snapshot), rows:board,
    excluded:snapshot.protocols.filter(p=>!ids.has(p.slug)).map(p=>({name:p.name,slug:p.slug,category:p.category,chains:p.chains,tvl_usd:p.tvl_usd,mcap_usd:p.mcap_usd,reason:exclusionReason(p) ?? 'Unresolved parent'})) } };
}
export function parseSnapshot(text: string): Snapshot {
  const s=JSON.parse(text) as Snapshot;
  if (!s.as_of || !Array.isArray(s.protocols) || !Array.isArray(s.watchlist)) throw Error('Invalid snapshot shape');
  const ids=new Set<string>();
  for (const p of s.protocols) { if (ids.has(p.slug)||!Number.isSafeInteger(p.tvl_usd)||p.tvl_usd<=0) throw Error('Duplicate slug or invalid TVL'); ids.add(p.slug); }
  if (s.watchlist.some(slug=>!ids.has(slug))) throw Error('Missing watchlist record');
  return s;
}
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length<100 || board.length>4000) return 'Expected 100–4000 rows';
  const ids=new Set(board.map(p=>p.slug));
  if (ids.size!==board.length || snapshot.watchlist.some(s=>!ids.has(s))) return 'Coverage or unique slug failure';
  for (let i=0;i<board.length;i++) { const r=board[i];
    if(r.rank!==i+1 || !Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd<1 || r.implied_value_usd>1e14 || (i>0 && r.implied_value_usd>board[i-1].implied_value_usd)) return 'Rank/value failure';
    if(r.farm_steps.length<3 || r.farm_steps.length>12 || r.farm_steps.some(s=>s.trim().length<20 || s.trim().length>600)) return `Invalid plan: ${r.slug}`;
  }
  return board[0].implied_value_usd===board.at(-1)!.implied_value_usd ? 'Flat values' : null;
}
export function dataScript(radar: ReturnType<typeof buildRadar>['radar']) { return `window.RADAR=${JSON.stringify(radar).replace(/</g,'\\u003c')};\n`; }
