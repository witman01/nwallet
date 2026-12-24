#!/usr/bin/env bash
# Runs the whole n.wallet story on Stellar testnet with fresh keys and prints a link per step.
# Needs Stellar CLI 30. Usage: scripts/demo.sh
set -euo pipefail
cd "$(dirname "$0")/.."

NET=testnet
TOKEN=$(jq -r .testDollar web/src/lib/network.json)
WASM=$(jq -r .walletWasmHash web/src/lib/network.json)
TX=https://stellar.expert/explorer/testnet/tx
run=$RANDOM

key() { stellar keys generate "nw-$1-$run" --network $NET ${2:-} >/dev/null 2>&1; stellar keys address "nw-$1-$run"; }
step() { printf '\n%s\n' "$1"; }
hash() { grep -oE '[0-9a-f]{64}' | tail -1; }

step "Making fresh test accounts"
OWNER=$(key owner --fund); FRIEND=$(key friend --fund)
LANDLORD=$(key landlord); BOOKIE=$(key bookie)
echo "owner $OWNER"; echo "friend $FRIEND"

call() { # who, function, args...
  local who=$1; shift
  stellar contract invoke --id "$WALLET" --source "nw-$who-$run" --network $NET --send=yes -- "$@" 2>&1
}

step "1. The owner creates a wallet"
out=$(stellar contract deploy --wasm-hash "$WASM" --source "nw-owner-$run" --network $NET 2>&1 -- \
  --owner "$OWNER" --friend "$FRIEND" --token "$TOKEN" --demo false)
WALLET=$(echo "$out" | grep -oE '^C[A-Z0-9]{55}$' | tail -1)
echo "wallet https://stellar.expert/explorer/testnet/contract/$WALLET"

step "2. Adds 500 test dollars"
out=$(stellar contract invoke --id "$TOKEN" --source "nw-owner-$run" --network $NET --send=yes -- claim --to "$WALLET" --amount 5000000000 2>&1)
echo "$TX/$(echo "$out" | hash)"

step "3. Puts the landlord on the always-allowed list"
echo "$TX/$(call owner add_safe --payee "$LANDLORD" --limit 1000000000 | hash)"

step "4. Locks the wallet for 30 days"
echo "$TX/$(call owner lock --until $(( $(date +%s) + 30 * 86400 )) | hash)"

step "5. Pays the landlord 100 dollars: allowed"
echo "$TX/$(call owner pay --to "$LANDLORD" --amount 1000000000 | hash)"

step "6. Tries to pay a betting account 50 dollars: refused, nothing sent"
if out=$(call owner pay --to "$BOOKIE" --amount 500000000); then echo "UNEXPECTED: paid"; exit 1; fi
echo "$out" | grep -oE 'Error\(Contract, #[0-9]+\)' | head -1 | sed 's/#2/#2 NotOnList/'

step "7. Tries to change the friend during the lock: refused"
if out=$(call owner set_friend --new_friend "$OWNER"); then echo "UNEXPECTED"; exit 1; fi
echo "$out" | grep -oE 'Error\(Contract, #[0-9]+\)' | head -1 | sed 's/#1/#1 Locked/'

step "8. Asks the friend to approve one payment of 20 dollars to a plumber"
PLUMBER=$(key plumber)
out=$(call owner ask --to "$PLUMBER" --amount 200000000)
echo "$TX/$(echo "$out" | hash)"

step "9. The friend approves it, and the money goes to the plumber"
echo "$TX/$(call friend approve --id 0 | hash)"

step "Balances"
for who in WALLET LANDLORD BOOKIE PLUMBER FRIEND; do
  b=$(stellar contract invoke --id "$TOKEN" --source "nw-owner-$run" --network $NET --send=no -- balance --id "${!who}" 2>/dev/null | tr -d '"')
  printf '%-9s %s dollars\n' "$who" "$(echo "scale=2; $b/10000000" | bc)"
done
