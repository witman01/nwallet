<div align="center">

# n.wallet

### The wallet that says no when you can't.

Lock your money for 7, 30 or 90 days. While it's locked, it can only go to the people you planned to pay,
each up to a weekly limit. Anything else needs a friend to say yes. Nobody can end the lock early. Not you at 2 a.m.,
not us. **Stellar keeps the date.**

**[Try it live: nwallet-app.vercel.app](https://nwallet-app.vercel.app)** · Stellar testnet · works best on a phone

Built for **Stellar Hacks: Full Orbit** (December 2026)

<img src="docs/screens/desktop-locked.png" alt="The locked n.wallet dashboard on a computer: a sidebar with Home, Pay, Lock, History, Coach and Help; $1,240.00 locked until 18 Jan, 9am; quick actions; the lock's progress; a Schedule a payment card; the always-allowed list with drawn avatars and weekly limits." width="100%" />

<img src="docs/screens/desktop-setup.png" alt="Step 1 on a computer: Who do you always pay? With a one-tap example list." width="49%" /> <img src="docs/screens/desktop-lock.png" alt="Step 2 on a computer: How long? 7, 30 or 90 days, a note to yourself, and the exact opening date." width="49%" />

<img src="docs/screens/desktop-refused.png" alt="Step 3 on a computer: Not tonight. A payment to someone off the list is refused and nothing is sent." width="49%" /> <img src="docs/screens/desktop-history.png" alt="Step 4 on a computer: History, read from the Stellar network, so nobody can edit it." width="49%" />

<sub>Choose who you always pay → lock it, with a note → "Not tonight." for anyone else → every move, on Stellar.</sub>

</div>

---

## Contents

1. [Who it's for](#who-its-for)
2. [The problem](#the-problem)
3. [Related work](#related-work)
4. [What n.wallet does](#what-nwallet-does)
5. [Why Stellar is the backbone](#why-stellar-is-the-backbone)
6. [Architecture](#architecture)
7. [The smart contract](#the-smart-contract)
8. [Security: what we attacked, and what held](#security-what-we-attacked-and-what-held)
9. [For judges: see it work in 3 minutes](#for-judges-see-it-work-in-3-minutes)
10. [Run it yourself](#run-it-yourself)
11. [How this meets the judging criteria](#how-this-meets-the-judging-criteria)
12. [Business model](#business-model)
13. [Honest limits](#honest-limits)
14. [What's next](#whats-next)

---

## Who it's for

**People who gamble and want to protect the money that isn't theirs to lose:** rent, school fees and family money.
n.wallet is for the moment when they already know what they want (pay the landlord, pay the school, send Mum her
money) but don't trust themselves at 2 a.m.

- **Alex, 29, in London, gets paid on Friday.** By Sunday night the rent money is often gone. He wants the rent and his mum's
  money to be safe from himself, without handing his salary to someone else to hold.
- **Maria, 41, in São Paulo, has been betting-free for three months.** She locks her wallet for 90 days. School fees and the
  landlord still get paid on time, each up to a weekly cap, and she schedules them so they go out on the day. The
  bookie can never be paid.
- **Sam, in Toronto, is Alex's friend.** If Alex really needs to pay someone new (a hospital, a repair), Sam can approve that one
  payment. Sam never touches the money. It goes straight to the person Alex wanted to pay.
- **Priya, 34, in Singapore, sends money home to her parents every month.** She schedules it, then locks the
  rest, so a late-night betting app can never touch it.
- **Families, counsellors and recovery groups** anywhere in the world who want a practical tool to recommend, not just advice.

> **n.wallet is not treatment.** It doesn't diagnose, treat or cure a gambling problem. It's a money tool that makes
> one bad night less costly. The Help screen points to people who can help: Gamblers Anonymous, GamCare and
> BeGambleAware.

People come back because **their money lives there**, their rent goes out on schedule, the lock is always counting
down on the home screen, and every week the limits start again.

## The problem

Betting apps never close: they are open 24 hours a day, every day, and a deposit takes seconds. For someone trying to stop, the hardest moment is not
the decision made in daylight. It's 1:47 a.m., after a loss, when "one more bet to win it back" feels reasonable.

The tools that exist today all have the same weakness: **the person they're protecting can turn them off.**

| Today's tools | How they fail at 2 a.m. |
|---|---|
| Self-exclusion on a betting site | Covers one site. Open another account somewhere else. |
| Banking apps' gambling blocks | Usually switched off in a few taps, sometimes after a short cooling-off. |
| Savings "vaults" and locked savings | Lock everything, including rent. People break them because real bills don't wait. |
| A trusted person holding your money | Works, but they hold your money, and they have to be awake. |

What people in recovery actually need is narrower and stricter: **rent, school fees and family must still get paid,
and nothing else can leave, and the lock must be impossible to undo by the same person who set it.**

That last part is a trust problem. Whoever runs the lock can open it, so any lock run by an app company, a bank, or
the user's own settings can be talked open. A lock is only real if nobody holds the key.

## Related work

Two other Stellar projects lock money down. They answer a different question.

| Project | What it protects you from |
|---|---|
| [Airlock](https://github.com/Black-Samson/airlock) | Scammers: instant payments with a safety pause against look-alike addresses and fake "bank agents". |
| [Vaultline](https://github.com/vickman787/vaultline) | Thieves and force: a passkey daily limit, a post-quantum vault key and guardian-cancellable holds, against robbery, coercion and quantum computers. |
| **n.wallet** | **Yourself.** The owner holds the only key, and the contract still says no to them until the lock ends. |

Airlock and Vaultline protect you from thieves and scammers. n.wallet protects you from yourself.

## What n.wallet does

| | |
|---|---|
| **Always-allowed list** | Choose the people you always pay: landlord, school fees, family. Each gets a **weekly limit**. |
| **The lock** | 7, 30 or 90 days. Opens at **9 a.m.** on the last day, never at 2 a.m. You see the exact date before you hold to confirm. A lock can be made longer, never shorter. |
| **"Not tonight."** | Any payment to someone off the list, or over a weekly limit, is refused by the network. Nothing is sent. |
| **A note to yourself** | One line, written when you lock, shown on the refusal screen: *"Rent first. You promised Mum."* Kept on the phone only. |
| **Ask your friend** | Your friend can approve **one** payment, to **one** person, for **one** amount, within 24 hours. |
| **Locked balance** | The locked home screen says it plainly: **"$1,240.00 locked until 18 Jan, 9am."** People on your list can still be paid from it. |
| **Scheduled payments** | Rent on the 1st, Mum every Friday. Schedule a payment to someone on your list, once, weekly or monthly. Because they're on the list, it still goes out while you're locked, and the contract checks the weekly limit every time. |
| **Kai, the money coach** | A Coach tab that plans a payday (your list first, a small pot to live on, the rest locked), shows how your week is going, explains your limits, and talks you through an urge. **No AI:** plain rules over your own numbers, worked out on the phone. Kai can't move money. |
| **Receipts anyone can check** | After each payment, send the person a receipt with a unique ID (`NW-2B83-39AB`), a barcode drawn from the transaction hash, and a "Verified on Stellar" stamp. The receipt page reads the payment live from the network, so it can't be faked or edited. Share the link or save it as an image. |
| **History** | Every payment, lock, request and change, read straight from Stellar, grouped by day, with filters. |
| **Ride out the urge** | A 20-minute breathing timer, things that help right now, and support organisations. |
| **"You kept it."** | When the lock ends, the black screen drains to white. Lock again, or not now. No streaks, no sharing. |

The colours show the lock: warm paper when open, black when locked. Every state is also written in words.

On a computer, the app becomes a dashboard:

<img src="docs/screens/desktop-open.png" alt="The open n.wallet dashboard: balance with a hide button, quick actions, Lock your wallet and Schedule a payment side by side, the always-allowed list, scheduled payments and your friend." width="49%" /> <img src="docs/screens/desktop-coach.png" alt="Kai, the money coach, on a computer: a snapshot of the wallet, question buttons, and a conversation with a payday plan that pays the list first and locks the rest." width="49%" />

<img src="docs/screens/desktop-schedule.png" alt="Schedule a payment on a computer: choose someone on your list, an amount, the first day and how often, with a How it works panel." width="49%" /> <img src="docs/screens/desktop-support.png" alt="The help page on a computer: You're not alone in this, a 20-minute urge timer beside a night illustration, things that help right now, and support organisations." width="49%" />


The website tells the story with an animated phone:

<img src="docs/screens/website.png" alt="The n.wallet website: The wallet that says no when you can't, with Launch app, drawn avatars, and an animated phone showing the app." width="100%" />

## Why Stellar is the backbone

Remove Stellar and n.wallet is just a form. There would be nothing to say no.

1. **Stellar is the referee, not a database.** The lock date, the list, the weekly limits and the friend's approval
   are rules inside a Soroban smart contract. The app can't break them, and neither can we. There is **no admin key and
   no upgrade function**.
2. **No server at all.** The app talks only to Stellar's RPC. There is no backend, so there is no server to hack, no
   database to edit, and no company that could be pressured to "just open it this once".
3. **One contract per person.** Each wallet is its own contract, deployed from one published code hash, with its owner,
   friend and token set by its constructor (Protocol 22 constructors). Nobody's wallet can affect anyone else's.
4. **The network does the refusing.** Before anything is sent, the app simulates the payment on Stellar. If the
   contract refuses it, the app shows "Not tonight." and **submits nothing**. The refusal comes from the chain's rules.
5. **Stellar's authorization model makes the friend safe.** The friend's approval is a `require_auth` on a single
   stored request: one payee, one amount, one use, 24 hours. The money moves from the contract straight to the payee.
6. **Events are the history.** Every action publishes a contract event (`paid`, `locked`, `requested`, `answered`,
   `safe_added`, `limit_set`...). The History screen is built from `getEvents`, so it can't be edited by anyone.
7. **Fast, cheap finality.** Ledgers close in about 5 seconds and fees are fractions of a cent, so a locked wallet
   still feels like a normal wallet for rent day.
8. **Set-up uses Soroban auth entries to go faster.** Saving your list and adding test dollars run at the same time
   from throwaway helper accounts. The owner only signs a *permission* (an authorization entry) for each call, not the
   transaction itself. Set-up went from about 30 seconds to about 14.

## Architecture

### System overview

```mermaid
flowchart LR
    subgraph Phone["Your phone (browser)"]
        UI["n.wallet app<br/>React + Vite"]
        Keys["Owner key<br/>(testnet, local storage)"]
        Local["Names for addresses<br/>Note to yourself<br/>(never leave the phone)"]
    end

    subgraph Stellar["Stellar testnet"]
        RPC["Soroban RPC"]
        Wallet["Your wallet contract<br/>(one per person)"]
        Token["Test dollar token<br/>SEP-41"]
        Events[("Contract events")]
    end

    Friend["Your friend's phone"]
    Payees["Landlord · School · Mum"]

    UI -->|"simulate, then send"| RPC
    Keys -.->|signs| UI
    Local -.-> UI
    RPC --> Wallet
    Wallet -->|"transfer"| Token
    Token -->|"money"| Payees
    Wallet --> Events
    Events -->|"getEvents: History"| UI
    Friend -->|"approve / decline one request"| RPC
```

There is no server in this picture on purpose. The website is static files on Vercel; everything that matters
happens in the contract.

### A payment while locked

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant App as n.wallet app
    participant RPC as Stellar RPC
    participant W as Wallet contract
    participant T as Test dollar token

    You->>App: Pay $50 to an unknown account at 1:47 a.m.
    App->>RPC: simulateTransaction(pay)
    RPC->>W: pay(to, 50)
    W-->>RPC: Error #2 NotOnList
    RPC-->>App: simulation failed
    App-->>You: "Not tonight." + your note. Nothing sent.

    You->>App: Pay $300 rent to Landlord
    App->>RPC: simulateTransaction(pay)
    RPC->>W: pay(landlord, 300)
    W->>W: on the list? spent this week + 300 ≤ limit?
    W-->>RPC: ok
    App->>RPC: sendTransaction (signed)
    RPC->>W: pay(landlord, 300)
    W->>T: transfer(wallet → landlord, 300)
    W-->>App: event "paid"
    App-->>You: Paid. $100 left for Landlord this week.
```

### Asking your friend

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant W as Wallet contract
    actor Friend
    participant P as Payee

    You->>W: ask(to, amount)
    W-->>You: request #id (stored: payee, amount, time)
    You->>Friend: share the link
    Friend->>W: approve(id)
    W->>W: friend signed? still pending? under 24 hours?
    W->>P: transfer(amount)
    Note over W: request marked Approved, can never be used again
```

### The life of a lock

```mermaid
stateDiagram-v2
    [*] --> Open: wallet created
    Open --> Open: pay anyone · add people · change friend
    Open --> Locked: lock(until) · 7/30/90 days, opens 9 a.m.
    Locked --> Locked: pay the list, up to weekly limits
    Locked --> Locked: friend approves one payment
    Locked --> Locked: lower a limit · lock for longer
    Locked --> Kept: the network's clock passes "until"
    Kept --> Open: "You kept it." · Not now
    Kept --> Locked: Lock again
```

### Faster set-up (parallel, with authorization entries)

```mermaid
sequenceDiagram
    participant App
    participant FB as Friendbot
    participant Owner as Owner key
    participant H as Helper accounts
    participant S as Stellar

    Note over App,FB: as soon as set-up opens
    App->>FB: fund owner + 4 helpers (in parallel)
    App->>S: deploy wallet (owner, friend, token)
    par one helper per person
        H->>S: add_safe(Landlord, $300) with owner's signed auth entry
        H->>S: add_safe(School fees, $150) with owner's signed auth entry
        H->>S: add_safe(Mum, $100) with owner's signed auth entry
    and
        H->>S: claim 500 test dollars into the wallet
    end
```

### Repository layout

```
contracts/no-wallet        the wallet contract (Rust, Soroban SDK 30.1): lock, list, limits, friend requests
contracts/no-wallet/src/test.rs   34 tests, including 12,000 random actions checked against a model
contracts/test-dollar      a SEP-41 test token anyone can claim 500 of, so the app never shows XLM
contracts/batcher          an attacker's tool for the proof: many payments in one transaction
web/src/lib/chain.ts       everything that talks to Stellar: deploy, simulate, sign, send, read events
web/src/lib/schedule.ts    scheduled payments: kept on the phone, sent as normal payments when due
web/src/pages              the app screens (set-up, home, pay, lock, refused, friend, history, receipt, schedule, coach, help)
web/scripts/proof.mjs      runs every attack on testnet and prints the result (npm run proof)
scripts/demo.sh            the basic story from the terminal, with the Stellar CLI
docs/proof-2026-12-26.md   the last proof run, with a transaction link for every step
docs/design.md             the design brief
```

## The smart contract

[`contracts/no-wallet/src/lib.rs`](contracts/no-wallet/src/lib.rs), about 500 lines of Rust.

### Functions

| Function | Who signs | What it does |
|---|---|---|
| `__constructor(owner, friend, token, demo)` | deployer | Sets up one wallet. `demo` allows 3-minute locks on testnet. |
| `add_safe(payee, limit)` | owner (+ friend while locked) | Adds someone to the list with a weekly limit. |
| `set_limit(payee, limit)` | owner | Changes a limit. While locked, **only down**. |
| `remove_safe(payee)` | owner | Always allowed: it only makes the wallet stricter. |
| `set_friend(friend)` | owner | Only while open. |
| `lock(until)` | owner | Locks until a time. 6 to 91 days ahead; can grow, never shrink. |
| `pay(to, amount)` | owner | While locked: list only, within this week's limit. |
| `ask(to, amount)` | owner | While locked: asks the friend about one payment. |
| `approve(id)` / `decline(id)` | friend | One request, one use, within 24 hours. Money goes to the payee. |
| `cancel(id)` | owner | Withdraws a pending request. |
| `state()` / `is_locked()` / `request(id)` | anyone (read) | Everything the app shows. |

### Storage

| Key | Kind | Holds |
|---|---|---|
| `Owner`, `Friend`, `Token`, `Demo` | instance | Set at creation |
| `LockedFrom`, `LockedUntil` | instance | The lock, in network time (seconds) |
| `Safe` | instance | `Map<Address, i128>`: each person's weekly limit |
| `Spent(payee)` | persistent | `{lock, week, amount}`: this week's total for one person |
| `Request(id)`, `NextRequest` | persistent / instance | Friend requests |

Storage lifetimes are extended on every write (`extend_ttl` to about 120 days), so a wallet doesn't expire mid-lock.

### Errors the app turns into plain words

`1 Locked` · `2 NotOnList` · `3 BadLength` · `4 BadAmount` · `5 NoRequest` · `6 NotPending` · `7 Expired` ·
`8 BadFriend` · `9 NotLocked` · `10 BadPayee` · `11 OverLimit` · `12 LimitUp` · `13 Shorter`

### Why not a smart account?

The money sits inside the wallet contract, and the only ways out are `pay` and the friend's `approve`. The wallet is
**not** a custom account (no `__check_auth`), so a token `approve` or `transfer` from the wallet's address fails: only
the wallet's own code can authorise as the wallet. Weekly totals live in ordinary storage, updated inside `pay`, so
the storage caveats of `__check_auth` never apply, and several payments in one transaction can't beat a limit.

## Security: what we attacked, and what held

### Attacks run on testnet

One command runs every attack against a fresh wallet on Stellar testnet and prints what was tried, what should
happen, what happened, and the transaction hash or simulation error:

```bash
cd web && npm ci && npm run proof          # add -- --save to write docs/proof-<date>.md
```

**Last run: 17 of 17 as expected, and every dollar ended where it should**
([docs/proof-2026-12-26.md](docs/proof-2026-12-26.md)):

| Attack | Result |
|---|---|
| Pay a new address while locked | Refused, `#2 NotOnList` |
| Pay the landlord over the weekly limit | Refused, `#11 OverLimit` |
| Batch $20 + $30 in one transaction over the limit | Refused, `#11 OverLimit` |
| Raise a limit while locked | Refused, `#12 LimitUp` |
| Token `approve()` from the wallet | Refused by the network |
| Token `transfer()` straight out of the wallet | Refused by the network |
| End the lock now / shorten it by a day | Refused, `#3 BadLength` / `#13 Shorter` |
| Call an `unlock()` | No such function exists |
| Swap the friend while locked | Refused, `#1 Locked` |
| Reuse a friend's approval | Refused, `#6 NotPending` |
| A stranger approves a request | Refused by the network |
| Pay with a different (fake) token | Refused by the network |
| Sign with the wrong key | Refused, `Error(Auth, InvalidAction)` |

Plus 3 controls that **should** work: paying the landlord within the limit, a small batch within the limit, and a
friend-approved payment. Final balances are checked to the cent.

### Tests

```bash
cargo test     # 34 wallet tests + 1 token test
```

Every promise has a named test in [`test.rs`](contracts/no-wallet/src/test.rs), for example
`locked_wallet_refuses_anyone_off_the_list`, `a_batch_cannot_beat_a_limit`,
`while_locked_a_limit_can_go_down_but_never_up`, `a_lock_can_grow_but_never_shrink`,
`requests_expire_after_a_day`, `nobody_can_move_the_wallets_money_with_the_token_directly`.

**`random_actions_never_break_the_rules`** runs 8 seeds × 1,500 random actions (pay anyone, ask, approve, decline,
change limits, add and remove people, lock for random lengths, move time). After every action it checks against its own
model that a locked wallet **never** paid anyone off the list or over a limit, except a payment the friend approved,
and that nobody else's balance moved.

## For judges: see it work in 3 minutes

No keys, wallets or accounts needed.

1. Open **[nwallet-app.vercel.app](https://nwallet-app.vercel.app)** and press **Launch app** → **Create your wallet**.
2. Tap **Use an example list** → **Use a test friend on this phone** → **Create my wallet**. About 15 seconds:
   a real contract is deployed for you on testnet.
3. **Lock** → **3 min demo** → write a note → press and hold. The screen turns black:
   *"$500.00 locked until…"*
4. **Pay** any address not on your list → **Not tonight.**, with your note. Nothing is sent.
5. **Ask your friend** → **Send request** → **Open as your test friend** → **Approve**. The money goes to the payee.
6. **Pay** the landlord more than $300 → **Not tonight.** again, with what's left this week.
7. Open **History**: every step, read from Stellar. Tap **Receipt** under a payment to see the verifiable receipt.
8. Optional, while still locked: **Schedule a payment** → **Mum** → $20 → today → **Once** → **Schedule $20.00**, then
   go back to **Home**. Within a few seconds the payment goes out and the balance drops by $20, while locked.
9. Optional: open **Coach** → **Plan my payday** → enter an amount → **Make my plan**.
10. Wait for the 3 minutes to end: the black drains away. **You kept it.**

## Run it yourself

**The app** (Node 22+):

```bash
cd web
npm ci
npm run dev          # http://localhost:5173 — talks to the contracts already on testnet
```

No environment variables or secrets. Network settings and contract hashes are in
[`web/src/lib/network.json`](web/src/lib/network.json).

**The contracts** (Rust + [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30+):

```bash
cargo test                                   # all contract tests
stellar contract build                       # builds the .wasm files into target/
./scripts/demo.sh                            # deploys a wallet from the published hash, walks the story on testnet
```

**Checks:** `cd web && npm run lint && npm run build`.

### On testnet

| What | Where |
|---|---|
| Wallet code hash (every wallet is deployed from this) | `3dde77e19b746b81a39065232598047b15265b5cc92656d04a43bec1504143b0` |
| Test dollar token | [`CDW5DOMI…P7PB`](https://stellar.expert/explorer/testnet/contract/CDW5DOMILE2CTGCY3M5UPAOPWAPVC6UWWGW6K4E6MMEUDHOMPZM7P7PB) |
| Attack helper used by the proof (not part of n.wallet) | `db3350ca2133bfbb43d4e65740332bc7b871500f88c325732d73bbf446bbee51` |
| Latest proof run, with a link for every transaction | [docs/proof-2026-12-26.md](docs/proof-2026-12-26.md) |

## How this meets the judging criteria

| Criterion | Evidence |
|---|---|
| **Working product (30)** | Live at [nwallet-app.vercel.app](https://nwallet-app.vercel.app); a real contract is deployed per user on testnet; 3-minute judge path above; `npm run proof` runs 17 checks on testnet with tx links. |
| **Innovation (25)** | A wallet that refuses its own owner, with a narrow, human exception (the friend, one payment). Not a savings vault: rent and family still get paid during the lock, each with a weekly cap. No admin, no server, no off switch. |
| **Market fit (25)** | For people trying to stop gambling and the families around them ([Who it's for](#who-its-for)). Built around the real failure moment: late at night, after a loss. Money stays usable for real bills, so people don't break the lock to pay rent: scheduled payments send rent on the day, and Kai plans each payday around the list. |
| **Code quality (20)** | 34 contract tests including a 12,000-step randomised model check; clippy clean; one documented file for all chain calls; type-checked TypeScript; lint and build pass; honest limits below. |

## Business model

Free for the person using it. That matters: the people who need it most often have the least money.

- **Fintechs, banks and payroll apps** license n.wallet's contract and screens as a "lock my salary" feature for their
  own users, paid per active wallet.
- **Employers and recovery programmes** offer it as a benefit, paid per seat.
- **Grants** from responsible-gambling funds and foundations, which already fund harm reduction.

People stay because their money and their weekly bills live there, and because a lock that held once is the reason to
lock again. These are plans, not revenue: nothing here is charged today.

## Honest limits

- **Not audited.** The contract has 34 tests and an on-chain attack run, but no professional security audit.
- **Testnet only, with test dollars.** Keys are kept in the browser's local storage. A real version needs passkeys and
  a real stablecoin (USDC on Stellar).
- **It can't stop a second wallet or a bank card.** It helps people who choose to be helped, at the moment they asked.
- **Weekly limits count weeks of the lock**, starting when it began, not calendar weeks.
- **The 9 a.m. unlock uses the phone's time zone** at the moment you lock. The contract stores the exact second.
- **The test friend** keeps the friend's key on the same phone so one person can try everything. A real friend uses
  "I'm someone's friend" on their own phone.
- **Set-up helper accounts** are throwaway testnet accounts funded by Friendbot. On mainnet this would be fee
  sponsorship instead.
- **Scheduled payments live on the phone.** They go out when the app is open on or after the day, signed by the
  owner's key like any payment. Nothing runs while the app is closed; a keeper service would do that on mainnet.
- **Kai is not AI and not a counsellor.** Fixed rules over the wallet's own numbers. It suggests; it can't act.
- **History covers about 7 days**, because testnet RPC keeps about a week of events.
- **Support links are general** (Gamblers Anonymous, GamCare, BeGambleAware), not local to each country yet.

## What's next

1. **Mainnet with USDC**, and passkey sign-in (smart wallet signer) so there is no secret key to lose.
2. **Fee sponsorship**, so a person with an empty XLM balance can still use their wallet.
3. **Scheduled payments without the app open**, run by a keeper, still inside each weekly limit.
4. **Local cash in and out** through Stellar anchors (SEP-24), so salary lands in local currency straight in a
   locked wallet.
5. **Local support** directories for each country where people use it.

## License

MIT. All code in this repository was written during Stellar Hacks: Full Orbit, December 2026.
