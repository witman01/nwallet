# n.wallet

**The wallet that says no when you can't.**

**Live: [nwallet-app.vercel.app](https://nwallet-app.vercel.app)** (Stellar testnet, works best on a phone)

Lock your money for 7, 30 or 90 days. While it's locked, it can only go to the people you always pay (rent, school
fees, family), and to each of them only up to a weekly limit you set beforehand. Anything else needs a friend you
chose to approve that one payment. Nobody can end the lock early, not even you. Stellar keeps the date, and the lock
opens at 9 in the morning, never at 2 a.m.

Built for Stellar Hacks: Full Orbit, December 2026. Runs on **Stellar testnet** with test dollars.

<img src="docs/screens/new-features.png" alt="Four n.wallet screens: choosing a lock with a note to yourself; Not tonight for someone off the list, showing the note; Not tonight for a payment over the landlord's weekly limit; and You kept it, 3 minutes, after a demo lock ended." width="900" />

<img src="docs/screens/desktop-dashboard.png" alt="The n.wallet dashboard on a computer: balance, the lock, the always-allowed list and activity read from Stellar testnet." width="720" />

## For judges: see it work in 4 minutes

**In the browser**, no keys or accounts needed: the live site, or `cd web && npm ci && npm run dev` (Node 22+).

1. Open [nwallet-app.vercel.app](https://nwallet-app.vercel.app) and press **Launch app**.
2. **Create your wallet** → **Fill in an example person** (it fills a weekly limit too) → **Add to list** → **Next** →
   **Use a test friend on this device** → **Create my wallet**. About 30 seconds on testnet.
3. **Lock** → choose **3 min demo** → write a note to yourself → press and hold. The screen turns black.
4. **Pay** any address that isn't on your list: **Not tonight.**, with your note. Nothing is sent.
5. **Ask your friend** → **Send request** → **Open as your test friend** → **Approve**. The money goes to the payee.
6. **Pay** your landlord more than their weekly limit: **Not tonight.** again, with what's left this week.
7. Wait for the 3 minutes to end: the black drains away and the app says **You kept it.**

**Every attack, in one command** (prints what was tried, what should happen, what did, and the proof):

```bash
cd web && npm ci && npm run proof
```

17 of 17 as expected on the last run: [docs/proof-2026-12-24.md](docs/proof-2026-12-24.md). It tries paying a new
address, going over a limit, a batch of payments in one transaction over the limit, raising a limit, `approve()`,
moving the money with the token directly, ending or shortening the lock, swapping the friend, reusing a friend's
approval, a stranger approving, a different token, and a bad signature. Then it checks where every dollar went.

**Tests:**

```bash
cargo test     # 34 contract tests, including 12,000 random actions, plus 1 for the test token
cd web && npm run lint && npm run build
```

`random_actions_never_break_the_rules` runs 8 seeds of 1,500 random actions (pay anyone, ask, approve, decline,
change limits, add and remove people, lock for random lengths, move time forward). After every action it checks, with
its own model of the rules, that a locked wallet never paid anyone off the list or over a limit, except a payment the
friend approved, and that nobody else's balance moved.

## What the contract promises

Each promise has a test in [contracts/no-wallet/src/test.rs](contracts/no-wallet/src/test.rs).

| Promise | Test |
|---|---|
| While locked, only people on the list can be paid, not the owner and not the friend | `locked_wallet_refuses_anyone_off_the_list`, `owner_cannot_pay_themselves_out_during_a_lock` |
| Each person on the list has a weekly limit, counted per week of the lock | `a_locked_wallet_pays_each_person_up_to_their_weekly_limit`, `the_limit_starts_again_each_week_of_the_lock` |
| A batch of payments in one transaction counts in full | `a_batch_cannot_beat_a_limit` |
| While locked, a limit can go down, never up | `while_locked_a_limit_can_go_down_but_never_up` |
| A lock is 6 to 91 days, can grow but never shrink, and opens on the exact second | `locks_last_between_6_and_91_days`, `a_lock_can_grow_but_never_shrink`, `lock_ends_exactly_on_time` |
| The friend can't be swapped during a lock | `friend_cannot_be_swapped_during_a_lock` |
| Adding to the list during a lock needs the friend too | `adding_to_the_list_during_a_lock_needs_the_friend`, `adding_during_a_lock_fails_without_the_friend` |
| The friend approves one payee, one amount, one payment, within a day; the money never goes to the friend | `friend_approves_one_payment_and_the_money_goes_to_the_payee`, `requests_expire_after_a_day` |
| Nothing but the wallet's own code can move its money | `nobody_can_move_the_wallets_money_with_the_token_directly`, `a_stranger_cannot_pay_change_limits_or_answer` |

There is no admin and no upgrade function. Once a wallet is created, nobody can change its rules.

**Why not a smart account?** The money sits inside the wallet contract, and the only ways out are `pay` and the
friend's `approve`. The wallet is not a custom account (no `__check_auth`), so a token `approve` or `transfer` from the
wallet's address fails: only the wallet's own code can authorise as the wallet. Weekly totals are kept in ordinary
contract storage, updated inside `pay`, so the storage caveats of `__check_auth` never apply.

## What this means for Stellar

- **Stellar is the referee.** The lock date, the list, the weekly limits and the friend's approval are enforced by the
  contract. Remove Stellar and the app is just a form: there is nothing to say no.
- **No server and no database.** Everything the app shows is read from Stellar: the balance, the lock, this week's
  totals, the activity feed. The only things kept on the phone are names for addresses and your note to yourself,
  which never leave the device.
- **One contract per person.** Each wallet is its own contract with its own rules, deployed from one audited hash.

## The app

- **Weekly limits per person**, set when you add them, shown with how much is left this week.
- **A note to yourself** (120 characters), written when you lock, shown on the refusal screen with its date. Stored on
  the device only, never on-chain or on a server.
- **Morning unlock:** a lock ends at 9:00 local time on its last day. The exact date and time is shown before you
  confirm. Testnet wallets can also lock for 3 minutes, to see the end.
- **"You kept it."** When a lock ends, the black drains to white. Two choices: **Lock again** or **Not now**. No
  sharing, no streaks.
- The colours show the lock: white when open, black when locked. Every state is also said in words.

## On testnet

| What | Where |
|---|---|
| Wallet code (one wallet per user, deployed from this hash) | `3dde77e19b746b81a39065232598047b15265b5cc92656d04a43bec1504143b0` |
| Test dollar token | [`CDW5DOMI…P7PB`](https://stellar.expert/explorer/testnet/contract/CDW5DOMILE2CTGCY3M5UPAOPWAPVC6UWWGW6K4E6MMEUDHOMPZM7P7PB) |
| Batch helper used by the proof (an attacker's tool, not part of n.wallet) | `db3350ca2133bfbb43d4e65740332bc7b871500f88c325732d73bbf446bbee51` |
| The latest proof run, with a link for every transaction | [docs/proof-2026-12-24.md](docs/proof-2026-12-24.md) |

## How it's built

```
contracts/no-wallet     the wallet: lock, safe list with weekly limits, friend requests (Rust, Soroban SDK 30.1)
contracts/test-dollar   a SEP-41 test token anyone can claim 500 of, so the app never shows XLM
contracts/batcher       an attack helper for the proof: several payments in one transaction
web                     the website and app (React, Vite, @stellar/stellar-sdk 17.5)
web/scripts/proof.mjs   every attack on testnet (npm run proof)
scripts/demo.sh         the basic story from the terminal, with the Stellar CLI
docs/design.md          the design brief: black and white, the colours show the lock
```

The app checks every payment with the network first. If the wallet refuses it, nothing is submitted and the app
shows "Not tonight." The refusal comes from the wallet's rules, not from the app.

## Honest limits

- **Testnet only.** Keys are kept in the browser's local storage. A real version would use passkeys.
- **It can't stop someone from opening a second wallet** or using a bank card. It helps people who choose to be helped,
  in the moment they asked for help.
- **Weekly limits count weeks of the lock**, starting when it began, not calendar weeks.
- **The 9 a.m. unlock uses the phone's time zone** when you lock. The contract stores the exact second.
- **The test friend** option keeps the friend's key on the same device, so one person can try the whole flow. A real
  friend uses "I'm someone's friend" on their own phone and shares their address.
- Testnet keeps about a week of history, so the activity feed shows roughly the last 7 days.
- Support links are general (Gamblers Anonymous, GamCare, BeGambleAware), not local to each country.

## License

MIT
