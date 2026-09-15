# SolChat: installable app, token pages, token drip, governance

Seven pieces of work, grouped so each one is usable on its own.

## 1. Installable app (phones and desktop)

- Add an app manifest with the SolChat name, short name, brand colours and standalone display.
- Generate a square app icon set (192, 512, maskable) plus an Apple touch icon.
- Add the manifest and icon tags to the shared page head.
- No offline mode, so nothing is cached and the app always shows live data. Installing is done from the browser's own "Install app" / "Add to Home Screen" option.

## 2. Token page (`/token`)

A public page explaining $SOLCHAT:

- How it came to exist (fixed supply launched on pump.fun), that no new tokens can ever be created, and how tokens leave circulation (burns and locked liquidity).
- What it does inside SolChat: sending in chat, in-room swaps, faucet drip, and the upcoming holder perks and voting.
- Live figures pulled from Solana and market data: total supply, circulating supply, amount burned, holder count, price and market value.
- A supply chart. History starts building from today: a daily snapshot is recorded so the chart fills in over time; until then the page shows today's figures and says the history is still being collected.
- The official mint address with a copy button and the existing warning that it's the only real one.
- Linked from the homepage, the footer and the sidebar.

## 3. $SOLCHAT drip in the faucet

- A second claim button on the homepage faucet: "Claim $SOLCHAT", beside the SOL claim.
- Payout comes from the project's faucet wallet, with its own limits: one claim per wallet ever, one per visitor per day, and a separate daily total cap.
- Every claim is recorded, so the faucet log page gains $SOLCHAT totals: tokens sent all-time, in the last 24 hours, claim counts and what's left today.
- Because the supply is fixed, the drip can only give away tokens the faucet wallet actually holds. Until you buy $SOLCHAT and send it to the faucet wallet, the button honestly shows the token faucet as empty and doesn't take claims. I'll show you the faucet wallet address so you can fund it, and we can run a live test claim afterwards.

## 4. Token Wallet page (`/token-wallet`)

For signed-in members:

- Your SOL and $SOLCHAT balances with current value.
- Recent $SOLCHAT activity for your linked wallet: sends, receives, swaps and faucet claims, each with time, counterparty and a link to the explorer.
- A chart of your $SOLCHAT balance over the recent activity.
- Send and swap controls, the same ones already in the chat rooms.
- Linked from the homepage and the sidebar.

## 5. Messages on-chain by default

- The on-chain switch in every room and direct message starts switched **on**, so messages are written to Solana unless you turn it off for a message.
- Your wallet asks to approve each message and each costs a small network fee — that's how Solana works and can't be avoided while the message is signed by you.
- Clear labelling next to the box: the fee, and that anyone can then find the message in the Address explorer.
- Messages already on-chain keep their transaction link; nothing existing changes.

## 6. Community governance (proposals and voting)

- A governance page where members with a linked wallet can post a proposal (title, description, closing date).
- Members vote yes/no once per proposal; voting weight is their $SOLCHAT balance at the time of voting, recorded with the vote.
- Live results per proposal, open/closed state, and the outcome once closed.
- Only the author can withdraw their own proposal; nobody can change a vote once cast.

## 7. Roadmap update

- Mark the token-utility and in-chat-swap phases delivered where they now are, with the real delivery dates.
- Add a new delivered phase for what this work ships: installable app, token page with live supply, $SOLCHAT drip, token wallet, on-chain-by-default messages and governance.
- Governance moves from "planned" to delivered once the voting page is live; treasury funding, bots and mobile push stay listed as upcoming.

## Technical notes

- PWA: manifest-only (`public/manifest.webmanifest` + icons), no service worker, no offline caching, per the PWA skill's manifest-only path.
- New tables: `token_supply_snapshots` (daily supply/burn/holders/price, public read), `faucet_token_claims` (address, caller key, amount, signature — server-only like `faucet_claims`), `governance_proposals` and `governance_votes` (RLS: authenticated read, author-owned writes, one vote per member per proposal, weight stored at vote time). GRANTs in the same migration.
- Token drip payout: SPL transfer signed server-side by the faucet wallet in `faucet.server.ts` style (hand-built instruction, no web3 SDK on the server), with an associated-token-account create-if-missing step, plus a database reservation row before payout as the SOL faucet already does.
- Supply and holder figures via the existing QuickNode RPC (`getTokenSupply`, largest accounts) and Jupiter price API, in server functions; snapshots written by a public cron route under `src/routes/api/public/` guarded by the existing cron secret.
- Token wallet activity from signed-transaction history for the member's wallet, filtered to the mint, server-side.
- Balance-weighted vote weight read server-side from chain at vote time, not trusted from the client.
- Charts with the chart components already in the project.
