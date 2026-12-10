import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  Interface,
  JsonRpcProvider,
  formatUnits,
  getAddress,
} from 'ethers';

const CHAIN = 11155111;
const USDC = getAddress('0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238');
const transferInterface = new Interface([
  'event Transfer(address indexed from,address indexed to,uint256 value)',
]);
const MIN_CONFIRMATIONS = Math.max(
  1,
  Number(process.env.SEPOLIA_MIN_CONFIRMATIONS || 1),
);

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export function getServiceDb(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    fail(500, 'Server is missing SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function sepoliaProvider() {
  const rpc = process.env.SEPOLIA_RPC_URL || 'https://rpc.sepolia.org';
  return new JsonRpcProvider(rpc, CHAIN, { staticNetwork: true });
}

const uuid = (v: unknown) =>
  typeof v === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

export async function requireAdmin(req: Request, db: SupabaseClient) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) fail(401, 'Sign-in required.');
  const { data, error } = await db.auth.getUser(token);
  const user = data.user;
  if (error || !user?.email || !user.email_confirmed_at) {
    fail(401, 'A verified account is required.');
  }
  const { data: profile, error: profileError } = await db
    .from('profiles')
    .select('role,is_active')
    .eq('id', user.id)
    .maybeSingle();
  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    !['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'].includes(profile.role)
  ) {
    fail(403, 'This account is not authorized for RKWO administration.');
  }
  return { user: user as User, role: profile.role as string };
}

const str = (v: unknown, min = 1, max = 500) =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

export async function handleRkwoApi(req: Request, pathParts: string[]) {
  const db = getServiceDb();
  const method = req.method.toUpperCase();
  const path = pathParts.join('/');

  if (path === 'community/donors' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (
      !str(p.fullName, 2, 100) ||
      !str(p.phone, 7, 30) ||
      !['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(p.bloodGroup) ||
      !str(p.district, 2, 100)
    ) {
      fail(400, 'Donor registration details are invalid.');
    }
    const { error } = await db.from('blood_donor_registrations').insert({
      full_name: p.fullName.trim(),
      phone: p.phone.trim(),
      blood_group: p.bloodGroup,
      district: p.district.trim(),
      availability: p.availability || 'available',
    });
    if (error) fail(500, 'Could not save donor registration.');
    return json({ success: true, message: 'Donor registration received.' });
  }

  if (path === 'community/blood-requests' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (
      !str(p.contactName, 2, 100) ||
      !str(p.phone, 7, 30) ||
      !['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(p.bloodGroup) ||
      !Number.isInteger(Number(p.units)) ||
      Number(p.units) < 1 ||
      Number(p.units) > 20 ||
      !str(p.location, 3, 180)
    ) {
      fail(400, 'Blood request details are invalid.');
    }
    const { error } = await db.from('blood_requests').insert({
      contact_name: p.contactName.trim(),
      phone: p.phone.trim(),
      blood_group: p.bloodGroup,
      units: Number(p.units),
      location: p.location.trim(),
      urgency: p.urgency || 'urgent',
    });
    if (error) fail(500, 'Could not submit blood request.');
    return json({ success: true, message: 'Blood support request received.' });
  }

  if (path === 'community/fundraising/public-campaigns' && method === 'GET') {
    const { data, error } = await db
      .from('fundraising_campaigns')
      .select('id,slug,title,description,category,goal_amount,currency')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) fail(500, 'Could not load campaigns.');
    const { data: ds } = await db
      .from('blockchain_donations')
      .select('campaign_id,amount')
      .eq('status', 'confirmed');
    const totals = new Map<string, number>();
    for (const d of ds || []) {
      totals.set(d.campaign_id, (totals.get(d.campaign_id) || 0) + Number(d.amount || 0));
    }
    return json(
      (data || []).map((c) => ({
        ...c,
        raised_amount: totals.get(c.id) || 0,
      })),
    );
  }

  if (path === 'community/fundraising/public-treasury' && method === 'GET') {
    const { data, error } = await db
      .from('treasury_wallets')
      .select('wallet_address')
      .eq('network', 'ethereum-sepolia')
      .eq('verification_status', 'verified')
      .eq('is_active', true)
      .maybeSingle();
    if (error) fail(500, 'Could not load treasury.');
    return json({
      network: 'ethereum-sepolia',
      chainId: 11155111,
      usdcAddress: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      treasuryAddress: data?.wallet_address || null,
      ready: !!data?.wallet_address,
    });
  }

  if (path === 'community/fundraising/donations/verify' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (!uuid(p.campaignId) || !/^0x[a-fA-F0-9]{64}$/.test(p.txHash || '')) {
      fail(400, 'Campaign or transaction hash is invalid.');
    }
    if (p.isAnonymous && (p.displayName || p.email)) {
      fail(400, 'Anonymous donations cannot include name or email.');
    }

    const [{ data: campaign }, { data: treasuryRow }] = await Promise.all([
      db.from('fundraising_campaigns').select('id,title,status').eq('id', p.campaignId).maybeSingle(),
      db
        .from('treasury_wallets')
        .select('wallet_address')
        .eq('network', 'ethereum-sepolia')
        .eq('is_active', true)
        .eq('verification_status', 'verified')
        .maybeSingle(),
    ]);

    if (!campaign || campaign.status !== 'active' || !treasuryRow) {
      fail(400, 'Campaign or verified RKWO Sepolia treasury is unavailable.');
    }

    const rpc = sepoliaProvider();
    let receipt;
    let tx;
    let block: number;
    try {
      [receipt, tx, block] = await Promise.all([
        rpc.getTransactionReceipt(p.txHash),
        rpc.getTransaction(p.txHash),
        rpc.getBlockNumber(),
      ]);
    } catch (error) {
      console.error('[donations/verify] RPC error', error);
      fail(502, 'Could not reach Sepolia RPC. Set SEPOLIA_RPC_URL on Vercel and retry.');
    }

    if (!receipt || !tx || receipt.status !== 1) {
      fail(400, 'Sepolia transaction was not found or failed.');
    }

    const confirmations = block - receipt.blockNumber + 1;
    if (confirmations < MIN_CONFIRMATIONS) {
      fail(400, `Transaction needs ${MIN_CONFIRMATIONS} confirmations.`);
    }

    const treasury = getAddress(treasuryRow.wallet_address);
    const sender = getAddress(tx.from);
    const matches = receipt.logs
      .filter((l) => l.address.toLowerCase() === USDC.toLowerCase())
      .map((log) => {
        try {
          return { log, ev: transferInterface.parseLog(log) };
        } catch {
          return { log, ev: null };
        }
      })
      .filter(
        (x) =>
          !!x.ev &&
          getAddress(x.ev.args.from) === sender &&
          getAddress(x.ev.args.to) === treasury &&
          x.ev.args.value > 0n,
      );

    if (!matches.length) {
      fail(400, 'No official Sepolia USDC transfer to the RKWO treasury wallet was found.');
    }

    const { data: dupe } = await db
      .from('blockchain_donations')
      .select('id')
      .eq('network', 'ethereum-sepolia')
      .eq('tx_hash', p.txHash)
      .limit(1);
    if (dupe?.length) fail(409, 'This transaction has already been recorded.');

    const { data: donor, error: donorError } = await db
      .from('donor_profiles')
      .insert({
        display_name: p.isAnonymous ? null : p.displayName || null,
        email: p.isAnonymous ? null : p.email || null,
        is_anonymous: !!p.isAnonymous,
        consent_to_contact: !p.isAnonymous && !!p.consentToContact,
      })
      .select('id')
      .single();
    if (donorError || !donor) fail(500, 'Could not save donor record.');

    const inserted = [];
    for (const x of matches) {
      const amount = formatUnits(x.ev!.args.value, 6);
      const { data, error } = await db
        .from('blockchain_donations')
        .insert({
          campaign_id: p.campaignId,
          donor_id: donor.id,
          network: 'ethereum-sepolia',
          chain_id: CHAIN,
          token_symbol: 'USDC',
          token_contract_address: USDC,
          tx_hash: p.txHash,
          log_index: Number(x.log.index),
          block_number: receipt.blockNumber,
          donor_wallet_address: sender,
          treasury_wallet_address: treasury,
          amount,
          status: 'confirmed',
          confirmation_count: confirmations,
          verified_at: new Date().toISOString(),
        })
        .select('id,amount,tx_hash,log_index')
        .single();
      if (error || !data) fail(409, 'Donation log already recorded or could not be saved.');
      inserted.push(data);
      await db.from('fund_audit_logs').insert({
        actor_id: null,
        action: 'donation.verified',
        entity_type: 'blockchain_donation',
        entity_id: data.id,
        details: { campaignId: p.campaignId, txHash: p.txHash, amount },
      });
    }

    return json({
      success: true,
      network: 'ethereum-sepolia',
      campaign: campaign.title,
      donorWallet: sender,
      confirmations,
      donations: inserted,
      explorerUrl: `https://sepolia.etherscan.io/tx/${p.txHash}`,
    });
  }

  if (!path.startsWith('community/admin/')) {
    return proxyToEdgeFunction(req, path);
  }

  const { user, role } = await requireAdmin(req, db);
  const adminPath = path.slice('community/admin/'.length);

  if (adminPath === 'overview' && method === 'GET') {
    const [d, r, pd, ur] = await Promise.all([
      db.from('blood_donor_registrations').select('id', { count: 'exact', head: true }),
      db.from('blood_requests').select('id', { count: 'exact', head: true }),
      db
        .from('blood_donor_registrations')
        .select('id', { count: 'exact', head: true })
        .eq('review_status', 'pending'),
      db
        .from('blood_requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new')
        .eq('urgency', 'urgent'),
    ]);
    return json({
      totalDonors: d.count || 0,
      totalRequests: r.count || 0,
      pendingDonors: pd.count || 0,
      urgentRequests: ur.count || 0,
    });
  }

  if (adminPath === 'donors' && method === 'GET') {
    const { data, error } = await db
      .from('blood_donor_registrations')
      .select('id,full_name,phone,blood_group,district,availability,review_status,created_at')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) fail(500, 'Could not load donor registrations.');
    return json(data || []);
  }

  if (adminPath === 'blood-requests' && method === 'GET') {
    const { data, error } = await db
      .from('blood_requests')
      .select('id,contact_name,phone,blood_group,units,location,urgency,status,created_at')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) fail(500, 'Could not load blood requests.');
    return json(data || []);
  }

  let m = adminPath.match(/^donors\/([^/]+)$/);
  if (m && method === 'PATCH') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    const u: Record<string, string> = {};
    if (p.reviewStatus) u.review_status = p.reviewStatus;
    if (p.availability) u.availability = p.availability;
    if (!Object.keys(u).length) fail(400, 'No valid donor fields supplied.');
    const { data, error } = await db
      .from('blood_donor_registrations')
      .update(u)
      .eq('id', m[1])
      .select('id')
      .maybeSingle();
    if (error || !data) fail(404, 'Donor not found or could not be updated.');
    return json({ success: true });
  }

  m = adminPath.match(/^blood-requests\/([^/]+)$/);
  if (m && method === 'PATCH') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (!['new', 'in_progress', 'fulfilled', 'closed'].includes(p.status)) {
      fail(400, 'Invalid blood request status.');
    }
    const { data, error } = await db
      .from('blood_requests')
      .update({ status: p.status })
      .eq('id', m[1])
      .select('id')
      .maybeSingle();
    if (error || !data) fail(404, 'Blood request not found.');
    return json({ success: true });
  }

  if (adminPath === 'fundraising/permissions' && method === 'GET') {
    return json({ email: user.email, role });
  }

  if (adminPath === 'fundraising/overview' && method === 'GET') {
    const [c, a, d, e] = await Promise.all([
      db.from('fundraising_campaigns').select('id', { count: 'exact', head: true }),
      db.from('fundraising_campaigns').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      db.from('blockchain_donations').select('amount').eq('status', 'confirmed'),
      db.from('fund_expenses').select('amount,currency,status'),
    ]);
    const donations = d.data || [];
    const expenses = e.data || [];
    const confirmed = donations.reduce((s, x) => s + Number(x.amount || 0), 0);
    const paidUsdc = expenses
      .filter((x) => x.status === 'paid' && x.currency === 'USDC')
      .reduce((s, x) => s + Number(x.amount || 0), 0);
    const paidPkr = expenses
      .filter((x) => x.status === 'paid' && x.currency === 'PKR')
      .reduce((s, x) => s + Number(x.amount || 0), 0);
    return json({
      totalCampaigns: c.count || 0,
      activeCampaigns: a.count || 0,
      totalDonations: donations.length,
      confirmedUsdc: confirmed.toFixed(6),
      utilizedUsdc: paidUsdc.toFixed(6),
      availableUsdc: (confirmed - paidUsdc).toFixed(6),
      utilizedPkr: paidPkr,
      pendingExpenses: expenses.filter((x) => x.status === 'pending').length,
    });
  }

  if (adminPath === 'fundraising/campaigns' && method === 'GET') {
    const { data, error } = await db
      .from('fundraising_campaigns')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) fail(500, 'Could not load campaigns.');
    const { data: donations } = await db
      .from('blockchain_donations')
      .select('campaign_id,amount')
      .eq('status', 'confirmed');
    return json(
      (data || []).map((x) => ({
        ...x,
        raised_amount: (donations || [])
          .filter((d) => d.campaign_id === x.id)
          .reduce((s, d) => s + Number(d.amount || 0), 0),
        donation_count: (donations || []).filter((d) => d.campaign_id === x.id).length,
      })),
    );
  }

  if (adminPath === 'fundraising/campaigns' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (!str(p.slug, 2, 100) || !str(p.title, 3, 160) || !str(p.description, 3, 5000) || !str(p.category, 2, 80)) {
      fail(400, 'Campaign fields are invalid.');
    }
    const { data, error } = await db
      .from('fundraising_campaigns')
      .insert({
        slug: p.slug,
        title: p.title,
        description: p.description,
        category: p.category,
        goal_amount: p.goalAmount ?? null,
        status: p.status || 'draft',
        restricted_use: !!p.restrictedUse,
        created_by: user.id,
      })
      .select('*')
      .single();
    if (error) fail(400, error.message);
    return json(data);
  }

  m = adminPath.match(/^fundraising\/campaigns\/([^/]+)$/);
  if (m && method === 'PATCH') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (!['draft', 'active', 'paused', 'completed', 'archived'].includes(p.status)) {
      fail(400, 'Invalid campaign status.');
    }
    const { data, error } = await db
      .from('fundraising_campaigns')
      .update({ status: p.status })
      .eq('id', m[1])
      .select('*')
      .single();
    if (error) fail(400, error.message);
    return json(data);
  }

  if (adminPath === 'fundraising/donors' && method === 'GET') {
    const { data, error } = await db
      .from('donor_profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) fail(500, 'Could not load donors.');
    return json(data || []);
  }

  if (adminPath === 'fundraising/donations' && method === 'GET') {
    const { data, error } = await db
      .from('blockchain_donations')
      .select('*,fundraising_campaigns(title),donor_profiles(display_name,email,is_anonymous)')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) fail(500, 'Could not load donations.');
    return json(data || []);
  }

  if (adminPath === 'fundraising/treasury' && method === 'GET') {
    const { data, error } = await db
      .from('treasury_wallets')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) fail(500, 'Could not load treasury.');
    return json(data || []);
  }

  if (adminPath === 'fundraising/expenses' && method === 'GET') {
    const { data, error } = await db
      .from('fund_expenses')
      .select('*,fundraising_campaigns(title),expense_approvals(id,approver_role,decision,note,created_at)')
      .order('created_at', { ascending: false });
    if (error) fail(500, 'Could not load expenses.');
    return json(data || []);
  }

  if (adminPath === 'fundraising/audit' && method === 'GET') {
    const { data, error } = await db
      .from('fund_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) fail(500, 'Could not load audit history.');
    return json(data || []);
  }

  if (adminPath === 'fundraising/treasury' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (p.network !== 'ethereum-sepolia') {
      fail(400, 'Only Ethereum Sepolia is enabled. Mainnet is disabled.');
    }
    if (typeof p.walletAddress !== 'string' || !/^0x[a-fA-F0-9]{40}$/.test(p.walletAddress)) {
      fail(400, 'Invalid treasury wallet address.');
    }
    const owners = (
      Array.isArray(p.ownerAddresses) && p.ownerAddresses.length
        ? p.ownerAddresses
        : [p.walletAddress]
    )
      .map((x: string) => String(x).trim())
      .filter(Boolean);
    if (owners.length < 1 || owners.length > 3) {
      fail(400, 'Provide 1 to 3 owner addresses.');
    }
    if (new Set(owners.map((x: string) => x.toLowerCase())).size !== owners.length) {
      fail(400, 'Owner addresses must be unique.');
    }
    for (const owner of owners) {
      if (!/^0x[a-fA-F0-9]{40}$/.test(owner)) fail(400, 'Invalid owner address.');
    }
    const { data, error } = await db
      .from('treasury_wallets')
      .insert({
        network: 'ethereum-sepolia',
        chain_id: 11155111,
        wallet_address: p.walletAddress,
        owner_addresses: owners,
        signature_threshold: owners.length === 1 ? 1 : 2,
        wallet_type: owners.length === 1 ? 'eoa' : 'safe_multisig',
        is_active: false,
        verification_status: 'pending',
      })
      .select('*')
      .single();
    if (error) fail(400, error.message);
    return json(data);
  }

  if (adminPath === 'fundraising/treasury/verify' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (!p.treasuryId) fail(400, 'Treasury ID is invalid.');
    const { data: row, error } = await db
      .from('treasury_wallets')
      .select('*')
      .eq('id', p.treasuryId)
      .maybeSingle();
    if (error || !row) fail(404, 'Treasury configuration not found.');
    if (row.network !== 'ethereum-sepolia') fail(400, 'Only Sepolia is enabled.');

    // Single-wallet treasury: activate without Safe 2-of-3 on-chain checks.
    if (Number(row.signature_threshold) === 1 || (row.owner_addresses || []).length === 1) {
      await db.from('treasury_wallets').update({ is_active: false }).eq('network', 'ethereum-sepolia');
      const { error: updateError } = await db
        .from('treasury_wallets')
        .update({ verification_status: 'verified', is_active: true })
        .eq('id', row.id);
      if (updateError) fail(500, 'Could not activate verified treasury.');
      return json({
        success: true,
        verificationStatus: 'verified',
        isActive: true,
        threshold: 1,
        owners: row.owner_addresses,
      });
    }

    return proxyToEdgeFunction(req, path);
  }

  if (adminPath === 'fundraising/expenses' && method === 'POST') {
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (
      !str(p.category, 2, 80) ||
      !str(p.purpose, 3, 1000) ||
      !['USDC', 'PKR'].includes(p.currency) ||
      !['onchain_usdc', 'bank_transfer', 'cash', 'other'].includes(p.paymentMethod) ||
      !Number.isFinite(Number(p.amount)) ||
      Number(p.amount) <= 0
    ) {
      fail(400, 'Expense details are invalid.');
    }
    const { data, error } = await db
      .from('fund_expenses')
      .insert({
        campaign_id: p.campaignId || null,
        amount: p.amount,
        currency: p.currency,
        category: p.category,
        purpose: p.purpose,
        payment_method: p.paymentMethod,
        requested_by: user.id,
      })
      .select('*')
      .single();
    if (error) fail(400, error.message);
    return json(data);
  }

  m = adminPath.match(/^fundraising\/expenses\/([^/]+)\/approval$/);
  if (m && method === 'POST') {
    if (!['SUPER_ADMIN', 'FINANCE_MANAGER'].includes(role)) {
      fail(403, 'Only Super Admin and Finance Manager can approve expenses.');
    }
    const p = await req.json().catch(() => fail(400, 'Invalid JSON body.'));
    if (!['approved', 'rejected'].includes(p.decision)) fail(400, 'Invalid approval request.');
    const { data: expense, error } = await db
      .from('fund_expenses')
      .select('id,status,requested_by')
      .eq('id', m[1])
      .maybeSingle();
    if (error || !expense) fail(404, 'Expense not found.');
    if (expense.requested_by === user.id) fail(403, 'Requester cannot approve their own expense.');
    if (expense.status !== 'pending') fail(400, 'Only pending expenses can be decided.');
    const { error: insertError } = await db.from('expense_approvals').insert({
      expense_id: m[1],
      approver_id: user.id,
      approver_role: role,
      decision: p.decision,
      note: p.note || null,
    });
    if (insertError) fail(400, 'You may already have submitted a decision for this expense.');
    const { data: approvals } = await db
      .from('expense_approvals')
      .select('approver_role,decision')
      .eq('expense_id', m[1]);
    let status = 'pending';
    if ((approvals || []).some((x) => x.decision === 'rejected')) status = 'rejected';
    else if (
      ['SUPER_ADMIN', 'FINANCE_MANAGER'].every((r) =>
        (approvals || []).some((x) => x.approver_role === r && x.decision === 'approved'),
      )
    ) {
      status = 'approved';
    }
    if (status !== 'pending') await db.from('fund_expenses').update({ status }).eq('id', m[1]);
    return json({ success: true, status, approvals });
  }

  // On-chain verify / paid flows: forward to deployed Edge Function.
  return proxyToEdgeFunction(req, path);
}

async function proxyToEdgeFunction(req: Request, path: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base) fail(500, 'NEXT_PUBLIC_SUPABASE_URL is missing.');

  const target = `${base}/functions/v1/rkwo-api/${path}${new URL(req.url).search}`;
  const headers = new Headers();
  const auth = req.headers.get('Authorization');
  const contentType = req.headers.get('Content-Type');
  if (auth) headers.set('Authorization', auth);
  if (contentType) headers.set('Content-Type', contentType);
  if (anon) headers.set('apikey', anon);

  const init: RequestInit = { method: req.method, headers };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = await req.text();
  }

  const upstream = await fetch(target, init);
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') || 'application/json' },
  });
}
