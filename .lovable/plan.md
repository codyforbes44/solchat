# SolChat — Solana-styled real-time messaging

A dark, Solana-inspired chat app: public rooms plus private one-on-one messages, email accounts, and an optional Phantom/Solflare wallet link that becomes your on-chain identity.

## Look and feel

- Deep near-black canvas (#0a0a0f) with raised panels (#14142b), signature Solana purple (#9945FF) to teal (#14F195) gradients used sparingly on accents, active states, and the brand mark.
- Sharp, technical typography; monospace for wallet addresses and timestamps.
- Subtle motion: gradient sheen on the brand mark, message rows sliding in, presence dots pulsing. No heavy glow or neon bloom.
- Generated brand mark for SolChat plus a hero image for the landing page.

## Screens

1. **Landing (/)** — Solana-styled hero, what SolChat is, wallet-native identity pitch, sign-in call to action.
2. **Sign in / sign up (/auth)** — email and password, with clear "check your email" confirmation state.
3. **App shell (signed in)** — left sidebar: your identity card (handle, avatar, wallet chip), a list of public rooms, and a list of direct messages. Main pane: message transcript with composer.
4. **Room view (/rooms/:roomId)** — public room transcript, member presence, live incoming messages.
5. **Direct messages (/dm/:conversationId)** — one-on-one thread; start a new DM by searching a handle or pasting a wallet address.
6. **Profile settings** — display name, avatar, and connect/disconnect wallet.

## Behavior

- Messages send and persist instantly and appear live for other people in the room or thread without refreshing.
- Wallet connect asks Phantom/Solflare to sign a one-time message proving ownership before the address is attached to your account; each address can belong to only one account.
- Signed-out visitors see the landing page only; the chat area redirects to sign in.
- A handful of starter public rooms ship with the app (General, Trading, Dev, Memes) so the first screen is never empty.

## Technical notes

- Enable Lovable Cloud for the database, email auth, and realtime.
- Tables: `profiles` (id → auth.users, handle unique, display_name, avatar_url, wallet_address unique nullable), `rooms`, `room_messages`, `dm_conversations` (participant pair, unique normalized), `dm_messages`. Every table gets explicit GRANTs, RLS enabled, and policies: public rooms readable by authenticated users, room inserts scoped to `auth.uid()`, DM rows readable/writable only by the two participants. Starter rooms seeded by literal INSERTs in the migration.
- Trigger on `auth.users` insert creates the profile row with a generated handle.
- Realtime subscriptions on `room_messages` and `dm_messages` via the browser client, scoped by RLS.
- Wallet proof verified in a `createServerFn` with `requireSupabaseAuth`: nonce issued server-side, signature verified with `tweetnacl` + `bs58`, then the address is written to the caller's profile. Wallet adapter code loaded client-only.
- Routes: public `/` and `/auth`; chat surfaces under `src/routes/_authenticated/`. Design tokens added to `src/styles.css` in oklch.
