#![no_std]
//! An attack helper for the proof command, not part of n.wallet.
//!
//! It makes several payments from an n.wallet in ONE transaction, signed by the owner,
//! to check that a batch can't beat a weekly limit.

use soroban_sdk::{contract, contractclient, contractimpl, Address, Env, Vec};

#[contractclient(name = "WalletClient")]
#[allow(dead_code)]
trait Wallet {
    fn pay(env: Env, to: Address, amount: i128);
}

#[contract]
pub struct Batcher;

#[contractimpl]
impl Batcher {
    /// Pays `to` each amount in turn, from `wallet`, in one transaction.
    pub fn pay_many(env: Env, owner: Address, wallet: Address, to: Address, amounts: Vec<i128>) {
        owner.require_auth();
        let w = WalletClient::new(&env, &wallet);
        for amount in amounts.iter() {
            w.pay(&to, &amount);
        }
    }
}
