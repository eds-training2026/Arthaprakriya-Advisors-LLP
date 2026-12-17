CREATE TABLE public.advisor_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  interest text,
  message text,
  college text,
  quiz_answers jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX advisor_enquiries_created_at_idx ON public.advisor_enquiries (created_at DESC);
GRANT ALL ON public.advisor_enquiries TO service_role;
ALTER TABLE public.advisor_enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Only the server manages enquiries" ON public.advisor_enquiries FOR ALL TO service_role USING (true) WITH CHECK (true);