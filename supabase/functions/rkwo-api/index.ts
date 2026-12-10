
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import {
  Contract,
  Interface,
  JsonRpcProvider,
  getAddress,
  formatUnits,
  parseUnits,
} from 'npm:ethers@6.13.5';

// =====================================================
// ENVIRONMENT
// =====================================================

const URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const RPC =
  Deno.env.get('SEPOLIA_RPC_URL') || 'https://rpc.sepolia.org';

const MIN_CONFIRMATIONS = Math.max(
  1,
  Number(Deno.env.get('SEPOLIA_MIN_CONFIRMATIONS') || 1)
);

const db = createClient(URL, SERVICE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const CHAIN = 11155111;

const USDC = getAddress(
  '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
);

const transferInterface = new Interface([
  'event Transfer(address indexed from,address indexed to,uint256 value)',
]);

const safeAbi = [
  'function getOwners() view returns (address[])',
  'function getThreshold() view returns (uint256)',
];

// =====================================================
// CORS CONFIGURATION
// =====================================================

// Local development origin is enabled by default.
// Add your production frontend URL using FRONTEND_URL.
// Multiple production URLs can be comma-separated.

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') || '*';

  return {
    'Access-Control-Allow-Origin': origin === 'null' ? '*' : origin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
    'Access-Control-Allow-Methods':
      'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

// =====================================================
// RESPONSE HELPERS
// =====================================================

class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

const json = (
  body: unknown,
  req: Request,
  status = 200
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });

const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};

const str = (v: unknown, min = 1, max = 500) =>
  typeof v === 'string' &&
  v.trim().length >= min &&
  v.trim().length <= max;

const uuid = (v: unknown) =>
  typeof v === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

const decimalToMicros = (v: unknown) => {
  const [w, f = ''] = String(v ?? '0').split('.');
  return (
    BigInt(w || '0') * 1000000n +
    BigInt((f + '000000').slice(0, 6))
  );
};

const microsToDecimal = (v: bigint) =>
  `${v / 1000000n}.${(v % 1000000n)
    .toString()
    .padStart(6, '0')}`;

async function body(req: Request) {
  try {
    return await req.json();
  } catch {
    return fail(400, 'Invalid JSON body.');
  }
}

async function bodyIfNeeded(req: Request, method: string) {
  return ['POST', 'PATCH', 'PUT'].includes(method)
    ? await body(req)
    : {};
}

// =====================================================
// AUTHENTICATION
// =====================================================

async function actor(req: Request) {
  const token = (req.headers.get('Authorization') || '')
    .replace(/^Bearer\s+/i, '');

  if (!token) {
    fail(401, 'Sign-in required.');
  }

  const { data, error } = await db.auth.getUser(token);
  const user = data.user;

  if (error || !user?.email || !user.email_confirmed_at) {
    fail(401, 'A verified account is required.');
  }

  const {
    data: profile,
    error: profileError,
  } = await db
    .from('profiles')
    .select('role,is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    !['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'].includes(
      profile.role
    )
  ) {
    fail(
      403,
      'This account is not authorized for RKWO administration.'
    );
  }

  return {
    user,
    role: profile.role as string,
  };
}

// =====================================================
// AUDIT LOGS
// =====================================================

async function audit(
  actorId: string | null,
  action: string,
  type: string,
  id: string | null,
  details: Record<string, unknown> = {}
) {
  const { error } = await db.from('fund_audit_logs').insert({
    actor_id: actorId,
    action,
    entity_type: type,
    entity_id: id,
    details,
  });

  if (error) {
    console.error('Audit write failed', error.message);
  }
}

// =====================================================
// BLOCKCHAIN PROVIDER
// =====================================================

function provider() {
  return new JsonRpcProvider(RPC, CHAIN, {
    staticNetwork: true,
  });
}

// =====================================================
// ADMIN ROUTES
// =====================================================

async function adminRoute(
  req: Request,
  path: string,
  method: string
) {
  const { user, role } = await actor(req);
  const p = await bodyIfNeeded(req, method);

  // Community overview
  if (
    path === 'community/admin/overview' &&
    method === 'GET'
  ) {
    const [d, r, pd, ur] = await Promise.all([
      db.from('blood_donor_registrations')
        .select('id', { count: 'exact', head: true }),

      db.from('blood_requests')
        .select('id', { count: 'exact', head: true }),

      db.from('blood_donor_registrations')
        .select('id', { count: 'exact', head: true })
        .eq('review_status', 'pending'),

      db.from('blood_requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new')
        .eq('urgency', 'urgent'),
    ]);

    return {
      totalDonors: d.count || 0,
      totalRequests: r.count || 0,
      pendingDonors: pd.count || 0,
      urgentRequests: ur.count || 0,
    };
  }

  // Community donors
  if (
    path === 'community/admin/donors' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('blood_donor_registrations')
      .select(
        'id,full_name,phone,blood_group,district,availability,review_status,created_at'
      )
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) fail(500, 'Could not load donor registrations.');

    return data || [];
  }

  // Community blood requests
  if (
    path === 'community/admin/blood-requests' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('blood_requests')
      .select(
        'id,contact_name,phone,blood_group,units,location,urgency,status,created_at'
      )
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) fail(500, 'Could not load blood requests.');

    return data || [];
  }

  // Update donor
  let m = path.match(
    /^community\/admin\/donors\/([^/]+)$/
  );

  if (m && method === 'PATCH') {
    const u: Record<string, unknown> = {};

    if (p.reviewStatus) u.review_status = p.reviewStatus;
    if (p.availability) u.availability = p.availability;

    if (!Object.keys(u).length) {
      fail(400, 'No valid donor fields supplied.');
    }

    const { data, error } = await db
      .from('blood_donor_registrations')
      .update(u)
      .eq('id', m[1])
      .select('id')
      .maybeSingle();

    if (error || !data) {
      fail(404, 'Donor not found or could not be updated.');
    }

    return { success: true };
  }

  // Update blood request
  m = path.match(
    /^community\/admin\/blood-requests\/([^/]+)$/
  );

  if (m && method === 'PATCH') {
    if (
      !['new', 'in_progress', 'fulfilled', 'closed'].includes(
        p.status
      )
    ) {
      fail(400, 'Invalid blood request status.');
    }

    const { data, error } = await db
      .from('blood_requests')
      .update({ status: p.status })
      .eq('id', m[1])
      .select('id')
      .maybeSingle();

    if (error || !data) {
      fail(404, 'Blood request not found or could not be updated.');
    }

    return { success: true };
  }

  // Fundraising permissions
  if (
    path === 'community/admin/fundraising/permissions' &&
    method === 'GET'
  ) {
    return {
      email: user.email,
      role,
    };
  }

  // Fundraising overview
  if (
    path === 'community/admin/fundraising/overview' &&
    method === 'GET'
  ) {
    const [c, a, d, e] = await Promise.all([
      db.from('fundraising_campaigns')
        .select('id', { count: 'exact', head: true }),

      db.from('fundraising_campaigns')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active'),

      db.from('blockchain_donations')
        .select('amount')
        .eq('status', 'confirmed'),

      db.from('fund_expenses')
        .select('amount,currency,status'),
    ]);

    const total = d.data || [];
    const expenses = e.data || [];

    const confirmed = total.reduce(
      (s, x) => s + decimalToMicros(x.amount),
      0n
    );

    const paidUsdc = expenses
      .filter(
        (x) => x.status === 'paid' && x.currency === 'USDC'
      )
      .reduce(
        (s, x) => s + decimalToMicros(x.amount),
        0n
      );

    const paidPkr = expenses
      .filter(
        (x) => x.status === 'paid' && x.currency === 'PKR'
      )
      .reduce((s, x) => s + Number(x.amount), 0);

    return {
      totalCampaigns: c.count || 0,
      activeCampaigns: a.count || 0,
      totalDonations: total.length,
      confirmedUsdc: microsToDecimal(confirmed),
      utilizedUsdc: microsToDecimal(paidUsdc),
      availableUsdc: microsToDecimal(confirmed - paidUsdc),
      utilizedPkr: paidPkr,
      pendingExpenses: expenses.filter(
        (x) => x.status === 'pending'
      ).length,
    };
  }

  // Fundraising campaigns
  if (
    path === 'community/admin/fundraising/campaigns' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('fundraising_campaigns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) fail(500, 'Could not load campaigns.');

    const { data: donations } = await db
      .from('blockchain_donations')
      .select('campaign_id,amount')
      .eq('status', 'confirmed');

    const totals = new Map<string, bigint>();

    for (const x of donations || []) {
      totals.set(
        x.campaign_id,
        (totals.get(x.campaign_id) || 0n) +
          decimalToMicros(x.amount)
      );
    }

    return (data || []).map((x) => ({
      ...x,
      raised_amount: microsToDecimal(
        totals.get(x.id) || 0n
      ),
      donation_count: (donations || []).filter(
        (d) => d.campaign_id === x.id
      ).length,
    }));
  }

  // Create campaign
  if (
    path === 'community/admin/fundraising/campaigns' &&
    method === 'POST'
  ) {
    if (
      !str(p.slug, 2, 100) ||
      !str(p.title, 3, 160) ||
      !str(p.description, 3, 5000) ||
      !str(p.category, 2, 80)
    ) {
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

    await audit(
      user.id,
      'campaign.created',
      'fundraising_campaign',
      data.id
    );

    return data;
  }

  // Update campaign
  m = path.match(
    /^community\/admin\/fundraising\/campaigns\/([^/]+)$/
  );

  if (m && method === 'PATCH') {
    if (
      !['draft', 'active', 'paused', 'completed', 'archived']
        .includes(p.status)
    ) {
      fail(400, 'Invalid campaign status.');
    }

    const { data, error } = await db
      .from('fundraising_campaigns')
      .update({ status: p.status })
      .eq('id', m[1])
      .select('*')
      .single();

    if (error) fail(400, error.message);

    await audit(
      user.id,
      'campaign.updated',
      'fundraising_campaign',
      m[1],
      { status: p.status }
    );

    return data;
  }

  // Fundraising donors
  if (
    path === 'community/admin/fundraising/donors' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('donor_profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) fail(500, 'Could not load donors.');

    return data || [];
  }

  // Fundraising donations
  if (
    path === 'community/admin/fundraising/donations' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('blockchain_donations')
      .select(
        '*,fundraising_campaigns(title),donor_profiles(display_name,email,is_anonymous)'
      )
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) fail(500, 'Could not load donations.');

    return data || [];
  }

  // Treasury
  if (
    path === 'community/admin/fundraising/treasury' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('treasury_wallets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) fail(500, 'Could not load treasury.');

    return data || [];
  }

  // Create treasury
  if (
    path === 'community/admin/fundraising/treasury' &&
    method === 'POST'
  ) {
    if (p.network !== 'ethereum-sepolia') {
      fail(400, 'Only Ethereum Sepolia is enabled. Mainnet is disabled.');
    }

    let walletAddress: string;
    try {
      walletAddress = getAddress(p.walletAddress);
    } catch {
      fail(400, 'Invalid Ethereum address.');
    }

    const rawOwners = Array.isArray(p.ownerAddresses) && p.ownerAddresses.length
      ? p.ownerAddresses
      : [walletAddress];

    let owners: string[];
    try {
      owners = rawOwners.map((x: string) => getAddress(x));
    } catch {
      fail(400, 'Invalid Ethereum address.');
    }

    if (owners.length < 1 || owners.length > 3) {
      fail(400, 'Provide 1 to 3 owner addresses.');
    }

    if (new Set(owners.map((x) => x.toLowerCase())).size !== owners.length) {
      fail(400, 'Owner addresses must be unique.');
    }

    const { data, error } = await db
      .from('treasury_wallets')
      .insert({
        network: 'ethereum-sepolia',
        chain_id: CHAIN,
        wallet_address: walletAddress,
        owner_addresses: owners,
        signature_threshold: owners.length === 1 ? 1 : 2,
        wallet_type: owners.length === 1 ? 'eoa' : 'safe_multisig',
        is_active: false,
        verification_status: 'pending',
      })
      .select('*')
      .single();

    if (error) fail(400, error.message);

    await audit(
      user.id,
      'treasury.created',
      'treasury_wallet',
      data.id
    );

    return data;
  }

  // Verify treasury
  if (
    path === 'community/admin/fundraising/treasury/verify' &&
    method === 'POST'
  ) {
    if (role !== 'SUPER_ADMIN') {
      fail(
        403,
        'Only Super Admin can verify treasury configuration.'
      );
    }

    if (!uuid(p.treasuryId)) {
      fail(400, 'Treasury ID is invalid.');
    }

    const { data: row, error } = await db
      .from('treasury_wallets')
      .select('*')
      .eq('id', p.treasuryId)
      .maybeSingle();

    if (error || !row) {
      fail(404, 'Treasury configuration not found.');
    }

    if (row.network !== 'ethereum-sepolia') {
      fail(400, 'Only Sepolia is enabled.');
    }

    const expected = (row.owner_addresses as string[]).map(getAddress).sort();
    const isSingleWallet =
      Number(row.signature_threshold) === 1 || expected.length === 1;
    let verifiedOwners = expected;
    const verifiedThreshold = Number(row.signature_threshold) || (isSingleWallet ? 1 : 2);

    if (!isSingleWallet) {
      const rpc = provider();
      const net = await rpc.getNetwork();

      if (Number(net.chainId) !== CHAIN) {
        fail(400, 'RPC is not Ethereum Sepolia.');
      }

      const safe = new Contract(
        getAddress(row.wallet_address),
        safeAbi,
        rpc
      );

      const [owners, threshold, code] = await Promise.all([
        safe.getOwners(),
        safe.getThreshold(),
        rpc.getCode(row.wallet_address),
      ]);

      const actual = (owners as string[]).map(getAddress).sort();

      if (
        code === '0x' ||
        Number(threshold) !== verifiedThreshold ||
        actual.length !== expected.length ||
        expected.join().toLowerCase() !== actual.join().toLowerCase()
      ) {
        fail(
          400,
          'On-chain Safe owners or threshold do not match.'
        );
      }
      verifiedOwners = actual;
    }

    await db
      .from('treasury_wallets')
      .update({ is_active: false })
      .eq('network', 'ethereum-sepolia');

    const { error: updateError } = await db
      .from('treasury_wallets')
      .update({
        verification_status: 'verified',
        is_active: true,
      })
      .eq('id', row.id);

    if (updateError) {
      fail(500, 'Could not activate verified treasury.');
    }

    await audit(
      user.id,
      'treasury.verified',
      'treasury_wallet',
      row.id,
      { owners: verifiedOwners, threshold: verifiedThreshold }
    );

    return {
      success: true,
      verificationStatus: 'verified',
      isActive: true,
      threshold: verifiedThreshold,
      owners: verifiedOwners,
    };
  }

  // Expenses
  if (
    path === 'community/admin/fundraising/expenses' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('fund_expenses')
      .select(
        '*,fundraising_campaigns(title),expense_approvals(id,approver_role,decision,note,created_at)'
      )
      .order('created_at', { ascending: false });

    if (error) fail(500, 'Could not load expenses.');

    return data || [];
  }

  // Create expense
  if (
    path === 'community/admin/fundraising/expenses' &&
    method === 'POST'
  ) {
    if (
      !str(p.category, 2, 80) ||
      !str(p.purpose, 3, 1000) ||
      !['USDC', 'PKR'].includes(p.currency) ||
      ![
        'onchain_usdc',
        'bank_transfer',
        'cash',
        'other',
      ].includes(p.paymentMethod) ||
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

    await audit(
      user.id,
      'expense.created',
      'fund_expense',
      data.id
    );

    return data;
  }

  // Expense approval
  m = path.match(
    /^community\/admin\/fundraising\/expenses\/([^/]+)\/approval$/
  );

  if (m && method === 'POST') {
    if (!['SUPER_ADMIN', 'FINANCE_MANAGER'].includes(role)) {
      fail(
        403,
        'Only Super Admin and Finance Manager can approve expenses.'
      );
    }

    if (
      !['approved', 'rejected'].includes(p.decision) ||
      !uuid(m[1])
    ) {
      fail(400, 'Invalid approval request.');
    }

    const {
      data: expense,
      error,
    } = await db
      .from('fund_expenses')
      .select('id,status,requested_by')
      .eq('id', m[1])
      .maybeSingle();

    if (error || !expense) {
      fail(404, 'Expense not found.');
    }

    if (expense.requested_by === user.id) {
      fail(403, 'Requester cannot approve their own expense.');
    }

    if (expense.status !== 'pending') {
      fail(400, 'Only pending expenses can be decided.');
    }

    const { error: insertError } = await db
      .from('expense_approvals')
      .insert({
        expense_id: m[1],
        approver_id: user.id,
        approver_role: role,
        decision: p.decision,
        note: p.note || null,
      });

    if (insertError) {
      fail(
        400,
        'You may already have submitted a decision for this expense.'
      );
    }

    const { data: approvals } = await db
      .from('expense_approvals')
      .select('approver_role,decision')
      .eq('expense_id', m[1]);

    let status = 'pending';

    if (
      (approvals || []).some(
        (x) => x.decision === 'rejected'
      )
    ) {
      status = 'rejected';
    } else if (
      ['SUPER_ADMIN', 'FINANCE_MANAGER'].every((r) =>
        (approvals || []).some(
          (x) =>
            x.approver_role === r &&
            x.decision === 'approved'
        )
      )
    ) {
      status = 'approved';
    }

    if (status !== 'pending') {
      await db
        .from('fund_expenses')
        .update({ status })
        .eq('id', m[1]);
    }

    await audit(
      user.id,
      `expense.${p.decision}`,
      'fund_expense',
      m[1],
      { role, status }
    );

    return {
      success: true,
      status,
      approvals,
    };
  }

  // Mark expense paid
  m = path.match(
    /^community\/admin\/fundraising\/expenses\/([^/]+)\/paid$/
  );

  if (m && method === 'POST') {
    if (!['SUPER_ADMIN', 'FINANCE_MANAGER'].includes(role)) {
      fail(403, 'Only approvers can mark expenses paid.');
    }

    const { data: e, error } = await db
      .from('fund_expenses')
      .select('*')
      .eq('id', m[1])
      .maybeSingle();

    if (error || !e) {
      fail(404, 'Expense not found.');
    }

    if (e.status !== 'approved') {
      fail(
        400,
        'Both required approvals are needed before payment.'
      );
    }

    let recipient: string | null = null;

    if (e.payment_method === 'onchain_usdc') {
      if (
        e.currency !== 'USDC' ||
        !p.paymentTxHash ||
        !p.recipientAddress
      ) {
        fail(
          400,
          'On-chain payment needs a transaction hash and recipient.'
        );
      }

      const { data: t } = await db
        .from('treasury_wallets')
        .select('wallet_address')
        .eq('network', 'ethereum-sepolia')
        .eq('is_active', true)
        .eq('verification_status', 'verified')
        .maybeSingle();

      if (!t) {
        fail(400, 'No verified Safe treasury.');
      }

      const rpc = provider();

      const [receipt, block] = await Promise.all([
        rpc.getTransactionReceipt(p.paymentTxHash),
        rpc.getBlockNumber(),
      ]);

      if (
        !receipt ||
        receipt.status !== 1 ||
        block - receipt.blockNumber + 1 < MIN_CONFIRMATIONS
      ) {
        fail(
          400,
          'Payment transaction is missing, failed, or not sufficiently confirmed.'
        );
      }

      recipient = getAddress(p.recipientAddress);

      const safe = getAddress(t.wallet_address);
      const amount = parseUnits(String(e.amount), 6);

      const matched = receipt.logs.some((log) => {
        if (
          log.address.toLowerCase() !== USDC.toLowerCase()
        ) {
          return false;
        }

        try {
          const ev = transferInterface.parseLog(log);

          return (
            !!ev &&
            getAddress(ev.args.from) === safe &&
            getAddress(ev.args.to) === recipient &&
            ev.args.value === amount
          );
        } catch {
          return false;
        }
      });

      if (!matched) {
        fail(
          400,
          'Transaction does not prove the exact USDC transfer from RKWO Safe.'
        );
      }
    } else if (!str(p.paymentReference, 1, 300)) {
      fail(400, 'A payment reference is required.');
    }

    const { error: updateError } = await db
      .from('fund_expenses')
      .update({
        status: 'paid',
        payment_tx_hash: p.paymentTxHash || null,
        payment_recipient_address: recipient,
        payment_reference: p.paymentReference || null,
        paid_by: user.id,
        paid_at: new Date().toISOString(),
      })
      .eq('id', m[1]);

    if (updateError) {
      fail(500, 'Could not mark expense paid.');
    }

    await audit(
      user.id,
      'expense.paid',
      'fund_expense',
      m[1],
      {
        amount: e.amount,
        currency: e.currency,
        txHash: p.paymentTxHash || null,
      }
    );

    return {
      success: true,
      status: 'paid',
    };
  }

  // Expense approvals
  m = path.match(
    /^community\/admin\/fundraising\/expenses\/([^/]+)\/approvals$/
  );

  if (m && method === 'GET') {
    const { data, error } = await db
      .from('expense_approvals')
      .select(
        'id,approver_role,decision,note,created_at'
      )
      .eq('expense_id', m[1])
      .order('created_at');

    if (error) fail(500, 'Could not load approvals.');

    return data || [];
  }

  // Audit history
  if (
    path === 'community/admin/fundraising/audit' &&
    method === 'GET'
  ) {
    const { data, error } = await db
      .from('fund_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) fail(500, 'Could not load audit history.');

    return data || [];
  }

  return fail(404, 'RKWO endpoint not found.');
}

// =====================================================
// MAIN REQUEST HANDLER
// =====================================================

async function handle(req: Request) {
  // CORS preflight must be handled before authentication.
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(req),
    });
  }

  const url = new URL(req.url);

  const path = url.pathname
    .replace(/^\/functions\/v1\/rkwo-api\/?/, '')
    .replace(/^\//, '');

  const method = req.method;

  try {
    // Public donor registration
    if (
      path === 'community/donors' &&
      method === 'POST'
    ) {
      const p = await body(req);

      if (
        !str(p.fullName, 2, 100) ||
        !str(p.phone, 7, 30) ||
        ![
          'A+', 'A-', 'B+', 'B-',
          'AB+', 'AB-', 'O+', 'O-',
        ].includes(p.bloodGroup) ||
        !str(p.district, 2, 100)
      ) {
        fail(400, 'Donor registration details are invalid.');
      }

      const { error } = await db
        .from('blood_donor_registrations')
        .insert({
          full_name: p.fullName.trim(),
          phone: p.phone.trim(),
          blood_group: p.bloodGroup,
          district: p.district.trim(),
          availability: p.availability || 'available',
        });

      if (error) {
        fail(500, 'Could not save donor registration.');
      }

      return json(
        {
          success: true,
          message: 'Donor registration received.',
        },
        req
      );
    }

    // Public blood requests
    if (
      path === 'community/blood-requests' &&
      method === 'POST'
    ) {
      const p = await body(req);

      if (
        !str(p.contactName, 2, 100) ||
        !str(p.phone, 7, 30) ||
        ![
          'A+', 'A-', 'B+', 'B-',
          'AB+', 'AB-', 'O+', 'O-',
        ].includes(p.bloodGroup) ||
        !Number.isInteger(Number(p.units)) ||
        Number(p.units) < 1 ||
        Number(p.units) > 20 ||
        !str(p.location, 3, 180)
      ) {
        fail(400, 'Blood request details are invalid.');
      }

      const { error } = await db
        .from('blood_requests')
        .insert({
          contact_name: p.contactName.trim(),
          phone: p.phone.trim(),
          blood_group: p.bloodGroup,
          units: Number(p.units),
          location: p.location.trim(),
          urgency: p.urgency || 'urgent',
        });

      if (error) {
        fail(500, 'Could not submit blood request.');
      }

      return json(
        {
          success: true,
          message: 'Blood support request received.',
        },
        req
      );
    }

    // Public campaigns
    if (
      path === 'community/fundraising/public-campaigns' &&
      method === 'GET'
    ) {
      const { data, error } = await db
        .from('fundraising_campaigns')
        .select(
          'id,slug,title,description,category,goal_amount,currency'
        )
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        fail(500, 'Could not load campaigns.');
      }

      const { data: ds } = await db
        .from('blockchain_donations')
        .select('campaign_id,amount')
        .eq('status', 'confirmed');

      const totals = new Map<string, bigint>();

      for (const d of ds || []) {
        totals.set(
          d.campaign_id,
          (totals.get(d.campaign_id) || 0n) +
            decimalToMicros(d.amount)
        );
      }

      return json(
        (data || []).map((c) => ({
          ...c,
          raised_amount: microsToDecimal(
            totals.get(c.id) || 0n
          ),
        })),
        req
      );
    }

    // Public treasury
    if (
      path === 'community/fundraising/public-treasury' &&
      method === 'GET'
    ) {
      const { data, error } = await db
        .from('treasury_wallets')
        .select('wallet_address')
        .eq('network', 'ethereum-sepolia')
        .eq('verification_status', 'verified')
        .eq('is_active', true)
        .maybeSingle();

      if (error) {
        fail(500, 'Could not load treasury.');
      }

      return json(
        {
          network: 'ethereum-sepolia',
          chainId: CHAIN,
          usdcAddress: USDC,
          treasuryAddress: data?.wallet_address || null,
          ready: !!data?.wallet_address,
        },
        req
      );
    }

    // Verify donations
    if (
      path === 'community/fundraising/donations/verify' &&
      method === 'POST'
    ) {
      const p = await body(req);

      if (
        !uuid(p.campaignId) ||
        !/^0x[a-fA-F0-9]{64}$/.test(p.txHash || '')
      ) {
        fail(400, 'Campaign or transaction hash is invalid.');
      }

      if (p.isAnonymous && (p.displayName || p.email)) {
        fail(
          400,
          'Anonymous donations cannot include name or email.'
        );
      }

      const [{ data: c }, { data: t }] = await Promise.all([
        db
          .from('fundraising_campaigns')
          .select('id,title,status')
          .eq('id', p.campaignId)
          .maybeSingle(),

        db
          .from('treasury_wallets')
          .select('wallet_address')
          .eq('network', 'ethereum-sepolia')
          .eq('is_active', true)
          .eq('verification_status', 'verified')
          .maybeSingle(),
      ]);

      if (!c || c.status !== 'active' || !t) {
        fail(
          400,
          'Campaign or verified RKWO Sepolia treasury is unavailable.'
        );
      }

      const rpc = provider();

      const [receipt, tx, block] = await Promise.all([
        rpc.getTransactionReceipt(p.txHash),
        rpc.getTransaction(p.txHash),
        rpc.getBlockNumber(),
      ]);

      if (!receipt || !tx || receipt.status !== 1) {
        fail(
          400,
          'Sepolia transaction was not found or failed.'
        );
      }

      const confirmations =
        block - receipt.blockNumber + 1;

      if (confirmations < MIN_CONFIRMATIONS) {
        fail(
          400,
          `Transaction needs ${MIN_CONFIRMATIONS} confirmations.`
        );
      }

      const treasury = getAddress(t.wallet_address);
      const sender = getAddress(tx.from);

      const matches = receipt.logs
        .filter(
          (l) =>
            l.address.toLowerCase() === USDC.toLowerCase()
        )
        .map((log) => ({
          log,
          ev: (() => {
            try {
              return transferInterface.parseLog(log);
            } catch {
              return null;
            }
          })(),
        }))
        .filter(
          (x) =>
            x.ev &&
            getAddress(x.ev.args.from) === sender &&
            getAddress(x.ev.args.to) === treasury &&
            x.ev.args.value > 0n
        );

      if (!matches.length) {
        fail(
          400,
          'No official Sepolia USDC transfer to RKWO Safe was found.'
        );
      }

      const { data: dupe } = await db
        .from('blockchain_donations')
        .select('id')
        .eq('network', 'ethereum-sepolia')
        .eq('tx_hash', p.txHash)
        .limit(1);

      if (dupe?.length) {
        fail(409, 'This transaction has already been recorded.');
      }

      const {
        data: donor,
        error: de,
      } = await db
        .from('donor_profiles')
        .insert({
          display_name: p.isAnonymous
            ? null
            : p.displayName || null,
          email: p.isAnonymous
            ? null
            : p.email || null,
          is_anonymous: !!p.isAnonymous,
          consent_to_contact:
            !p.isAnonymous && !!p.consentToContact,
        })
        .select('id')
        .single();

      if (de) {
        fail(500, 'Could not save donor record.');
      }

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

        if (error) {
          fail(
            409,
            'Donation log already recorded or could not be saved.'
          );
        }

        inserted.push(data);

        await audit(
          null,
          'donation.verified',
          'blockchain_donation',
          data.id,
          {
            campaignId: p.campaignId,
            txHash: p.txHash,
            amount,
          }
        );
      }

      return json(
        {
          success: true,
          network: 'ethereum-sepolia',
          campaign: c.title,
          donorWallet: sender,
          confirmations,
          donations: inserted,
          explorerUrl:
            `https://sepolia.etherscan.io/tx/${p.txHash}`,
        },
        req
      );
    }

    // Admin endpoints
    if (path.startsWith('community/admin/')) {
      return json(
        await adminRoute(req, path, method),
        req
      );
    }

    return json(
      { message: 'RKWO endpoint not found.' },
      req,
      404
    );
  } catch (e) {
    const status =
      e instanceof HttpError ? e.status : 500;

    const message =
      e instanceof Error
        ? e.message
        : 'Unexpected server error.';

    console.error('[rkwo-api]', status, message);

    return json(
      {
        message:
          status === 500
            ? 'The RKWO service could not complete this request.'
            : message,
      },
      req,
      status
    );
  }
}

// =====================================================
// START SERVER
// =====================================================

Deno.serve(handle);
