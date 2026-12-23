extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, AuthorizedFunction, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Env, IntoVal, Symbol,
};

const START: u64 = 1_800_000_000;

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
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| l.timestamp = START);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let owner = Address::generate(&env);
    let friend = Address::generate(&env);
    let id = env.register(NoWallet, (owner.clone(), friend.clone(), sac.address()));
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

fn at(env: &Env, t: u64) {
    env.ledger().with_mut(|l| l.timestamp = t);
}

/// The addresses that had to sign the most recent call.
fn signers(env: &Env) -> std::vec::Vec<Address> {
    env.auths().into_iter().map(|(a, _)| a).collect()
}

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
    s.wallet.lock(&30);
    assert_eq!(s.wallet.try_pay(&s.bookie, &100), Err(Ok(Error::NotOnList)));
    assert_eq!(s.token.balance(&s.bookie), 0);
    assert_eq!(s.wallet.state().balance, 1_000);
}

#[test]
fn locked_wallet_still_pays_the_safe_list() {
    let s = setup();
    s.wallet.add_safe(&s.landlord);
    s.wallet.lock(&30);
    s.wallet.pay(&s.landlord, &400);
    assert_eq!(s.token.balance(&s.landlord), 400);
}

#[test]
fn owner_cannot_pay_themselves_out_during_a_lock() {
    let s = setup();
    s.wallet.lock(&7);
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
fn only_7_30_or_90_days() {
    let s = setup();
    for days in [0u32, 1, 6, 8, 31, 89, 91, 365, u32::MAX] {
        assert_eq!(s.wallet.try_lock(&days), Err(Ok(Error::BadDays)));
    }
    assert!(!s.wallet.is_locked());
    for days in [7u32, 30, 90] {
        assert!(s.wallet.try_lock(&days).is_ok());
    }
}

#[test]
fn lock_ends_exactly_on_time() {
    let s = setup();
    let until = s.wallet.lock(&7);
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
    let long = s.wallet.lock(&90);
    let after_short = s.wallet.lock(&7);
    assert_eq!(after_short, long);
    assert_eq!(s.wallet.state().locked_until, long);

    at(&s.env, START + 80 * DAY);
    let extended = s.wallet.lock(&30);
    assert_eq!(extended, START + 110 * DAY);
}

#[test]
fn friend_cannot_be_swapped_during_a_lock() {
    let s = setup();
    let accomplice = Address::generate(&s.env);
    s.wallet.lock(&30);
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
    env.register(NoWallet, (owner.clone(), owner, token));
}

#[test]
fn adding_to_the_list_during_a_lock_needs_the_friend() {
    let s = setup();
    s.wallet.add_safe(&s.landlord);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.owner));

    s.wallet.lock(&30);
    s.wallet.add_safe(&s.bookie);
    let who = signers(&s.env);
    assert!(who.contains(&s.owner));
    assert!(who.contains(&s.friend));
}

#[test]
fn adding_during_a_lock_fails_without_the_friend() {
    let s = setup();
    s.wallet.lock(&30);
    s.env.set_auths(&[]);
    s.env.mock_auths(&[soroban_sdk::testutils::MockAuth {
        address: &s.owner,
        invoke: &soroban_sdk::testutils::MockAuthInvoke {
            contract: &s.wallet.address,
            fn_name: "add_safe",
            args: (s.bookie.clone(),).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    assert!(s.wallet.try_add_safe(&s.bookie).is_err());
    assert!(!s.wallet.state().safe.contains_key(s.bookie.clone()));
}

#[test]
fn removing_from_the_list_is_always_allowed() {
    let s = setup();
    s.wallet.add_safe(&s.landlord);
    s.wallet.lock(&30);
    s.wallet.remove_safe(&s.landlord);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.owner));
    assert_eq!(s.wallet.try_pay(&s.landlord, &1), Err(Ok(Error::NotOnList)));
}

#[test]
fn friend_approves_one_payment_and_the_money_goes_to_the_payee() {
    let s = setup();
    s.wallet.lock(&30);
    let id = s.wallet.ask(&s.landlord, &250);
    assert_eq!(s.wallet.request(&id).status, Status::Pending);
    assert_eq!(s.token.balance(&s.landlord), 0);

    s.wallet.approve(&id);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.friend));
    assert_eq!(s.token.balance(&s.landlord), 250);
    assert_eq!(s.token.balance(&s.friend), 0);
    assert_eq!(s.wallet.request(&id).status, Status::Approved);

    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
    assert_eq!(s.token.balance(&s.landlord), 250);
}

#[test]
fn friend_can_decline() {
    let s = setup();
    s.wallet.lock(&30);
    let id = s.wallet.ask(&s.bookie, &500);
    s.wallet.decline(&id);
    assert_eq!(s.wallet.request(&id).status, Status::Declined);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
    assert_eq!(s.token.balance(&s.bookie), 0);
}

#[test]
fn owner_can_cancel_their_own_request() {
    let s = setup();
    s.wallet.lock(&30);
    let id = s.wallet.ask(&s.bookie, &500);
    s.wallet.cancel(&id);
    assert_eq!(signers(&s.env), std::slice::from_ref(&s.owner));
    assert_eq!(s.wallet.request(&id).status, Status::Cancelled);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::NotPending)));
}

#[test]
fn requests_expire_after_a_day() {
    let s = setup();
    s.wallet.lock(&30);
    let id = s.wallet.ask(&s.landlord, &100);
    at(&s.env, START + REQUEST_TTL + 1);
    assert_eq!(s.wallet.try_approve(&id), Err(Ok(Error::Expired)));
    assert_eq!(s.token.balance(&s.landlord), 0);
}

#[test]
fn requests_get_their_own_numbers() {
    let s = setup();
    s.wallet.lock(&30);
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
        s.wallet.try_add_safe(&s.wallet.address),
        Err(Ok(Error::BadPayee))
    );
    s.wallet.lock(&7);
    assert_eq!(s.wallet.try_ask(&s.landlord, &0), Err(Ok(Error::BadAmount)));
}

#[test]
fn cannot_pay_more_than_the_balance() {
    let s = setup();
    assert!(s.wallet.try_pay(&s.landlord, &1_001).is_err());
    assert_eq!(s.wallet.state().balance, 1_000);
}
