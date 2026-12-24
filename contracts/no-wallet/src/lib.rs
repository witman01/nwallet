#![no_std]
//! n.wallet: a wallet that says no when you can't.
//!
//! The owner keeps money in this contract and can lock it for 7, 30 or 90 days.
//! While it is locked, money can only go to people on the owner's safe list, and to each
//! of them only up to a weekly limit. Anything else needs the owner's friend to approve
//! that one payment.
//!
//! Nobody can shorten a lock, raise a limit or change the friend during a lock, or add to
//! the safe list during a lock without the friend. There is no admin and no upgrade.
//!
//! The money sits in this contract, and the only ways out are `pay` and the friend's
//! `approve`. The wallet is not a custom account (no `__check_auth`), so nothing else can
//! spend for it: a token `approve` or `transfer` from the wallet's address fails, because only
//! this contract's own code can authorise as the wallet. Every payment adds to the payee's
//! weekly total in storage, so several payments in one transaction can't beat a limit.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env, Map,
};

pub const DAY: u64 = 86_400;
pub const WEEK: u64 = 7 * DAY;
/// The longest lock: 90 days, plus the hours up to 9 in the morning on the last day.
pub const MAX_LOCK: u64 = 91 * DAY;
/// The shortest lock: a 7-day lock ending at 9 in the morning can be a little under 7 days away.
pub const MIN_LOCK: u64 = 6 * DAY;
/// Demo wallets (testnet only) can also lock for a few minutes, to see the end of a lock.
pub const MIN_DEMO_LOCK: u64 = 60;
/// A request the friend hasn't answered expires after this long.
pub const REQUEST_TTL: u64 = DAY;

const LEDGERS_PER_DAY: u32 = 17_280;
const BUMP_THRESHOLD: u32 = 30 * LEDGERS_PER_DAY;
const BUMP_TO: u32 = 120 * LEDGERS_PER_DAY;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The wallet is locked, so this can't be done now.
    Locked = 1,
    /// The wallet is locked and the payee isn't on the safe list.
    NotOnList = 2,
    /// A lock must end between 6 and 91 days from now (a minute, for demo wallets).
    BadLength = 3,
    /// Amounts must be above zero.
    BadAmount = 4,
    /// There is no request with that number.
    NoRequest = 5,
    /// The request was already approved, declined or cancelled.
    NotPending = 6,
    /// The request is older than a day.
    Expired = 7,
    /// The friend can't be the owner or the wallet itself.
    BadFriend = 8,
    /// The wallet isn't locked, so the owner can pay directly.
    NotLocked = 9,
    /// The wallet can't pay itself.
    BadPayee = 10,
    /// This payment would take the payee over their weekly limit.
    OverLimit = 11,
    /// While locked, a limit can be lowered but never raised.
    LimitUp = 12,
    /// A lock can be made longer, never shorter.
    Shorter = 13,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Pending = 0,
    Approved = 1,
    Declined = 2,
    Cancelled = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Request {
    pub to: Address,
    pub amount: i128,
    pub created: u64,
    pub status: Status,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct State {
    pub owner: Address,
    pub friend: Address,
    pub token: Address,
    pub balance: i128,
    pub locked_from: u64,
    pub locked_until: u64,
    pub now: u64,
    pub demo: bool,
    /// Each safe-list person and their weekly limit.
    pub safe: Map<Address, i128>,
    /// What each safe-list person has been paid this week of the lock.
    pub spent: Map<Address, i128>,
    /// When this week of the lock ends and the totals start again (0 when open).
    pub week_ends: u64,
    pub next_request: u32,
}

/// Paid so far to one person in one week of one lock.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Spend {
    pub lock: u64,
    pub week: u64,
    pub amount: i128,
}

#[contracttype]
enum Key {
    Owner,
    Friend,
    Token,
    LockedUntil,
    LockedFrom,
    Demo,
    Safe,
    NextRequest,
    Request(u32),
    Spent(Address),
}

#[contractevent(topics = ["locked"])]
pub struct LockedEvent {
    pub from: u64,
    pub until: u64,
}

#[contractevent(topics = ["paid"])]
pub struct PaidEvent {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent(topics = ["safe_added"])]
pub struct SafeAddedEvent {
    #[topic]
    pub payee: Address,
    pub limit: i128,
}

#[contractevent(topics = ["limit_set"])]
pub struct LimitSetEvent {
    #[topic]
    pub payee: Address,
    pub limit: i128,
}

#[contractevent(topics = ["safe_removed"])]
pub struct SafeRemovedEvent {
    #[topic]
    pub payee: Address,
}

#[contractevent(topics = ["requested"])]
pub struct RequestedEvent {
    #[topic]
    pub id: u32,
    pub to: Address,
    pub amount: i128,
}

#[contractevent(topics = ["answered"])]
pub struct AnsweredEvent {
    #[topic]
    pub id: u32,
    pub status: Status,
}

#[contractevent(topics = ["friend_changed"])]
pub struct FriendChangedEvent {
    pub friend: Address,
}

#[contract]
pub struct NoWallet;

fn bump(env: &Env) {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

fn owner(env: &Env) -> Address {
    env.storage().instance().get(&Key::Owner).unwrap()
}

fn friend(env: &Env) -> Address {
    env.storage().instance().get(&Key::Friend).unwrap()
}

fn token(env: &Env) -> Address {
    env.storage().instance().get(&Key::Token).unwrap()
}

fn locked_until(env: &Env) -> u64 {
    env.storage().instance().get(&Key::LockedUntil).unwrap_or(0)
}

fn locked_from(env: &Env) -> u64 {
    env.storage().instance().get(&Key::LockedFrom).unwrap_or(0)
}

fn is_locked(env: &Env) -> bool {
    env.ledger().timestamp() < locked_until(env)
}

fn safe(env: &Env) -> Map<Address, i128> {
    env.storage()
        .instance()
        .get(&Key::Safe)
        .unwrap_or(Map::new(env))
}

/// Which week of the current lock it is: 0 for the first 7 days, and so on.
fn week(env: &Env) -> u64 {
    (env.ledger().timestamp() - locked_from(env)) / WEEK
}

/// Paid to `to` so far this week of the current lock.
fn spent(env: &Env, to: &Address) -> i128 {
    let spend: Option<Spend> = env.storage().persistent().get(&Key::Spent(to.clone()));
    match spend {
        Some(s) if s.lock == locked_from(env) && s.week == week(env) => s.amount,
        _ => 0,
    }
}

fn add_spent(env: &Env, to: &Address, amount: i128) {
    let key = Key::Spent(to.clone());
    let spend = Spend {
        lock: locked_from(env),
        week: week(env),
        amount: spent(env, to) + amount,
    };
    env.storage().persistent().set(&key, &spend);
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
}

fn transfer(env: &Env, to: &Address, amount: i128) {
    token::TokenClient::new(env, &token(env)).transfer(
        &env.current_contract_address(),
        to,
        &amount,
    );
}

fn check_payee(env: &Env, to: &Address, amount: i128) -> Result<(), Error> {
    if amount <= 0 {
        return Err(Error::BadAmount);
    }
    if *to == env.current_contract_address() {
        return Err(Error::BadPayee);
    }
    Ok(())
}

fn load_request(env: &Env, id: u32) -> Result<Request, Error> {
    env.storage()
        .persistent()
        .get(&Key::Request(id))
        .ok_or(Error::NoRequest)
}

fn save_request(env: &Env, id: u32, request: &Request) {
    let key = Key::Request(id);
    env.storage().persistent().set(&key, request);
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
}

#[contractimpl]
impl NoWallet {
    /// Sets up the wallet. `token` is the asset the wallet holds, for example USDC.
    /// `demo` allows locks of a few minutes as well, for trying it out on testnet.
    pub fn __constructor(env: Env, owner: Address, friend: Address, token: Address, demo: bool) {
        if friend == owner || friend == env.current_contract_address() {
            soroban_sdk::panic_with_error!(&env, Error::BadFriend);
        }
        let s = env.storage().instance();
        s.set(&Key::Owner, &owner);
        s.set(&Key::Friend, &friend);
        s.set(&Key::Token, &token);
        s.set(&Key::LockedUntil, &0u64);
        s.set(&Key::LockedFrom, &0u64);
        s.set(&Key::Demo, &demo);
        s.set(&Key::Safe, &Map::<Address, i128>::new(&env));
        s.set(&Key::NextRequest, &0u32);
        bump(&env);
    }

    /// Everything the app needs to draw the home screen, in one read.
    pub fn state(env: Env) -> State {
        let token_addr = token(&env);
        let list = safe(&env);
        let locked = is_locked(&env);
        let mut paid = Map::new(&env);
        if locked {
            for (payee, _) in list.iter() {
                paid.set(payee.clone(), spent(&env, &payee));
            }
        }
        State {
            owner: owner(&env),
            friend: friend(&env),
            balance: token::TokenClient::new(&env, &token_addr)
                .balance(&env.current_contract_address()),
            token: token_addr,
            locked_from: locked_from(&env),
            locked_until: locked_until(&env),
            now: env.ledger().timestamp(),
            demo: env.storage().instance().get(&Key::Demo).unwrap_or(false),
            safe: list,
            spent: paid,
            week_ends: if locked {
                (locked_from(&env) + (week(&env) + 1) * WEEK).min(locked_until(&env))
            } else {
                0
            },
            next_request: env.storage().instance().get(&Key::NextRequest).unwrap_or(0),
        }
    }

    pub fn is_locked(env: Env) -> bool {
        is_locked(&env)
    }

    pub fn request(env: Env, id: u32) -> Result<Request, Error> {
        load_request(&env, id)
    }

    /// Adds someone the owner always pays (rent, school fees, family), with a weekly limit.
    /// During a lock this also needs the friend, so the list can't be used as a way out.
    pub fn add_safe(env: Env, payee: Address, limit: i128) -> Result<(), Error> {
        owner(&env).require_auth();
        if is_locked(&env) {
            friend(&env).require_auth();
        }
        if payee == env.current_contract_address() {
            return Err(Error::BadPayee);
        }
        if limit <= 0 {
            return Err(Error::BadAmount);
        }
        let mut list = safe(&env);
        list.set(payee.clone(), limit);
        env.storage().instance().set(&Key::Safe, &list);
        bump(&env);
        SafeAddedEvent { payee, limit }.publish(&env);
        Ok(())
    }

    /// Changes a safe-list person's weekly limit. While locked it can only go down.
    pub fn set_limit(env: Env, payee: Address, limit: i128) -> Result<(), Error> {
        owner(&env).require_auth();
        if limit <= 0 {
            return Err(Error::BadAmount);
        }
        let mut list = safe(&env);
        let current = list.get(payee.clone()).ok_or(Error::NotOnList)?;
        if is_locked(&env) && limit > current {
            return Err(Error::LimitUp);
        }
        list.set(payee.clone(), limit);
        env.storage().instance().set(&Key::Safe, &list);
        bump(&env);
        LimitSetEvent { payee, limit }.publish(&env);
        Ok(())
    }

    /// Removing from the safe list only makes the wallet stricter, so it is always allowed.
    pub fn remove_safe(env: Env, payee: Address) -> Result<(), Error> {
        owner(&env).require_auth();
        let mut list = safe(&env);
        list.remove(payee.clone());
        env.storage().instance().set(&Key::Safe, &list);
        bump(&env);
        SafeRemovedEvent { payee }.publish(&env);
        Ok(())
    }

    /// Choosing a new friend is only possible while the wallet is open.
    pub fn set_friend(env: Env, new_friend: Address) -> Result<(), Error> {
        owner(&env).require_auth();
        if is_locked(&env) {
            return Err(Error::Locked);
        }
        if new_friend == owner(&env) || new_friend == env.current_contract_address() {
            return Err(Error::BadFriend);
        }
        env.storage().instance().set(&Key::Friend, &new_friend);
        bump(&env);
        FriendChangedEvent { friend: new_friend }.publish(&env);
        Ok(())
    }

    /// Locks the wallet until `until` (a Unix time). The app picks 9 in the morning, local
    /// time, on the last day of a 7, 30 or 90 day lock. A lock can be made longer, never shorter.
    pub fn lock(env: Env, until: u64) -> Result<u64, Error> {
        owner(&env).require_auth();
        let now = env.ledger().timestamp();
        let demo: bool = env.storage().instance().get(&Key::Demo).unwrap_or(false);
        let shortest = if demo { MIN_DEMO_LOCK } else { MIN_LOCK };
        if until < now + shortest || until > now + MAX_LOCK {
            return Err(Error::BadLength);
        }
        let current = locked_until(&env);
        if until < current {
            return Err(Error::Shorter);
        }
        // A new lock starts its weeks now; making a running lock longer keeps its weeks.
        if now >= current {
            env.storage().instance().set(&Key::LockedFrom, &now);
        }
        env.storage().instance().set(&Key::LockedUntil, &until);
        bump(&env);
        LockedEvent {
            from: locked_from(&env),
            until,
        }
        .publish(&env);
        Ok(until)
    }

    /// Pays from the wallet. While locked, only people on the safe list can be paid,
    /// and each only up to their weekly limit.
    pub fn pay(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        owner(&env).require_auth();
        check_payee(&env, &to, amount)?;
        if is_locked(&env) {
            let limit = safe(&env).get(to.clone()).ok_or(Error::NotOnList)?;
            if spent(&env, &to) + amount > limit {
                return Err(Error::OverLimit);
            }
            add_spent(&env, &to, amount);
        }
        transfer(&env, &to, amount);
        bump(&env);
        PaidEvent { to, amount }.publish(&env);
        Ok(())
    }

    /// While locked, asks the friend to approve one payment: to someone off the list, or over a limit.
    pub fn ask(env: Env, to: Address, amount: i128) -> Result<u32, Error> {
        owner(&env).require_auth();
        check_payee(&env, &to, amount)?;
        if !is_locked(&env) {
            return Err(Error::NotLocked);
        }
        let id: u32 = env.storage().instance().get(&Key::NextRequest).unwrap_or(0);
        let request = Request {
            to: to.clone(),
            amount,
            created: env.ledger().timestamp(),
            status: Status::Pending,
        };
        save_request(&env, id, &request);
        env.storage().instance().set(&Key::NextRequest, &(id + 1));
        bump(&env);
        RequestedEvent { id, to, amount }.publish(&env);
        Ok(id)
    }

    /// The friend approves one request: one payee, one amount, one payment, within a day.
    /// The money goes straight to the payee, never to the friend.
    pub fn approve(env: Env, id: u32) -> Result<(), Error> {
        friend(&env).require_auth();
        let mut request = load_request(&env, id)?;
        if request.status != Status::Pending {
            return Err(Error::NotPending);
        }
        if env.ledger().timestamp() > request.created + REQUEST_TTL {
            return Err(Error::Expired);
        }
        transfer(&env, &request.to, request.amount);
        request.status = Status::Approved;
        save_request(&env, id, &request);
        bump(&env);
        PaidEvent {
            to: request.to.clone(),
            amount: request.amount,
        }
        .publish(&env);
        AnsweredEvent {
            id,
            status: Status::Approved,
        }
        .publish(&env);
        Ok(())
    }

    pub fn decline(env: Env, id: u32) -> Result<(), Error> {
        friend(&env).require_auth();
        Self::close(&env, id, Status::Declined)
    }

    pub fn cancel(env: Env, id: u32) -> Result<(), Error> {
        owner(&env).require_auth();
        Self::close(&env, id, Status::Cancelled)
    }
}

impl NoWallet {
    fn close(env: &Env, id: u32, status: Status) -> Result<(), Error> {
        let mut request = load_request(env, id)?;
        if request.status != Status::Pending {
            return Err(Error::NotPending);
        }
        request.status = status;
        save_request(env, id, &request);
        bump(env);
        AnsweredEvent { id, status }.publish(env);
        Ok(())
    }
}

#[cfg(test)]
mod test;
