-- DeceptionGuard Row Level Security (RLS) Policies
-- Covers all 12 tables with role-based access control: admin, analyst, reviewer, viewer.

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Enable RLS on all 12 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenario_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulations ENABLE ROW LEVEL SECURITY;

-- 1. profiles
CREATE POLICY "Users can view own profile or admin views all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY "Users can update own name without changing role"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- 2. cases
CREATE POLICY "Authenticated users can view permitted cases"
  ON public.cases FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('admin', 'reviewer')
    OR created_by = auth.uid()
    OR created_by IS NULL
  );

CREATE POLICY "Analysts and admins can create cases"
  ON public.cases FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('admin', 'analyst')
    AND (created_by = auth.uid() OR created_by IS NULL)
  );

CREATE POLICY "Admins, reviewers, and case owners can update cases"
  ON public.cases FOR UPDATE
  TO authenticated
  USING (
    public.current_user_role() IN ('admin', 'reviewer')
    OR created_by = auth.uid()
  )
  WITH CHECK (
    public.current_user_role() IN ('admin', 'reviewer')
    OR created_by = auth.uid()
  );

-- 3. policies
CREATE POLICY "Authenticated users can view policies"
  ON public.policies FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins can insert policies"
  ON public.policies FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY "Only admins can update policies"
  ON public.policies FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- 4. evidence_records
CREATE POLICY "Authenticated users can view evidence records"
  ON public.evidence_records FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Analysts can submit unverified evidence; admins can insert any"
  ON public.evidence_records FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() = 'admin'
    OR (
      public.current_user_role() = 'analyst'
      AND verification_status = 'unverified'
    )
  );

CREATE POLICY "Only admins can update evidence records"
  ON public.evidence_records FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- 5. claims
CREATE POLICY "Authenticated users can view claims for permitted cases"
  ON public.claims FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cases c
      WHERE c.id = claims.case_id
        AND (
          public.current_user_role() IN ('admin', 'reviewer')
          OR c.created_by = auth.uid()
          OR c.created_by IS NULL
        )
    )
  );

CREATE POLICY "Analysts and admins can insert unverified claims"
  ON public.claims FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('admin', 'analyst')
    AND verification_status = 'unverified'
  );

-- 6. exceptions
CREATE POLICY "Authenticated users can view exceptions"
  ON public.exceptions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins and reviewers can manage exceptions"
  ON public.exceptions FOR ALL
  TO authenticated
  USING (public.current_user_role() IN ('admin', 'reviewer'))
  WITH CHECK (public.current_user_role() IN ('admin', 'reviewer'));

-- 7. decisions (immutable once created by server/authorized evaluators)
CREATE POLICY "Authenticated users can view decisions for permitted cases"
  ON public.decisions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cases c
      WHERE c.id = decisions.case_id
        AND (
          public.current_user_role() IN ('admin', 'reviewer')
          OR c.created_by = auth.uid()
          OR c.created_by IS NULL
        )
    )
  );

-- 8. decision_evidence
CREATE POLICY "Authenticated users can view decision evidence"
  ON public.decision_evidence FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.decisions d
      JOIN public.cases c ON c.id = d.case_id
      WHERE d.id = decision_evidence.decision_id
        AND (
          public.current_user_role() IN ('admin', 'reviewer')
          OR c.created_by = auth.uid()
          OR c.created_by IS NULL
        )
    )
  );

-- 9. audit_logs (append-only: no UPDATE or DELETE for authenticated users)
CREATE POLICY "Admins, reviewers, and case owners can view audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('admin', 'reviewer')
    OR EXISTS (
      SELECT 1 FROM public.cases c
      WHERE c.id = audit_logs.case_id
        AND (c.created_by = auth.uid() OR c.created_by IS NULL)
    )
  );

CREATE POLICY "Authenticated users can append audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = auth.uid() OR actor_id IS NULL);

-- 10. test_scenarios
CREATE POLICY "Authenticated users can view test scenarios"
  ON public.test_scenarios FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins can manage test scenarios"
  ON public.test_scenarios FOR ALL
  TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- 11. scenario_runs
CREATE POLICY "Authenticated users can view scenario runs"
  ON public.scenario_runs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins, analysts, and reviewers can record scenario runs"
  ON public.scenario_runs FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('admin', 'analyst', 'reviewer'));

-- 12. simulations (isolated per creator or admin)
CREATE POLICY "Users can view own simulations or admin views all"
  ON public.simulations FOR SELECT
  TO authenticated
  USING (created_by = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY "Analysts and admins can create simulations"
  ON public.simulations FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('admin', 'analyst')
    AND (created_by = auth.uid() OR created_by IS NULL)
  );
