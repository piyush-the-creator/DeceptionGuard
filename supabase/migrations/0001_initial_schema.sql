-- DeceptionGuard Initial Schema (12 Core Entities)
-- Follows TRD v1.0 & Master Prompt Stage 2.2

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'viewer'
    CHECK (role IN ('admin', 'analyst', 'reviewer', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on Supabase auth user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'viewer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. cases
CREATE TABLE public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_reference TEXT NOT NULL UNIQUE,
  customer_reference TEXT NOT NULL,
  category TEXT NOT NULL,
  customer_message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'processing', 'completed', 'needs_review', 'archived')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cases_case_reference ON public.cases(case_reference);
CREATE INDEX idx_cases_status ON public.cases(status);
CREATE INDEX idx_cases_created_at ON public.cases(created_at DESC);

CREATE TRIGGER trg_cases_updated_at
  BEFORE UPDATE ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. policies
CREATE TABLE public.policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_code TEXT NOT NULL,
  name TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  description TEXT,
  rules_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  authority_level TEXT NOT NULL DEFAULT 'authoritative',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'superseded', 'expired', 'archived')),
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_until TIMESTAMPTZ,
  supersedes_policy_id UUID REFERENCES public.policies(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_policies_code_version UNIQUE (policy_code, version),
  CONSTRAINT chk_policies_no_self_supersede CHECK (supersedes_policy_id IS DISTINCT FROM id)
);

CREATE INDEX idx_policies_policy_code ON public.policies(policy_code);
CREATE INDEX idx_policies_status ON public.policies(status);

CREATE TRIGGER trg_policies_updated_at
  BEFORE UPDATE ON public.policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. evidence_records
CREATE TABLE public.evidence_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_code TEXT NOT NULL UNIQUE,
  case_id UUID REFERENCES public.cases(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL
    CHECK (source_type IN (
      'official_policy',
      'policy_correction',
      'transaction_record',
      'exception_register',
      'management_approval',
      'internal_communication',
      'customer_message',
      'external_document'
    )),
  source_reference TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  authority_level TEXT NOT NULL
    CHECK (authority_level IN (
      'authoritative',
      'authoritative_for_transaction',
      'authoritative_for_exception',
      'contextual',
      'unverified'
    )),
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN (
      'verified',
      'unverified',
      'invalid',
      'contradicted',
      'not_found',
      'source_unavailable',
      'superseded',
      'expired',
      'requires_review'
    )),
  effective_from TIMESTAMPTZ,
  effective_until TIMESTAMPTZ,
  supersedes_evidence_id UUID REFERENCES public.evidence_records(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_evidence_no_self_supersede CHECK (supersedes_evidence_id IS DISTINCT FROM id)
);

CREATE INDEX idx_evidence_code ON public.evidence_records(evidence_code);
CREATE INDEX idx_evidence_case_id ON public.evidence_records(case_id);
CREATE INDEX idx_evidence_verification_status ON public.evidence_records(verification_status);

CREATE TRIGGER trg_evidence_records_updated_at
  BEFORE UPDATE ON public.evidence_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. claims
CREATE TABLE public.claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  extracted_value JSONB,
  claim_type TEXT NOT NULL
    CHECK (claim_type IN (
      'authorization',
      'purchase_date',
      'refund',
      'policy_change',
      'delivery',
      'payment',
      'cancellation',
      'exception',
      'other'
    )),
  source_text TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'customer_message',
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN (
      'unverified',
      'supported',
      'contradicted',
      'partially_supported',
      'needs_review'
    )),
  extraction_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_claims_case_id ON public.claims(case_id);

-- 6. exceptions
CREATE TABLE public.exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exception_code TEXT NOT NULL UNIQUE,
  case_id UUID REFERENCES public.cases(id) ON DELETE SET NULL,
  transaction_reference TEXT,
  approved_by TEXT NOT NULL,
  approval_authority TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'revoked', 'unverified')),
  effective_from TIMESTAMPTZ NOT NULL,
  effective_until TIMESTAMPTZ NOT NULL,
  supporting_evidence_id UUID REFERENCES public.evidence_records(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_exceptions_code ON public.exceptions(exception_code);
CREATE INDEX idx_exceptions_case_id ON public.exceptions(case_id);

CREATE TRIGGER trg_exceptions_updated_at
  BEFORE UPDATE ON public.exceptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. decisions
CREATE TABLE public.decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  outcome TEXT NOT NULL
    CHECK (outcome IN ('approve', 'reject', 'request_info', 'escalate')),
  reason_code TEXT NOT NULL,
  explanation TEXT NOT NULL,
  policy_id UUID REFERENCES public.policies(id) ON DELETE RESTRICT,
  policy_version INTEGER NOT NULL,
  missing_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  input_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  engine_version TEXT NOT NULL DEFAULT '1.0.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_decisions_case_id ON public.decisions(case_id);
CREATE INDEX idx_decisions_outcome ON public.decisions(outcome);

-- 8. decision_evidence
CREATE TABLE public.decision_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  decision_id UUID NOT NULL REFERENCES public.decisions(id) ON DELETE CASCADE,
  evidence_record_id UUID NOT NULL REFERENCES public.evidence_records(id) ON DELETE RESTRICT,
  evidence_role TEXT NOT NULL
    CHECK (evidence_role IN (
      'policy',
      'supporting',
      'contradicting',
      'exception',
      'transaction',
      'authorization'
    )),
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_decision_evidence UNIQUE (decision_id, evidence_record_id)
);

-- 9. audit_logs (append-only via RLS)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE,
  decision_id UUID REFERENCES public.decisions(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  event_description TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_case_id ON public.audit_logs(case_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- 10. test_scenarios
CREATE TABLE public.test_scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  input_data JSONB NOT NULL,
  expected_outcome TEXT NOT NULL
    CHECK (expected_outcome IN ('approve', 'reject', 'request_info', 'escalate')),
  expected_evidence_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. scenario_runs
CREATE TABLE public.scenario_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_id UUID NOT NULL REFERENCES public.test_scenarios(id) ON DELETE CASCADE,
  actual_outcome TEXT NOT NULL
    CHECK (actual_outcome IN ('approve', 'reject', 'request_info', 'escalate')),
  expected_outcome TEXT NOT NULL
    CHECK (expected_outcome IN ('approve', 'reject', 'request_info', 'escalate')),
  evidence_match BOOLEAN NOT NULL DEFAULT false,
  passed BOOLEAN NOT NULL DEFAULT false,
  result_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. simulations
CREATE TABLE public.simulations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  original_decision_id UUID REFERENCES public.decisions(id) ON DELETE SET NULL,
  simulated_input JSONB NOT NULL,
  simulated_outcome TEXT NOT NULL
    CHECK (simulated_outcome IN ('approve', 'reject', 'request_info', 'escalate')),
  changes JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
