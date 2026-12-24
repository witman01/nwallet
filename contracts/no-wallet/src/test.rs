extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, AuthorizedFunction, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Env, IntoVal, Symbol,
};

const START: u64 = 1_800_000_000;
/// A weekly limit high enough not to matter in tests about something else.
const BIG: i128 = 1_000_000;

struct Setup<'a> {
    env: Env,
    wallet: NoWalletClient<'a>,
    token: TokenClient<'a>,
    owner: Address,
    friend: Address,
    landlord: Address,
    bookie: Address,
}

fn setup<'a>() -> Setup<'a> {
    setup_with(false)
}

fn setup_with<'a>(demo: bool) -> Setup<'a> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| l.timestamp = START);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let owner = Address::generate(&env);
    let friend = Address::generate(&env);
    let id = env.register(
        NoWallet,
        (owner.clone(), friend.clone(), sac.address(), demo),
    );
    StellarAssetClient::new(&env, &sac.address()).mint(&id, &1_000);

    Setup {
        wallet: NoWalletClient::new(&env, &id),
        token: TokenClient::new(&env, &sac.address()),
        landlord: Address::generate(&env),
        bookie: Address::generate(&env),
        owner,
        friend,
        env,
    }
}

impl Setup<'_> {
    fn now(&self) -> u64 {
        self.env.ledger().timestamp()
    }
    /// Locks for a number of days from now (the app also rounds to 9 am).
    fn lock_days(&self, days: u64) -> u64 {
        self.wallet.lock(&(self.now() + days * DAY))
    }
}

fn at(env: &Env, t: u64) {
    env.ledger().with_mut(|l| l.timestamp = t);
}

/// The addresses that had to sign the most recent call.
fn signers(env: &Env) -> std::vec::Vec<Address> {
    env.auths().into_iter().map(|(a, _)| a).collect()
}

// ---------- paying ----------

#[test]
fn open_wallet_pays_anyone() {
    let s = setup();
    s.wallet.pay(&s.bookie, &100);
    assert_eq!(s.token.balance(&s.bookie), 100);
    assert_eq!(s.wallet.state().balance, 900);
}

#[test]
fn pay_needs_the_owner() {
    let s = setup();
    s.wallet.pay(&s.landlord, &10);
    let auths = s.env.auths();
    assert_eq!(auths.len(), 1);
    let (who, invocation) = &auths[0];
    assert_eq!(who, &s.owner);
    assert_eq!(
        invocation.function,
        AuthorizedFunction::Contract((
            s.wallet.address.clone(),
            Symbol::new(&s.env, "pay"),
            (s.landlord.clone(), 10i128).into_val(&s.env),
        ))
    );
}

#[test]
fn locked_wallet_refuses_anyone_off_the_list() {
    let s = setup();
    s.lock_days(30);
    assert_eq!(s.wallet.try_pay(&s.bookie, &100), Err(Ok(Error::NotOnList)));
    assert_eq!(s.token.balance(&s.bookie), 0);
    assert_eq!(s.wallet.state().balance, 1_000);
}

#[test]
fn locked_wallet_still_pays_the_safe_list() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &BIG);
    s.lock_days(30);
    s.wallet.pay(&s.landlord, &400);
    assert_eq!(s.token.balance(&s.landlord), 400);
}

#[test]
fn owner_cannot_pay_themselves_out_during_a_lock() {
    let s = setup();
    s.lock_days(7);
    assert_eq!(
        s.wallet.try_pay(&s.owner, &1_000),
        Err(Ok(Error::NotOnList))
    );
    assert_eq!(
        s.wallet.try_pay(&s.friend, &1_000),
        Err(Ok(Error::NotOnList))
    );
}

#[test]
fn amounts_and_payees_are_checked() {
    let s = setup();
    assert_eq!(s.wallet.try_pay(&s.landlord, &0), Err(Ok(Error::BadAmount)));
    assert_eq!(
        s.wallet.try_pay(&s.landlord, &-5),
        Err(Ok(Error::BadAmount))
    );
    assert_eq!(
        s.wallet.try_pay(&s.wallet.address, &5),
        Err(Ok(Error::BadPayee))
    );
    assert_eq!(
        s.wallet.try_add_safe(&s.wallet.address, &BIG),
        Err(Ok(Error::BadPayee))
    );
    assert_eq!(
        s.wallet.try_add_safe(&s.landlord, &0),
        Err(Ok(Error::BadAmount))
    );
    s.lock_days(7);
    assert_eq!(s.wallet.try_ask(&s.landlord, &0), Err(Ok(Error::BadAmount)));
}

#[test]
fn cannot_pay_more_than_the_balance() {
    let s = setup();
    assert!(s.wallet.try_pay(&s.landlord, &1_001).is_err());
    assert_eq!(s.wallet.state().balance, 1_000);
}

// ---------- the lock ----------

#[test]
fn locks_last_between_6_and_91_days() {
    let s = setup();
    let now = s.now();
    for until in [
        0,
        now,
        now + 60,
        now + 6 * DAY - 1,
        now + 91 * DAY + 1,
        u64::MAX,
    ] {
        assert_eq!(s.wallet.try_lock(&until), Err(Ok(Error::BadLength)));
    }
    assert!(!s.wallet.is_locked());
    // 9 am on day 7 can be a little under 7 days away
    assert!(s.wallet.try_lock(&(now + 6 * DAY + 3600)).is_ok());
    assert!(s.wallet.try_lock(&(now + 91 * DAY)).is_ok());
}

#[test]
fn demo_wallets_can_lock_for_minutes() {
    let s = setup_with(true);
    assert_eq!(
        s.wallet.try_lock(&(s.now() + 59)),
        Err(Ok(Error::BadLength))
    );
    let until = s.wallet.lock(&(s.now() + 180));
    assert!(s.wallet.state().demo);
    assert_eq!(s.wallet.try_pay(&s.bookie, &1), Err(Ok(Error::NotOnList)));
    at(&s.env, until);
    s.wallet.pay(&s.bookie, &1);
    assert_eq!(s.token.balance(&s.bookie), 1);
}

#[test]
fn lock_ends_exactly_on_time() {
    let s = setup();
    let until = s.lock_days(7);
    assert_eq!(until, START + 7 * DAY);

    at(&s.env, until - 1);
    assert!(s.wallet.is_locked());
    assert_eq!(s.wallet.try_pay(&s.bookie, &1), Err(Ok(Error::NotOnList)));

    at(&s.env, until);
    assert!(!s.wallet.is_locked());
    s.wallet.pay(&s.bookie, &1);
    assert_eq!(s.token.balance(&s.bookie), 1);
}

#[test]
fn a_lock_can_grow_but_never_shrink() {
    let s = setup();
    let long = s.lock_days(90);
    assert_eq!(
        s.wallet.try_lock(&(START + 7 * DAY)),
        Err(Ok(Error::Shorter))
    );
    assert_eq!(s.wallet.try_lock(&(long - 1)), Err(Ok(Error::Shorter)));
    assert_eq!(s.wallet.state().locked_until, long);

    at(&s.env, START + 80 * DAY);
    let extended = s.lock_days(30);
    assert_eq!(extended, START + 110 * DAY);
    // the weeks keep counting from the first day of the lock
    assert_eq!(s.wallet.state().locked_from, START);
}

// ---------- the friend ----------

#[test]
fn friend_cannot_be_swapped_during_a_lock() {
    let s = setup();
    let accomplice = Address::generate(&s.env);
    s.lock_days(30);
    assert_eq!(s.wallet.try_set_friend(&accomplice), Err(Ok(Error::Locked)));
    assert_eq!(s.wallet.state().friend, s.friend);

    at(&s.env, START + 30 * DAY);
    s.wallet.set_friend(&accomplice);
    assert_eq!(s.wallet.state().friend, accomplice);
}

#[test]
fn friend_must_be_someone_else() {
    let s = setup();
    assert_eq!(s.wallet.try_set_friend(&s.owner), Err(Ok(Error::BadFriend)));
    assert_eq!(
        s.wallet.try_set_friend(&s.wallet.address),
        Err(Ok(Error::BadFriend))
    );
}

#[test]
#[should_panic]
fn constructor_rejects_owner_as_friend() {
    let env = Env::default();
    let owner = Address::generate(&env);
    let token = Address::generate(&env);
    env.register(NoWallet, (owner.clone(), owner, token, false));
}

// ---------- the safe list ----------

#[test]
fn adding_to_the_list_during_a_lock_needs_the_friend() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &BIG);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.owner));

    s.lock_days(30);
    s.wallet.add_safe(&s.bookie, &BIG);
    let who = signers(&s.env);
    assert!(who.contains(&s.owner));
    assert!(who.contains(&s.friend));
}

#[test]
fn adding_during_a_lock_fails_without_the_friend() {
    let s = setup();
    s.lock_days(30);
    s.env.set_auths(&[]);
    s.env.mock_auths(&[soroban_sdk::testutils::MockAuth {
        address: &s.owner,
        invoke: &soroban_sdk::testutils::MockAuthInvoke {
            contract: &s.wallet.address,
            fn_name: "add_safe",
            args: (s.bookie.clone(), BIG).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    assert!(s.wallet.try_add_safe(&s.bookie, &BIG).is_err());
    assert!(!s.wallet.state().safe.contains_key(s.bookie.clone()));
}

#[test]
fn removing_from_the_list_is_always_allowed() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &BIG);
    s.lock_days(30);
    s.wallet.remove_safe(&s.landlord);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.owner));
    assert_eq!(s.wallet.try_pay(&s.landlord, &1), Err(Ok(Error::NotOnList)));
}

// ---------- asking the friend ----------

#[test]
fn friend_approves_one_payment_and_the_money_goes_to_the_payee() {
    let s = setup();
    s.lock_days(30);
    let id = s.wallet.ask(&s.landlord, &250);
    assert_eq!(s.wallet.request(&id).status, Status::Pending);
    assert_eq!(s.token.balance(&s.landlord), 0);

    s.wallet.approve(&id);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.friend));
    assert_eq!(s.token.balance(&s.landlord), 250);
    assert_eq!(s.token.balance(&s.friend), 0);
    assert_eq!(s.wallet.request(&id).status, Status::Approved);

    // an approval is used once
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
    assert_eq!(s.token.balance(&s.landlord), 250);
}

#[test]
fn friend_can_decline() {
    let s = setup();
    s.lock_days(30);
    let id = s.wallet.ask(&s.bookie, &500);
    s.wallet.decline(&id);
    assert_eq!(s.wallet.request(&id).status, Status::Declined);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
    assert_eq!(s.token.balance(&s.bookie), 0);
}

#[test]
fn owner_can_cancel_their_own_request() {
    let s = setup();
    s.lock_days(30);
    let id = s.wallet.ask(&s.bookie, &500);
    s.wallet.cancel(&id);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.owner));
    assert_eq!(s.wallet.request(&id).status, Status::Cancelled);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
}

#[test]
fn requests_expire_after_a_day() {
    let s = setup();
    s.lock_days(30);
    let id = s.wallet.ask(&s.landlord, &100);
    at(&s.env, START + REQUEST_TTL + 1);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::Expired)));
    assert_eq!(s.token.balance(&s.landlord), 0);
}

#[test]
fn requests_get_their_own_numbers() {
    let s = setup();
    s.lock_days(30);
    assert_eq!(s.wallet.ask(&s.landlord, &1), 0);
    assert_eq!(s.wallet.ask(&s.bookie, &2), 1);
    assert_eq!(s.wallet.state().next_request, 2);
    assert_eq!(s.wallet.try_request(&9), Err(Ok(Error::NoRequest)));
}

#[test]
fn no_need_to_ask_when_open() {
    let s = setup();
    assert_eq!(s.wallet.try_ask(&s.bookie, &1), Err(Ok(Error::NotLocked)));
}

// ---------- weekly limits ----------

#[test]
fn a_locked_wallet_pays_each_person_up_to_their_weekly_limit() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    s.lock_days(30);
    s.wallet.pay(&s.landlord, &200);
    s.wallet.pay(&s.landlord, &100);
    assert_eq!(s.wallet.try_pay(&s.landlord, &1), Err(Ok(Error::OverLimit)));
    assert_eq!(s.token.balance(&s.landlord), 300);
    assert_eq!(s.wallet.state().spent.get(s.landlord.clone()), Some(300));
    assert_eq!(s.wallet.state().week_ends, START + WEEK);
}

#[test]
fn the_limit_starts_again_each_week_of_the_lock() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    s.lock_days(30);
    s.wallet.pay(&s.landlord, &300);
    at(&s.env, START + WEEK - 1);
    assert_eq!(s.wallet.try_pay(&s.landlord, &1), Err(Ok(Error::OverLimit)));
    at(&s.env, START + WEEK);
    s.wallet.pay(&s.landlord, &300);
    assert_eq!(s.token.balance(&s.landlord), 600);
    assert_eq!(s.wallet.state().week_ends, START + 2 * WEEK);
}

#[test]
fn a_new_lock_starts_a_new_week() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    let until = s.lock_days(7);
    s.wallet.pay(&s.landlord, &300);
    at(&s.env, until);
    s.wallet.lock(&(until + 7 * DAY));
    s.wallet.pay(&s.landlord, &300);
    assert_eq!(s.token.balance(&s.landlord), 600);
}

#[test]
fn limits_do_not_apply_while_open() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    s.wallet.pay(&s.landlord, &900);
    assert_eq!(s.token.balance(&s.landlord), 900);
}

#[test]
fn while_locked_a_limit_can_go_down_but_never_up() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    s.lock_days(30);
    assert_eq!(
        s.wallet.try_set_limit(&s.landlord, &301),
        Err(Ok(Error::LimitUp))
    );
    s.wallet.set_limit(&s.landlord, &100);
    assert_eq!(
        s.wallet.try_pay(&s.landlord, &101),
        Err(Ok(Error::OverLimit))
    );
    assert_eq!(
        s.wallet.try_set_limit(&s.landlord, &300),
        Err(Ok(Error::LimitUp))
    );
    assert_eq!(s.wallet.state().safe.get(s.landlord.clone()), Some(100));
}

#[test]
fn limits_can_go_up_while_open() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    s.wallet.set_limit(&s.landlord, &500);
    assert_eq!(s.wallet.state().safe.get(s.landlord.clone()), Some(500));
    assert_eq!(
        s.wallet.try_set_limit(&s.bookie, &5),
        Err(Ok(Error::NotOnList))
    );
    assert_eq!(
        s.wallet.try_set_limit(&s.landlord, &0),
        Err(Ok(Error::BadAmount))
    );
}

#[test]
fn the_friend_can_approve_one_payment_over_a_limit() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &300);
    s.lock_days(30);
    s.wallet.pay(&s.landlord, &300);
    let id = s.wallet.ask(&s.landlord, &200);
    s.wallet.approve(&id);
    assert_eq!(s.token.balance(&s.landlord), 500);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
    assert_eq!(s.wallet.try_pay(&s.landlord, &1), Err(Ok(Error::OverLimit)));
}

/// Calls `pay` twice in one transaction, to try to beat a limit with a batch.
#[contract]
pub struct Batcher;

#[contractimpl]
impl Batcher {
    pub fn twice(env: Env, wallet: Address, to: Address, a: i128, b: i128) {
        let w = NoWalletClient::new(&env, &wallet);
        w.pay(&to, &a);
        w.pay(&to, &b);
    }
}

#[test]
fn a_batch_cannot_beat_a_limit() {
    let s = setup();
    s.env.mock_all_auths_allowing_non_root_auth();
    s.wallet.add_safe(&s.landlord, &300);
    s.lock_days(30);
    let batcher = BatcherClient::new(&s.env, &s.env.register(Batcher, ()));

    // two payments of 200 in one transaction: the second would take the week to 400
    assert!(batcher
        .try_twice(&s.wallet.address, &s.landlord, &200, &200)
        .is_err());
    assert_eq!(s.token.balance(&s.landlord), 0);
    assert_eq!(s.wallet.state().spent.get(s.landlord.clone()), Some(0));

    // within the limit a batch is fine, and it counts in full
    batcher.twice(&s.wallet.address, &s.landlord, &100, &200);
    assert_eq!(s.token.balance(&s.landlord), 300);
    assert_eq!(s.wallet.try_pay(&s.landlord, &1), Err(Ok(Error::OverLimit)));
}

// ---------- nothing else can spend for the wallet ----------

#[test]
fn nobody_can_move_the_wallets_money_with_the_token_directly() {
    let s = setup();
    s.lock_days(30);
    s.env.set_auths(&[]);
    // with no signatures, only the wallet's own code could authorise as the wallet
    assert!(s
        .token
        .try_transfer(&s.wallet.address, &s.bookie, &100)
        .is_err());
    assert!(s
        .token
        .try_approve(&s.wallet.address, &s.bookie, &1_000, &1_000)
        .is_err());
    assert_eq!(s.token.balance(&s.wallet.address), 1_000);
    assert_eq!(s.token.allowance(&s.wallet.address, &s.bookie), 0);
}

#[test]
fn a_stranger_cannot_pay_change_limits_or_answer() {
    let s = setup();
    s.wallet.add_safe(&s.landlord, &BIG);
    s.lock_days(30);
    let id = s.wallet.ask(&s.bookie, &100);
    s.env.set_auths(&[]);
    assert!(s.wallet.try_pay(&s.landlord, &1).is_err());
    assert!(s.wallet.try_approve(&id).is_err());
    assert!(s.wallet.try_set_limit(&s.landlord, &1).is_err());
    assert_eq!(s.token.balance(&s.bookie), 0);
    assert_eq!(s.token.balance(&s.landlord), 0);
}

// ---------- randomised: thousands of random actions ----------

/// A small, repeatable random number generator (xorshift), so a failure can be replayed.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
    fn below(&mut self, n: u64) -> u64 {
        self.next() % n
    }
}

/// What the wallet should allow, worked out independently of the contract.
#[derive(Default)]
struct Model {
    locked_from: u64,
    locked_until: u64,
    limits: std::collections::BTreeMap<usize, i128>,
    /// paid per (person, lock start, week of the lock)
    spent: std::collections::BTreeMap<(usize, u64, u64), i128>,
    /// (person, amount, created, still open)
    requests: std::vec::Vec<(usize, i128, u64, bool)>,
}

#[test]
fn random_actions_never_break_the_rules() {
    for seed in 1..=8u64 {
        random_run(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15), 1_500);
    }
}

fn random_run(seed: u64, steps: usize) {
    let s = setup();
    s.env.cost_estimate().budget().reset_unlimited();
    let mut rng = Rng(seed);
    let mut m = Model::default();
    // six people, then the owner and the friend, who must never be paid while locked either
    let all: std::vec::Vec<Address> = (0..6)
        .map(|_| Address::generate(&s.env))
        .chain([s.owner.clone(), s.friend.clone()])
        .collect();
    let people = 6u64;
    // how often each kind of case came up, so the test can't pass by never reaching them
    let (mut paid_locked, mut refused_locked, mut approved) = (0, 0, 0);
    StellarAssetClient::new(&s.env, &s.token.address).mint(&s.wallet.address, &1_000_000);

    for step in 0..steps {
        let now = s.now();
        let locked = now < m.locked_until;
        let week = if locked {
            (now - m.locked_from) / WEEK
        } else {
            0
        };
        let before: std::vec::Vec<i128> = all.iter().map(|a| s.token.balance(a)).collect();
        let wallet_before = s.token.balance(&s.wallet.address);
        // who may receive money in this step, and how much
        let mut allowed: Option<(usize, i128)> = None;

        match rng.below(10) {
            0 => at(&s.env, now + rng.below(3 * DAY)),
            1..=3 => {
                let who = rng.below(all.len() as u64) as usize;
                let amount = 1 + rng.below(400) as i128;
                let within = !locked
                    || m.limits.get(&who).is_some_and(|limit| {
                        m.spent
                            .get(&(who, m.locked_from, week))
                            .copied()
                            .unwrap_or(0)
                            + amount
                            <= *limit
                    });
                let ok = within && amount <= wallet_before;
                let r = s.wallet.try_pay(&all[who], &amount);
                assert_eq!(r.is_ok(), ok, "seed {seed} step {step}: pay {who} {amount}");
                if ok {
                    allowed = Some((who, amount));
                    if locked {
                        paid_locked += 1;
                        *m.spent.entry((who, m.locked_from, week)).or_default() += amount;
                    }
                } else if locked {
                    refused_locked += 1;
                }
            }
            4 => {
                let who = rng.below(all.len() as u64) as usize;
                let amount = 1 + rng.below(400) as i128;
                let r = s.wallet.try_ask(&all[who], &amount);
                assert_eq!(r.is_ok(), locked, "seed {seed} step {step}: ask");
                if let Ok(Ok(id)) = r {
                    assert_eq!(id as usize, m.requests.len());
                    m.requests.push((who, amount, now, true));
                }
            }
            5 => {
                if !m.requests.is_empty() {
                    // half the time the newest request, half the time any (often too old)
                    let id = if rng.below(2) == 0 {
                        m.requests.len() - 1
                    } else {
                        rng.below(m.requests.len() as u64) as usize
                    };
                    let (who, amount, created, open) = m.requests[id];
                    let ok = open && now <= created + REQUEST_TTL && amount <= wallet_before;
                    let r = s.wallet.try_approve(&(id as u32));
                    assert_eq!(r.is_ok(), ok, "seed {seed} step {step}: approve {id}");
                    if ok {
                        approved += 1;
                        allowed = Some((who, amount));
                        m.requests[id].3 = false;
                    }
                }
            }
            6 => {
                if !m.requests.is_empty() {
                    let id = rng.below(m.requests.len() as u64) as usize;
                    let r = s.wallet.try_decline(&(id as u32));
                    assert_eq!(
                        r.is_ok(),
                        m.requests[id].3,
                        "seed {seed} step {step}: decline"
                    );
                    m.requests[id].3 = false;
                }
            }
            7 => {
                let who = rng.below(people) as usize;
                let limit = 1 + rng.below(600) as i128;
                let ok = m
                    .limits
                    .get(&who)
                    .is_some_and(|current| !locked || limit <= *current);
                let r = s.wallet.try_set_limit(&all[who], &limit);
                assert_eq!(r.is_ok(), ok, "seed {seed} step {step}: set_limit");
                if ok {
                    m.limits.insert(who, limit);
                }
            }
            8 => {
                // adding while locked is signed by the friend here, as the contract requires
                let who = rng.below(people) as usize;
                if rng.below(2) == 0 {
                    let limit = 1 + rng.below(600) as i128;
                    s.wallet.add_safe(&all[who], &limit);
                    m.limits.insert(who, limit);
                } else {
                    s.wallet.remove_safe(&all[who]);
                    m.limits.remove(&who);
                }
            }
            _ => {
                // a lock of a random length, sometimes too short, too long or shorter than now
                let until = now + rng.below(100 * DAY);
                let ok =
                    until >= now + MIN_LOCK && until <= now + MAX_LOCK && until >= m.locked_until;
                let r = s.wallet.try_lock(&until);
                assert_eq!(r.is_ok(), ok, "seed {seed} step {step}: lock");
                if ok {
                    if now >= m.locked_until {
                        m.locked_from = now;
                    }
                    m.locked_until = until;
                }
            }
        }

        // the money check: only the allowed person gained, by exactly the allowed amount
        for (i, (b, a)) in before
            .iter()
            .zip(all.iter().map(|x| s.token.balance(x)))
            .enumerate()
        {
            let expected = match allowed {
                Some((who, amount)) if who == i => b + amount,
                _ => *b,
            };
            assert_eq!(a, expected, "seed {seed} step {step}: person {i}'s balance");
        }
        let paid = allowed.map(|(_, a)| a).unwrap_or(0);
        assert_eq!(s.token.balance(&s.wallet.address), wallet_before - paid);
    }
    std::println!(
        "seed {seed}: {paid_locked} paid while locked, {refused_locked} refused, {approved} approved by the friend"
    );
    assert!(paid_locked > 20 && refused_locked > 20 && approved > 10);
}
