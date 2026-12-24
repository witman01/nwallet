#![no_std]
//! Test dollars for the n.wallet demo on testnet. A plain SEP-41 token,
//! plus `claim`: anyone can take up to 500 test dollars per call. Worthless by design.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, Env, MuxedAddress,
    String,
};

/// SEP-41 transfer event: topics ["transfer", from, to], data amount.
#[contractevent(data_format = "single-value")]
pub struct Transfer {
    #[topic]
    pub from: Address,
    #[topic]
    pub to: Address,
    pub amount: i128,
}

/// SEP-41 mint event: topics ["mint", to], data amount.
#[contractevent(data_format = "single-value")]
pub struct Mint {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

pub const DECIMALS: u32 = 7;
pub const UNIT: i128 = 10_000_000;
pub const MAX_CLAIM: i128 = 500 * UNIT;

const DAY: u32 = 17_280;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    BadAmount = 1,
    NotEnough = 2,
    NotAllowed = 3,
    Expired = 4,
}

#[contracttype]
enum Key {
    Balance(Address),
    Allowance(Address, Address),
}

#[contracttype]
#[derive(Clone)]
struct Allowance {
    amount: i128,
    expires: u32,
}

#[contract]
pub struct TestDollar;

fn balance_of(env: &Env, id: &Address) -> i128 {
    let key = Key::Balance(id.clone());
    let b = env.storage().persistent().get(&key).unwrap_or(0);
    if b > 0 {
        env.storage()
            .persistent()
            .extend_ttl(&key, 30 * DAY, 120 * DAY);
    }
    b
}

fn set_balance(env: &Env, id: &Address, amount: i128) {
    let key = Key::Balance(id.clone());
    env.storage().persistent().set(&key, &amount);
    env.storage()
        .persistent()
        .extend_ttl(&key, 30 * DAY, 120 * DAY);
}

fn move_funds(env: &Env, from: &Address, to: &Address, amount: i128) -> Result<(), Error> {
    if amount < 0 {
        return Err(Error::BadAmount);
    }
    let have = balance_of(env, from);
    if have < amount {
        return Err(Error::NotEnough);
    }
    set_balance(env, from, have - amount);
    set_balance(env, to, balance_of(env, to) + amount);
    Ok(())
}

fn spend_allowance(
    env: &Env,
    from: &Address,
    spender: &Address,
    amount: i128,
) -> Result<(), Error> {
    let key = Key::Allowance(from.clone(), spender.clone());
    let a: Allowance = env
        .storage()
        .temporary()
        .get(&key)
        .ok_or(Error::NotAllowed)?;
    if a.expires < env.ledger().sequence() {
        return Err(Error::Expired);
    }
    if a.amount < amount {
        return Err(Error::NotAllowed);
    }
    env.storage().temporary().set(
        &key,
        &Allowance {
            amount: a.amount - amount,
            expires: a.expires,
        },
    );
    Ok(())
}

#[contractimpl]
impl TestDollar {
    /// Gives `to` up to 500 test dollars. Anyone can call it, for any address,
    /// so a wallet contract can be topped up in one step. Testnet only, no value.
    pub fn claim(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        if amount <= 0 || amount > MAX_CLAIM {
            return Err(Error::BadAmount);
        }
        set_balance(&env, &to, balance_of(&env, &to) + amount);
        Mint { to, amount }.publish(&env);
        Ok(())
    }

    pub fn balance(env: Env, id: Address) -> i128 {
        balance_of(&env, &id)
    }

    pub fn transfer(env: Env, from: Address, to: MuxedAddress, amount: i128) -> Result<(), Error> {
        from.require_auth();
        move_funds(&env, &from, &to.address(), amount)?;
        Transfer {
            from,
            to: to.address(),
            amount,
        }
        .publish(&env);
        Ok(())
    }

    pub fn transfer_from(
        env: Env,
        spender: Address,
        from: Address,
        to: Address,
        amount: i128,
    ) -> Result<(), Error> {
        spender.require_auth();
        spend_allowance(&env, &from, &spender, amount)?;
        move_funds(&env, &from, &to, amount)?;
        Transfer { from, to, amount }.publish(&env);
        Ok(())
    }

    pub fn approve(
        env: Env,
        from: Address,
        spender: Address,
        amount: i128,
        expiration_ledger: u32,
    ) -> Result<(), Error> {
        from.require_auth();
        if amount < 0 {
            return Err(Error::BadAmount);
        }
        let key = Key::Allowance(from, spender);
        env.storage().temporary().set(
            &key,
            &Allowance {
                amount,
                expires: expiration_ledger,
            },
        );
        let live = expiration_ledger.saturating_sub(env.ledger().sequence());
        if live > 0 {
            env.storage().temporary().extend_ttl(&key, live, live);
        }
        Ok(())
    }

    pub fn allowance(env: Env, from: Address, spender: Address) -> i128 {
        let a: Option<Allowance> = env
            .storage()
            .temporary()
            .get(&Key::Allowance(from, spender));
        match a {
            Some(a) if a.expires >= env.ledger().sequence() => a.amount,
            _ => 0,
        }
    }

    pub fn burn(env: Env, from: Address, amount: i128) -> Result<(), Error> {
        from.require_auth();
        Self::burn_inner(&env, &from, amount)
    }

    pub fn burn_from(env: Env, spender: Address, from: Address, amount: i128) -> Result<(), Error> {
        spender.require_auth();
        spend_allowance(&env, &from, &spender, amount)?;
        Self::burn_inner(&env, &from, amount)
    }

    pub fn decimals(_env: Env) -> u32 {
        DECIMALS
    }

    pub fn name(env: Env) -> String {
        // The old name is kept: it matches the token already deployed on testnet.
        String::from_str(&env, "no.wallet test dollar")
    }

    pub fn symbol(env: Env) -> String {
        String::from_str(&env, "TUSD")
    }
}

impl TestDollar {
    fn burn_inner(env: &Env, from: &Address, amount: i128) -> Result<(), Error> {
        let have = balance_of(env, from);
        if amount < 0 || have < amount {
            return Err(Error::NotEnough);
        }
        set_balance(env, from, have - amount);
        Ok(())
    }
}

#[cfg(test)]
mod test {
    extern crate std;
    use super::*;
    use soroban_sdk::testutils::Address as _;

    #[test]
    fn claim_transfer_and_limits() {
        let env = Env::default();
        env.mock_all_auths();
        let id = env.register(TestDollar, ());
        let t = TestDollarClient::new(&env, &id);
        let a = Address::generate(&env);
        let b = Address::generate(&env);

        t.claim(&a, &MAX_CLAIM);
        assert_eq!(t.balance(&a), MAX_CLAIM);
        assert_eq!(t.try_claim(&a, &(MAX_CLAIM + 1)), Err(Ok(Error::BadAmount)));
        assert_eq!(t.try_claim(&a, &0), Err(Ok(Error::BadAmount)));

        t.transfer(&a, MuxedAddress::from(b.clone()), &UNIT);
        assert_eq!(t.balance(&b), UNIT);
        assert_eq!(
            t.try_transfer(&b, MuxedAddress::from(a.clone()), &(UNIT + 1)),
            Err(Ok(Error::NotEnough))
        );

        t.approve(&a, &b, &UNIT, &1000);
        t.transfer_from(&b, &a, &b, &UNIT);
        assert_eq!(t.balance(&b), 2 * UNIT);
        assert_eq!(
            t.try_transfer_from(&b, &a, &b, &1),
            Err(Ok(Error::NotAllowed))
        );
        assert_eq!(t.decimals(), 7);
    }
}
