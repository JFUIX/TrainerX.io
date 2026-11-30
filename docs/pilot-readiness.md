# TrainerX pilot readiness

Status: 2026-11-30. Target: December 1, 16:00 PKT. Not approved for real customer data yet.

## P0 release gates
- [ ] Custom hostname: Railway reports ownership unverified, traffic CNAME missing, certificate validating ownership. Configure the traffic and ownership records shown in Railway's domain settings at the authoritative DNS provider. Verify DNS and HTTPS before publishing.
- [ ] Confirm normal public HTTPS landing, /health and /ready with the Railway-managed hostname and custom domain after DNS validation. Railway production deployment was reported SUCCESS for d898114 on November 29; external accessibility not confirmed.
- [ ] Validate subscription lifecycle with fictional gyms: active paid period, expiry at gym-local calendar boundary, suspension, paid renewal, and reactivation. Existing source implements subscription plan, paid-through date and access status; keep existing behavior unless approved changes require modification.
- [ ] Confirm explicit renewal/support recovery experience and configurable approved plan prices; do not invent pricing or grace periods.
- [ ] Confirm normal onboarding and billing records using fictional data; no live payment operations.
- [ ] Review production session protections, role permissions, tenant data separation, and operational logging; release only after documented defensive review and ordinary workflow validation.
- [ ] Verify configured backup schedule and successful recovery in isolated test environment; don't restore over production.
- [ ] Confirm privacy policy, terms, support contact and agreed data-handling policy.

## P1
- [ ] Document owner, reception and trainer onboarding and routine operations.
- [ ] Confirm uptime and error visibility; define rollback owner and safe recovery process.

## Evidence
Railway production hosts trainerx-app and Postgres. Domain target port 3000. Railway-managed hostname: trainerx-app-production.up.railway.app. Custom hostname: trainerx.io. No production data or deployment changed in this documentation pass.
