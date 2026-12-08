import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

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
    return json(
      {
        message:
          'Donation verification requires the rkwo-api Edge Function. Run: pnpm exec supabase login && pnpm run functions:deploy',
      },
      501,
    );
  }

  if (!path.startsWith('community/admin/')) {
    return json({ message: 'RKWO endpoint not found.' }, 404);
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

  // Blockchain treasury verify / donation verify / expense paid stay on the Edge Function.
  return json(
    {
      message:
        'This admin action requires the rkwo-api Edge Function. Run: pnpm exec supabase login && pnpm run functions:deploy',
    },
    501,
  );
}
