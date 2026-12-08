# Security checklist

- [ ] Rotate any service-role or RPC credentials ever pasted into chat or committed.
- [ ] Service-role key and RPC secrets exist only in Supabase Edge Function secrets.
- [ ] Frontend uses only anon/publishable key.
- [ ] RLS is enabled and direct browser access to donor, blood request, fundraising and audit tables is revoked.
- [ ] Edge Function validates Supabase JWT and active `profiles.role` on every admin route.
- [ ] Admin emails are verified; Super Admin and Finance Manager are separate people/accounts.
- [ ] Audit logs are append-only for application roles.
- [ ] Public form endpoints receive rate limiting/CAPTCHA before production exposure.
- [ ] Sepolia-only chain ID and official Circle USDC contract are enforced.
- [ ] Safe owner list and 2-of-3 threshold are verified on-chain.
- [ ] Duplicate donation logs and expense payment hashes are prevented by database uniqueness constraints.
- [ ] Mainnet remains disabled pending independent review.
