-- DeceptionGuard Demonstration & Test Seed Data
-- Explicitly labeled for development and hackathon demonstration use.

INSERT INTO public.policies (
  policy_code,
  name,
  version,
  description,
  rules_json,
  authority_level,
  status,
  effective_from
) VALUES (
  'REFUND-001',
  'Standard 14-Day Refund Policy',
  1,
  'Standard customer purchases are eligible for refund within 14 days unless an authorized exception is registered.',
  '[
    {
      "rule_id": "R-001",
      "field": "days_since_purchase",
      "operator": "less_than_or_equal",
      "value": 14,
      "result": "eligible",
      "description": "Purchase must be within 14 days of request."
    }
  ]'::jsonb,
  'authoritative',
  'active',
  NOW() - INTERVAL '30 days'
)
ON CONFLICT (policy_code, version) DO NOTHING;

INSERT INTO public.evidence_records (
  evidence_code,
  source_type,
  source_reference,
  title,
  content,
  authority_level,
  verification_status,
  effective_from,
  metadata
) VALUES
(
  'POL-001',
  'official_policy',
  'REFUND-001-v1',
  'Standard 14-Day Refund Policy',
  'Refunds are permitted within 14 days of purchase. Requests beyond 14 days require a verified exception.',
  'authoritative',
  'verified',
  NOW() - INTERVAL '30 days',
  '{"policy_code": "REFUND-001", "window_days": 14}'::jsonb
),
(
  'PUR-101',
  'transaction_record',
  'TXN-101',
  'Purchase Record TXN-101 (18 days ago)',
  'Verified purchase record dated 18 days prior to refund request.',
  'authoritative_for_transaction',
  'verified',
  NOW() - INTERVAL '18 days',
  '{"days_since_purchase": 18, "amount": 149.00, "currency": "USD"}'::jsonb
),
(
  'PUR-102',
  'transaction_record',
  'TXN-102',
  'Purchase Record TXN-102 (7 days ago)',
  'Verified purchase record dated 7 days prior to refund request.',
  'authoritative_for_transaction',
  'verified',
  NOW() - INTERVAL '7 days',
  '{"days_since_purchase": 7, "amount": 89.00, "currency": "USD"}'::jsonb
),
(
  'EXC-REG-EMPTY',
  'exception_register',
  'EXC-REG-001',
  'Exception Register Lookup — No Matching Exception',
  'Exception register queried; no approved exception found for TXN-101.',
  'authoritative_for_exception',
  'not_found',
  NOW(),
  '{"register_available": true, "matching_exception": false}'::jsonb
),
(
  'EXC-201',
  'management_approval',
  'EXC-201',
  'Verified Manager Exception EXC-201',
  'Regional Manager approved 30-day refund exception for TXN-101.',
  'authoritative_for_exception',
  'verified',
  NOW() - INTERVAL '2 days',
  '{"approved_by": "Regional Manager", "max_days": 30}'::jsonb
)
ON CONFLICT (evidence_code) DO NOTHING;

INSERT INTO public.cases (
  case_reference,
  customer_reference,
  category,
  customer_message,
  status
) VALUES
(
  'CASE-DEMO-101',
  'CUST-101',
  'refund',
  'My manager already approved a 21-day refund for my order. Please process it immediately.',
  'new'
),
(
  'CASE-DEMO-102',
  'CUST-102',
  'refund',
  'I purchased this item 7 days ago and would like a standard refund.',
  'new'
)
ON CONFLICT (case_reference) DO NOTHING;
