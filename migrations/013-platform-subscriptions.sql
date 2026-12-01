CREATE TABLE IF NOT EXISTS platform_subscription_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 gym_id uuid NOT NULL REFERENCES gyms(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 amount numeric(12,2) NOT NULL CHECK (amount > 0),
 currency char(3) NOT NULL,
 method text NOT NULL,
 reference text NOT NULL,
 paid_through date NOT NULL,
 plan text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(gym_id, reference)
);
ALTER TABLE gyms ADD COLUMN IF NOT EXISTS trial_until date;
