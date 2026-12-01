LOCK TABLE gyms IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE gym_subscription_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  gym_id uuid NOT NULL REFERENCES gyms(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('baseline','created','changed')),
  plan text NOT NULL,
  paid_through date,
  trial_until date,
  enabled boolean NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX gym_subscription_events_history
  ON gym_subscription_events (gym_id, recorded_at DESC, id DESC);

INSERT INTO gym_subscription_events (gym_id,event_type,plan,paid_through,trial_until,enabled)
SELECT id,'baseline',subscription_plan,subscription_until,trial_until,active FROM gyms;

CREATE FUNCTION record_gym_subscription_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO gym_subscription_events (gym_id,event_type,plan,paid_through,trial_until,enabled)
    VALUES (NEW.id,'created',NEW.subscription_plan,NEW.subscription_until,NEW.trial_until,NEW.active);
  ELSIF ROW(NEW.subscription_plan,NEW.subscription_until,NEW.trial_until,NEW.active)
        IS DISTINCT FROM ROW(OLD.subscription_plan,OLD.subscription_until,OLD.trial_until,OLD.active) THEN
    INSERT INTO gym_subscription_events (gym_id,event_type,plan,paid_through,trial_until,enabled)
    VALUES (NEW.id,'changed',NEW.subscription_plan,NEW.subscription_until,NEW.trial_until,NEW.active);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gym_subscription_events_on_write
AFTER INSERT OR UPDATE OF subscription_plan, subscription_until, trial_until, active ON gyms
FOR EACH ROW EXECUTE FUNCTION record_gym_subscription_event();
