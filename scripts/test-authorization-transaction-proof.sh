#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d ai_company_os)
ORG="10000000-0000-4000-8000-000000000001"
AGENT="11000000-0000-4000-8000-000000000001"
WORKER1="31000000-0000-4000-8000-000000000001"
CRED1="41000000-0000-4000-8000-000000000001"
ATTEMPT1="21000000-0000-4000-8000-000000000001"
WORKER2="32000000-0000-4000-8000-000000000002"
CRED2="42000000-0000-4000-8000-000000000002"
ATTEMPT2="22000000-0000-4000-8000-000000000002"

"${PSQL[@]}" < db/proof/authorization/001-authorization-transaction.sql
"${PSQL[@]}" < db/proof/authorization/002-seed.sql
"${PSQL[@]}" < db/proof/authorization/003-assertions.sql

build_call() {
  local intent="$1" key="$2" request_hash="$3" worker="$4" credential="$5"
  local attempt="$6" generation="$7" payload="$8" budget="$9" cost="${10}"
  local approval="${11}" outbox="${12}"
  cat <<SQL
SELECT authorization_tx.enqueue_tool_action(
  '$ORG', '$intent', '$key', '$request_hash',
  '$AGENT', '$worker', '$credential', '$attempt', $generation,
  'repository.contents.write', 'repository', 'repo-1', 'development',
  '$payload', 'policy-v1', '$budget', $cost, '$approval', '$outbox'
);
SQL
}

run_transaction() {
  local sql="$1"
  local output="$2"
  docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d ai_company_os \
    -c "BEGIN; $sql SELECT pg_sleep(0.5); COMMIT;" >"$output" 2>&1
}

scalar() {
  docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -Atq -U postgres -d ai_company_os -c "$1"
}

assert_equal() {
  local expected="$1"
  local actual="$2"
  local label="$3"
  if [[ "$expected" != "$actual" ]]; then
    echo "FAIL: $label expected '$expected' but got '$actual'" >&2
    exit 1
  fi
}

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

# Race 1: two distinct idempotency keys compete for one one-time approval.
call_a="$(build_call '81000000-0000-4000-8000-000000000081' 'race-approval-a' 'hash-race-approval-a' "$WORKER1" "$CRED1" "$ATTEMPT1" 1 'payload-H' '64000000-0000-4000-8000-000000000004' 3 '58000000-0000-4000-8000-000000000008' '83000000-0000-4000-8000-000000000081')"
call_b="$(build_call '81000000-0000-4000-8000-000000000082' 'race-approval-b' 'hash-race-approval-b' "$WORKER1" "$CRED1" "$ATTEMPT1" 1 'payload-H' '64000000-0000-4000-8000-000000000004' 3 '58000000-0000-4000-8000-000000000008' '83000000-0000-4000-8000-000000000082')"

set +e
run_transaction "$call_a" "$tmpdir/approval-a.log" &
pid_a=$!
sleep 0.1
run_transaction "$call_b" "$tmpdir/approval-b.log" &
pid_b=$!
wait "$pid_a"; status_a=$?
wait "$pid_b"; status_b=$?
set -e

if { [[ $status_a -eq 0 ]] && [[ $status_b -eq 0 ]]; } || { [[ $status_a -ne 0 ]] && [[ $status_b -ne 0 ]]; }; then
  cat "$tmpdir/approval-a.log" "$tmpdir/approval-b.log" >&2
  echo "FAIL: exactly one concurrent action may consume a one-time approval" >&2
  exit 1
fi

count="$(scalar "SELECT count(*) FROM authorization_tx.action_intents WHERE idempotency_key IN ('race-approval-a','race-approval-b') AND status='pending';")"
reserved="$(scalar "SELECT reserved FROM authorization_tx.action_budgets WHERE id='64000000-0000-4000-8000-000000000004';")"
approval_status="$(scalar "SELECT status FROM authorization_tx.approval_requests WHERE id='58000000-0000-4000-8000-000000000008';")"
assert_equal "1" "$count" "one-time approval concurrent intent count"
assert_equal "3.000000" "$reserved" "one-time approval concurrent budget reservation"
assert_equal "consumed" "$approval_status" "one-time approval concurrent state"

# Race 2: different approvals and attempts compete for one limited budget.
call_c="$(build_call '81000000-0000-4000-8000-000000000091' 'race-budget-a' 'hash-race-budget-a' "$WORKER1" "$CRED1" "$ATTEMPT1" 1 'payload-I' '65000000-0000-4000-8000-000000000005' 7 '59000000-0000-4000-8000-000000000009' '83000000-0000-4000-8000-000000000091')"
call_d="$(build_call '81000000-0000-4000-8000-000000000092' 'race-budget-b' 'hash-race-budget-b' "$WORKER2" "$CRED2" "$ATTEMPT2" 2 'payload-J' '65000000-0000-4000-8000-000000000005' 7 '5a000000-0000-4000-8000-000000000010' '83000000-0000-4000-8000-000000000092')"

set +e
run_transaction "$call_c" "$tmpdir/budget-a.log" &
pid_c=$!
sleep 0.1
run_transaction "$call_d" "$tmpdir/budget-b.log" &
pid_d=$!
wait "$pid_c"; status_c=$?
wait "$pid_d"; status_d=$?
set -e

if { [[ $status_c -eq 0 ]] && [[ $status_d -eq 0 ]]; } || { [[ $status_c -ne 0 ]] && [[ $status_d -ne 0 ]]; }; then
  cat "$tmpdir/budget-a.log" "$tmpdir/budget-b.log" >&2
  echo "FAIL: only one concurrent action may reserve the remaining budget" >&2
  exit 1
fi

count="$(scalar "SELECT count(*) FROM authorization_tx.action_intents WHERE idempotency_key IN ('race-budget-a','race-budget-b') AND status='pending';")"
reserved="$(scalar "SELECT reserved FROM authorization_tx.action_budgets WHERE id='65000000-0000-4000-8000-000000000005';")"
consumed="$(scalar "SELECT count(*) FROM authorization_tx.approval_requests WHERE id IN ('59000000-0000-4000-8000-000000000009','5a000000-0000-4000-8000-000000000010') AND status='consumed';")"
assert_equal "1" "$count" "budget concurrent intent count"
assert_equal "7.000000" "$reserved" "budget concurrent reservation"
assert_equal "1" "$consumed" "budget concurrent approval consumption"

# Race 3: the same idempotency key and request hash returns one intent to both
# callers, with only one budget reservation and one outbox event.
call_e="$(build_call '81000000-0000-4000-8000-0000000000a1' 'race-idempotency-same' 'hash-race-idempotency-same' "$WORKER1" "$CRED1" "$ATTEMPT1" 1 'payload-K' '66000000-0000-4000-8000-000000000006' 3 '5b000000-0000-4000-8000-000000000011' '83000000-0000-4000-8000-0000000000a1')"
call_f="$(build_call '81000000-0000-4000-8000-0000000000a2' 'race-idempotency-same' 'hash-race-idempotency-same' "$WORKER1" "$CRED1" "$ATTEMPT1" 1 'payload-K' '66000000-0000-4000-8000-000000000006' 3 '5b000000-0000-4000-8000-000000000011' '83000000-0000-4000-8000-0000000000a2')"

run_transaction "$call_e" "$tmpdir/idempotency-a.log" &
pid_e=$!
sleep 0.1
run_transaction "$call_f" "$tmpdir/idempotency-b.log" &
pid_f=$!
wait "$pid_e"
wait "$pid_f"

count="$(scalar "SELECT count(*) FROM authorization_tx.action_intents WHERE idempotency_key='race-idempotency-same' AND status='pending';")"
reserved="$(scalar "SELECT reserved FROM authorization_tx.action_budgets WHERE id='66000000-0000-4000-8000-000000000006';")"
outbox="$(scalar "SELECT count(*) FROM authorization_tx.outbox_events WHERE aggregate_id IN ('81000000-0000-4000-8000-0000000000a1','81000000-0000-4000-8000-0000000000a2') AND event_type='tool_action.intent.created';")"
assert_equal "1" "$count" "same-key concurrent intent count"
assert_equal "3.000000" "$reserved" "same-key concurrent budget reservation"
assert_equal "1" "$outbox" "same-key concurrent outbox count"

echo "PostgreSQL authorization transaction proof passed (approval race, budget race, idempotency race)."
