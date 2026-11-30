# Pilot test baseline — 2026-11-30

Downloaded current main source files into an isolated scratch snapshot. No production data was used. Node v24.22.3.

Ran `node --test tests/static.test.mjs tests/sheets-backup.test.mjs`.

Seven static checks passed: backend syntax, browser script syntax, Docker UI inclusion, payment and training schema presence, enrollment form structure, reset utility packaging, and membership/plan UI reachability.

Backup test module did not execute because the local snapshot lacks the pg dependency (ERR_MODULE_NOT_FOUND). This is an environment blocker, not evidence that backup functionality failed. Run the full suite with installed repository dependencies in an isolated environment. No functional database or browser tests were completed and no production deployment was changed.
