#!/bin/sh
set -eu

psql --no-password --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set ON_ERROR_STOP=1 --single-transaction --file /trainerx-migrations/015-gym-subscription-ledger.sql
