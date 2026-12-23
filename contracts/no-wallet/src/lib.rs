#![no_std]
//! no.wallet: a wallet that says no when you can't.
//!
//! The owner keeps money in this contract and can lock it for 7, 30 or 90 days.
//! While it is locked, money can only go to addresses on the owner's safe list.
//! Anything else needs the owner's friend to approve that one payment.
//!
//! Nobody can shorten a lock, change the friend during a lock, or add to the
//! safe list during a lock without the friend. There is no admin and no upgrade.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env, Map,
};

pub const DAY: u64 = 86_400;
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
    /// A lock must be 7, 30 or 90 days.
    BadDays = 3,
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
    pub locked_until: u64,
    pub now: u64,
    pub safe: Map<Address, bool>,
    pub next_request: u32,
}

#[contracttype]
enum Key {
    Owner,
    Friend,
    Token,
    LockedUntil,
    Safe,
    NextRequest,
    Request(u32),
}

#[contractevent(topics = ["locked"])]
pub struct LockedEvent {
    pub until: u64,
    pub days: u32,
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

fn is_locked(env: &Env) -> bool {
    env.ledger().timestamp() < locked_until(env)
}

fn safe(env: &Env) -> Map<Address, bool> {
    env.storage()
        .instance()
        .get(&Key::Safe)
        .unwrap_or(Map::new(env))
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
    pub fn __constructor(env: Env, owner: Address, friend: Address, token: Address) {
        if friend == owner || friend == env.current_contract_address() {
            soroban_sdk::panic_with_error!(&env, Error::BadFriend);
        }
        let s = env.storage().instance();
        s.set(&Key::Owner, &owner);
        s.set(&Key::Friend, &friend);
        s.set(&Key::Token, &token);
        s.set(&Key::LockedUntil, &0u64);
        s.set(&Key::Safe, &Map::<Address, bool>::new(&env));
        s.set(&Key::NextRequest, &0u32);
        bump(&env);
    }

    /// Everything the app needs to draw the home screen, in one read.
    pub fn state(env: Env) -> State {
        let token_addr = token(&env);
        State {
            owner: owner(&env),
            friend: friend(&env),
            balance: token::TokenClient::new(&env, &token_addr)
                .balance(&env.current_contract_address()),
            token: token_addr,
            locked_until: locked_until(&env),
            now: env.ledger().timestamp(),
            safe: safe(&env),
            next_request: env.storage().instance().get(&Key::NextRequest).unwrap_or(0),
        }
    }

    pub fn is_locked(env: Env) -> bool {
        is_locked(&env)
    }

    pub fn request(env: Env, id: u32) -> Result<Request, Error> {
        load_request(&env, id)
    }

    /// Adds someone the owner always pays (rent, school fees, family).
    /// During a lock this also needs the friend, so the list can't be used as a way out.
    pub fn add_safe(env: Env, payee: Address) -> Result<(), Error> {
        owner(&env).require_auth();
        if is_locked(&env) {
            friend(&env).require_auth();
        }
        if payee == env.current_contract_address() {
            return Err(Error::BadPayee);
        }
        let mut list = safe(&env);
        list.set(payee.clone(), true);
        env.storage().instance().set(&Key::Safe, &list);
        bump(&env);
        SafeAddedEvent { payee }.publish(&env);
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

    /// Locks the wallet for 7, 30 or 90 days from now. A lock can be made longer, never shorter.
    pub fn lock(env: Env, days: u32) -> Result<u64, Error> {
        owner(&env).require_auth();
        if !matches!(days, 7 | 30 | 90) {
            return Err(Error::BadDays);
        }
        let wanted = env.ledger().timestamp() + days as u64 * DAY;
        let until = wanted.max(locked_until(&env));
        env.storage().instance().set(&Key::LockedUntil, &until);
        bump(&env);
        LockedEvent { until, days }.publish(&env);
        Ok(until)
    }

    /// Pays from the wallet. While locked, only people on the safe list can be paid.
    pub fn pay(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        owner(&env).require_auth();
        check_payee(&env, &to, amount)?;
        if is_locked(&env) && !safe(&env).contains_key(to.clone()) {
            return Err(Error::NotOnList);
        }
        transfer(&env, &to, amount);
        bump(&env);
        PaidEvent { to, amount }.publish(&env);
        Ok(())
    }

    /// While locked, asks the friend to approve one payment to someone off the list.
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

    /// The friend approves one request. The money goes straight to the payee, never to the friend.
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
