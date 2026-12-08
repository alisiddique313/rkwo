# RKWO fundraising security checklist

## Sepolia test setup
- [ ] Keep `SUPABASE_SERVICE_ROLE_KEY` only in API environment.
- [ ] Set a read-only `SEPOLIA_RPC_URL`; no server private key is needed for donation verification.
- [ ] Verify deployed Sepolia Safe has exactly the three approved owner addresses and threshold 2.
- [ ] Activate only the verified Safe; mainnet treasury creation is blocked.
- [ ] Verify official Circle Sepolia USDC address is pinned server-side: `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`.
- [ ] Confirm donation verifier rejects wrong chain, wrong token, wrong recipient, failed receipt, insufficient confirmations and duplicate log entries.
- [ ] Confirm anonymous donor rows have no name/email and no private donor fields are written on-chain.
- [ ] Configure distinct verified Supabase Auth users for Super Admin and Finance Manager roles.
- [ ] Confirm requester cannot approve own expense and both roles must approve.
- [ ] Confirm outgoing on-chain expense reconciliation matches exact USDC amount, active Safe sender and destination address.
- [ ] Confirm audit log has no update/delete grants for service role.

## Before mainnet
- [ ] Independent smart-contract and application security audit.
- [ ] Legal/compliance approval for Pakistan and target donor jurisdictions.
- [ ] Safe signer identity, hardware wallet, recovery, succession and emergency process.
- [ ] Mainnet USDC contract configuration independently reviewed; do not reuse Sepolia address.
- [ ] Production confirmation policy and monitoring.
- [ ] Rate limiting, CAPTCHA/abuse protection and RPC outage handling.
- [ ] Donor privacy notice, retention/deletion process and support contact.
- [ ] Supabase backups and incident response exercise.
- [ ] Mainnet feature remains disabled until separate release approval.
