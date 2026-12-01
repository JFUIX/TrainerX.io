CREATE TABLE public_enquiries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('trial','demo')),
  gym_name text NOT NULL,
  contact_name text NOT NULL,
  email text NOT NULL,
  member_count integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX public_enquiries_created_idx ON public_enquiries (created_at DESC);
CREATE UNIQUE INDEX public_enquiries_contact_idx ON public_enquiries (kind, lower(gym_name), lower(email));
