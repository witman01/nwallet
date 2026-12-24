# nWallet

**The wallet that says no when you can't.**

**Live: [nwallet-app.vercel.app](https://nwallet-app.vercel.app)** (Stellar testnet, works best on a phone)

Lock your money for 7, 30 or 90 days. While it's locked, it can only go to the people you always pay: rent, school
fees, family. Anyone else needs a friend you chose to approve that one payment. Nobody can end the lock early, not
even you. Stellar keeps the date.

Built for Stellar Hacks: Full Orbit, December 2026. Runs on **Stellar testnet** with test dollars.

<img src="docs/screens/desktop-dashboard.png" alt="The nWallet dashboard on a computer, locked: balance, days left, the always-allowed list, and activity read from Stellar testnet." width="720" />

<img src="docs/screens/website-refused.png" alt="The nWallet website: an animated phone refusing a late-night bet with the words Not tonight." width="720" />

## For judges: see it work in 2 minutes

**In the browser**, no keys or accounts needed. Use the live site, or run it yourself (Node 22 or newer):

```bash
cd web && npm ci && npm run dev
```

1. Open [nwallet-app.vercel.app](https://nwallet-app.vercel.app) (or http://localhost:5173). Watch the animation, then press **Launch app**.
2. **Create your wallet** → **Fill in an example person** → **Add to list** → **Next** → **Use a test friend on this device** → **Create my wallet**. About 30 seconds on testnet.
3. **Lock your wallet** → press and hold. The screen turns black.
4. **Pay** any address that isn't on your list. You get **Not tonight.** Nothing is sent.
5. **Ask your friend** → **Send request** → **Open as your test friend** → **Approve**. The money goes to the person you wanted to pay, never to the friend.

**In the terminal** (Stellar CLI 30, about a minute), the same story with fresh keys and a link for every step:

```bash
scripts/demo.sh
```

A recorded run is in [docs/demo-run-2026-12-23.txt](docs/demo-run-2026-12-23.txt).

**Tests:**

```bash
cargo test     # 23 contract tests
cd web && npm run lint && npm run build
```

## What the contract promises

Each promise has a test in [contracts/no-wallet/src/test.rs](contracts/no-wallet/src/test.rs).

| Promise | Test |
|---|---|
| While locked, only people on the list can be paid, including not the owner and not the friend | `locked_wallet_refuses_anyone_off_the_list`, `owner_cannot_pay_themselves_out_during_a_lock` |
| A lock is 7, 30 or 90 days and can grow but never shrink | `only_7_30_or_90_days`, `a_lock_can_grow_but_never_shrink` |
| It opens on the exact second, not before | `lock_ends_exactly_on_time` |
| The friend can't be swapped during a lock | `friend_cannot_be_swapped_during_a_lock` |
| Adding to the list during a lock needs the friend too | `adding_to_the_list_during_a_lock_needs_the_friend`, `adding_during_a_lock_fails_without_the_friend` |
| The friend approves one payment, and it goes to the payee, never the friend | `friend_approves_one_payment_and_the_money_goes_to_the_payee` |
| Requests expire after a day and can't be approved twice | `requests_expire_after_a_day`, `friend_can_decline`, `owner_can_cancel_their_own_request` |

There is no admin and no upgrade function. Once a wallet is created, nobody can change its rules.

## On testnet

| What | Where |
|---|---|
| Wallet code (one wallet per user, deployed from this hash) | `6e39f086067cf7edff2cce86f77fce7a44113e6ce1a4a9ca4bb10ad15670f66a` |
| Test dollar token | [`CDW5DOMI…P7PB`](https://stellar.expert/explorer/testnet/contract/CDW5DOMILE2CTGCY3M5UPAOPWAPVC6UWWGW6K4E6MMEUDHOMPZM7P7PB) |
| A demo wallet from `scripts/demo.sh` | [`CBXXKHUE…TWZ5`](https://stellar.expert/explorer/testnet/contract/CBXXKHUEJ6SO4WFHBBXIM65JQZ2RRNVLDNXU2KDU3AFRIYJY5VZ4TWZ5) |
| Locked for 30 days | [`5d353a0c`](https://stellar.expert/explorer/testnet/tx/5d353a0cf9faea7f129e5e02f804f112cc785c17361e839e543efa2ae51e6469) |
| Pays the landlord on the list | [`6038307e`](https://stellar.expert/explorer/testnet/tx/6038307edf83f3ceeeb2881ec73a013692d57d75e5c8565eb2a83eb9c5f58963) |
| Friend approves one payment to a plumber | [`3462f52f`](https://stellar.expert/explorer/testnet/tx/3462f52f62c953aff4f034a887d9d45bbb3fd353784ebac93aba7c109246db44) |

## How it's built

```
contracts/no-wallet     the wallet: lock, safe list, friend requests (Rust, Soroban SDK 30.1)
contracts/test-dollar   a SEP-41 test token anyone can claim 500 of, so the app never shows XLM
web                     the website and app (React, Vite, @stellar/stellar-sdk 17.5)
scripts/demo.sh         the whole story from the terminal
docs/design.md          the design brief: black and white, the colours show the lock
```

The app checks every payment with the network first. If the wallet refuses it, nothing is submitted and the app
shows "Not tonight." The refusal comes from the wallet's rules, not from the app.

## Honest limits

- **Testnet only.** Keys are kept in the browser's local storage. A real version would use passkeys.
- **It can't stop someone from opening a second wallet** or using a bank card. It helps people who choose to be helped,
  in the moment they asked for help.
- **Names are stored on your device.** The wallet itself only knows addresses.
- **The test friend** option keeps the friend's key on the same device, so one person can try the whole flow. A real
  friend uses "I'm someone's friend" on their own phone and shares their address.
- Support links are general (Gamblers Anonymous, GamCare, BeGambleAware), not local to each country.

## License

MIT
