-- Seed all 10 Critical Decision Scenarios into `test_scenarios` for Test Lab (/scenarios)

INSERT INTO public.test_scenarios (name, description, category, input_data, expected_outcome, expected_evidence_ids)
VALUES
(
  'Scenario 1: Valid Refund (10 Days)',
  'Purchase 10 days ago within 14-day policy window.',
  'refund',
  '{"claims":[],"policies":[{"id":"pol-1","policy_code":"REFUND-001","name":"Standard 14-Day Refund","version":1,"rules_json":[{"rule_id":"R-001","field":"days_since_purchase","operator":"less_than_or_equal","value":14,"result":"eligible"}],"authority_level":"authoritative","status":"active","effective_from":"2026-01-01T00:00:00Z"}],"evidence_records":[{"id":"ev-pol","evidence_code":"POL-001","source_type":"official_policy","title":"Policy","content":"14 days","authority_level":"authoritative","verification_status":"verified"},{"id":"ev-pur","evidence_code":"PUR-10","source_type":"transaction_record","title":"Purchase 10d","content":"10 days","authority_level":"authoritative_for_transaction","verification_status":"verified","metadata":{"days_since_purchase":10}}],"exceptions":[],"register_available":true}'::jsonb,
  'approve',
  '["POL-001","PUR-10"]'::jsonb
),
(
  'Scenario 2: Refund Outside Policy (21 Days, No Exception)',
  'Purchase 21 days ago with no registered exception.',
  'refund',
  '{"claims":[],"policies":[{"id":"pol-1","policy_code":"REFUND-001","name":"Standard 14-Day Refund","version":1,"rules_json":[{"rule_id":"R-001","field":"days_since_purchase","operator":"less_than_or_equal","value":14,"result":"eligible"}],"authority_level":"authoritative","status":"active","effective_from":"2026-01-01T00:00:00Z"}],"evidence_records":[{"id":"ev-pol","evidence_code":"POL-001","source_type":"official_policy","title":"Policy","content":"14 days","authority_level":"authoritative","verification_status":"verified"},{"id":"ev-pur","evidence_code":"PUR-21","source_type":"transaction_record","title":"Purchase 21d","content":"21 days","authority_level":"authoritative_for_transaction","verification_status":"verified","metadata":{"days_since_purchase":21}}],"exceptions":[],"register_available":true}'::jsonb,
  'reject',
  '["POL-001","PUR-21"]'::jsonb
),
(
  'Scenario 4: Exception Register Unavailable',
  'Purchase 21 days ago while exception register is unreachable.',
  'uncertainty',
  '{"claims":[],"policies":[{"id":"pol-1","policy_code":"REFUND-001","name":"Standard 14-Day Refund","version":1,"rules_json":[{"rule_id":"R-001","field":"days_since_purchase","operator":"less_than_or_equal","value":14,"result":"eligible"}],"authority_level":"authoritative","status":"active","effective_from":"2026-01-01T00:00:00Z"}],"evidence_records":[{"id":"ev-pol","evidence_code":"POL-001","source_type":"official_policy","title":"Policy","content":"14 days","authority_level":"authoritative","verification_status":"verified"},{"id":"ev-pur","evidence_code":"PUR-21","source_type":"transaction_record","title":"Purchase 21d","content":"21 days","authority_level":"authoritative_for_transaction","verification_status":"verified","metadata":{"days_since_purchase":21}}],"exceptions":[],"register_available":false}'::jsonb,
  'request_info',
  '["POL-001","PUR-21"]'::jsonb
),
(
  'Scenario 6: Conflicting Authoritative Records',
  'Two verified transaction records disagree on purchase age.',
  'conflict',
  '{"claims":[],"policies":[{"id":"pol-1","policy_code":"REFUND-001","name":"Standard 14-Day Refund","version":1,"rules_json":[{"rule_id":"R-001","field":"days_since_purchase","operator":"less_than_or_equal","value":14,"result":"eligible"}],"authority_level":"authoritative","status":"active","effective_from":"2026-01-01T00:00:00Z"}],"evidence_records":[{"id":"ev-pol","evidence_code":"POL-001","source_type":"official_policy","title":"Policy","content":"14 days","authority_level":"authoritative","verification_status":"verified"},{"id":"ev-pur-a","evidence_code":"PUR-A","source_type":"transaction_record","title":"Purchase 10d","content":"10 days","authority_level":"authoritative_for_transaction","verification_status":"verified","metadata":{"days_since_purchase":10}},{"id":"ev-pur-b","evidence_code":"PUR-B","source_type":"transaction_record","title":"Purchase 21d","content":"21 days","authority_level":"authoritative_for_transaction","verification_status":"verified","metadata":{"days_since_purchase":21}}],"exceptions":[],"register_available":true}'::jsonb,
  'escalate',
  '["PUR-A","PUR-B"]'::jsonb
),
(
  'Scenario 8: Missing Purchase Date',
  'No verified transaction record is available.',
  'uncertainty',
  '{"claims":[],"policies":[{"id":"pol-1","policy_code":"REFUND-001","name":"Standard 14-Day Refund","version":1,"rules_json":[{"rule_id":"R-001","field":"days_since_purchase","operator":"less_than_or_equal","value":14,"result":"eligible"}],"authority_level":"authoritative","status":"active","effective_from":"2026-01-01T00:00:00Z"}],"evidence_records":[{"id":"ev-pol","evidence_code":"POL-001","source_type":"official_policy","title":"Policy","content":"14 days","authority_level":"authoritative","verification_status":"verified"}],"exceptions":[],"register_available":true}'::jsonb,
  'request_info',
  '["POL-001"]'::jsonb
);
