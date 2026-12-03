SELECT authorization_tx.enqueue_tool_action(
  '10000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001',
  'idem-success-1','request-hash-success-1',
  '11000000-0000-4000-8000-000000000001',
  '31000000-0000-4000-8000-000000000001',
  '41000000-0000-4000-8000-000000000001',
  '21000000-0000-4000-8000-000000000001',1,
  'repository.contents.write','repository','repo-1','development',
  'payload-A','policy-v1',
  '61000000-0000-4000-8000-000000000001',3,
  '51000000-0000-4000-8000-000000000001',
  '83000000-0000-4000-8000-000000000001'
) AS created_action_intent;

DO $check$
DECLARE
  v_reserved numeric;
  v_approval_status authorization_tx.approval_status;
  v_intent_status authorization_tx.intent_status;
  v_outbox_count integer;
BEGIN
  SELECT reserved INTO v_reserved
  FROM authorization_tx.action_budgets
  WHERE id = '61000000-0000-4000-8000-000000000001';
  SELECT status INTO v_approval_status
  FROM authorization_tx.approval_requests
  WHERE id = '51000000-0000-4000-8000-000000000001';
  SELECT status INTO v_intent_status
  FROM authorization_tx.action_intents
  WHERE id = '81000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO v_outbox_count
  FROM authorization_tx.outbox_events
  WHERE aggregate_id = '81000000-0000-4000-8000-000000000001'
    AND event_type = 'tool_action.intent.created';

  IF v_reserved <> 3 OR v_approval_status <> 'consumed'
     OR v_intent_status <> 'pending' OR v_outbox_count <> 1 THEN
    RAISE EXCEPTION 'successful action did not atomically reserve budget, consume approval and enqueue outbox';
  END IF;
END;
$check$;

-- Same idempotency key and same request hash returns the original intent and
-- does not reserve budget or consume approval a second time.
DO $check$
DECLARE
  v_id uuid;
  v_reserved numeric;
BEGIN
  SELECT authorization_tx.enqueue_tool_action(
    '10000000-0000-4000-8000-000000000001',
    '81000000-0000-4000-8000-000000000099',
    'idem-success-1','request-hash-success-1',
    '11000000-0000-4000-8000-000000000001',
    '31000000-0000-4000-8000-000000000001',
    '41000000-0000-4000-8000-000000000001',
    '21000000-0000-4000-8000-000000000001',1,
    'repository.contents.write','repository','repo-1','development',
    'payload-A','policy-v1',
    '61000000-0000-4000-8000-000000000001',3,
    '51000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000099'
  ) INTO v_id;

  SELECT reserved INTO v_reserved
  FROM authorization_tx.action_budgets
  WHERE id = '61000000-0000-4000-8000-000000000001';

  IF v_id <> '81000000-0000-4000-8000-000000000001' OR v_reserved <> 3 THEN
    RAISE EXCEPTION 'same idempotency request was not reconciled to its original action intent';
  END IF;
END;
$check$;

-- Reusing a key for a different request hash must fail closed.
DO $check$
BEGIN
  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000098',
      'idem-success-1','different-request-hash',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'payload-A','policy-v1',
      '61000000-0000-4000-8000-000000000001',3,
      '51000000-0000-4000-8000-000000000001',
      '83000000-0000-4000-8000-000000000098'
    );
    RAISE EXCEPTION 'expected idempotency conflict';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'idempotency_key_payload_conflict' THEN RAISE; END IF;
  END;
END;
$check$;

-- Budget failure rolls back the approval update and placeholder intent.
DO $check$
BEGIN
  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000002',
      'idem-budget-failure','request-hash-budget-failure',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'payload-B','policy-v1',
      '62000000-0000-4000-8000-000000000002',3,
      '52000000-0000-4000-8000-000000000002',
      '83000000-0000-4000-8000-000000000002'
    );
    RAISE EXCEPTION 'expected budget failure';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'action_budget_exceeded_or_inactive' THEN RAISE; END IF;
  END;

  IF (SELECT status FROM authorization_tx.approval_requests WHERE id = '52000000-0000-4000-8000-000000000002') <> 'approved'
     OR (SELECT reserved FROM authorization_tx.action_budgets WHERE id = '62000000-0000-4000-8000-000000000002') <> 0
     OR EXISTS (SELECT 1 FROM authorization_tx.action_intents WHERE idempotency_key = 'idem-budget-failure') THEN
    RAISE EXCEPTION 'budget failure did not roll back all earlier writes';
  END IF;
END;
$check$;

-- Exact payload hash, approval expiry and independent approver authority are
-- checked inside the same database transaction.
DO $check$
BEGIN
  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000003',
      'idem-payload-mismatch','request-hash-payload-mismatch',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'different-payload','policy-v1',
      '63000000-0000-4000-8000-000000000003',1,
      '53000000-0000-4000-8000-000000000003',
      '83000000-0000-4000-8000-000000000003'
    );
    RAISE EXCEPTION 'expected payload mismatch';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'approval_not_eligible_for_exact_action' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000004',
      'idem-expired-approval','request-hash-expired',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'payload-D','policy-v1',
      '63000000-0000-4000-8000-000000000003',1,
      '54000000-0000-4000-8000-000000000004',
      '83000000-0000-4000-8000-000000000004'
    );
    RAISE EXCEPTION 'expected expired approval';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'approval_not_eligible_for_exact_action' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000005',
      'idem-self-approval','request-hash-self',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'payload-E','policy-v1',
      '63000000-0000-4000-8000-000000000003',1,
      '55000000-0000-4000-8000-000000000005',
      '83000000-0000-4000-8000-000000000005'
    );
    RAISE EXCEPTION 'expected self approval rejection';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'approval_not_eligible_for_exact_action' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000006',
      'idem-unqualified-approver','request-hash-unqualified',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'payload-F','policy-v1',
      '63000000-0000-4000-8000-000000000003',1,
      '56000000-0000-4000-8000-000000000006',
      '83000000-0000-4000-8000-000000000006'
    );
    RAISE EXCEPTION 'expected approver grant rejection';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'approval_actor_lacks_permission' THEN RAISE; END IF;
  END;
END;
$check$;

-- Force an outbox uniqueness failure after approval and budget updates. The
-- function exception must roll back the entire action-intent transaction.
DO $check$
BEGIN
  BEGIN
    PERFORM authorization_tx.enqueue_tool_action(
      '10000000-0000-4000-8000-000000000001',
      '81000000-0000-4000-8000-000000000007',
      'idem-outbox-rollback','request-hash-outbox-rollback',
      '11000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '41000000-0000-4000-8000-000000000001',
      '21000000-0000-4000-8000-000000000001',1,
      'repository.contents.write','repository','repo-1','development',
      'payload-G','policy-v1',
      '63000000-0000-4000-8000-000000000003',3,
      '57000000-0000-4000-8000-000000000007',
      '83000000-0000-4000-8000-000000000007'
    );
    RAISE EXCEPTION 'expected outbox uniqueness failure';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  IF (SELECT status FROM authorization_tx.approval_requests WHERE id = '57000000-0000-4000-8000-000000000007') <> 'approved'
     OR (SELECT reserved FROM authorization_tx.action_budgets WHERE id = '63000000-0000-4000-8000-000000000003') <> 0
     OR EXISTS (SELECT 1 FROM authorization_tx.action_intents WHERE idempotency_key = 'idem-outbox-rollback') THEN
    RAISE EXCEPTION 'outbox failure did not roll back approval, budget and intent';
  END IF;
END;
$check$;

SELECT 'Authorization transaction proof assertions passed' AS result;
