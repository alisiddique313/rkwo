import { BadRequestException, Injectable, ServiceUnavailableException, UnauthorizedException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

const bloodGroup = z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
const phone = z.string().trim().min(7).max(30);
function decimalToMicros(value: unknown): bigint { const [whole, fraction=''] = String(value ?? '0').split('.'); return BigInt(whole || '0') * 1_000_000n + BigInt((fraction + '000000').slice(0,6)); }
function microsToDecimal(value: bigint): string { const negative=value<0n; const n=negative?-value:value; return `${negative?'-':''}${n/1_000_000n}.${(n%1_000_000n).toString().padStart(6,'0')}`; }

@Injectable()
export class CommunityService {
  private client(): SupabaseClient {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new ServiceUnavailableException('Community registration is not configured yet.');
    return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async registerDonor(input: unknown) {
    const parsed = z.object({
      fullName: z.string().trim().min(2).max(100), phone,
      bloodGroup, district: z.string().trim().min(2).max(100),
      availability: z.enum(['available', 'limited', 'unavailable']).default('available'),
    }).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { error } = await this.client().from('blood_donor_registrations').insert({
      full_name: parsed.data.fullName, phone: parsed.data.phone,
      blood_group: parsed.data.bloodGroup, district: parsed.data.district,
      availability: parsed.data.availability,
    });
    if (error) { console.error('[RKWO] Donor insert failed:', error.message, error.code); throw new ServiceUnavailableException('Could not save donor registration. Check the API Supabase configuration and database migration.'); }
    return { success: true, message: 'Donor registration received.' };
  }

  async createBloodRequest(input: unknown) {
    const parsed = z.object({
      contactName: z.string().trim().min(2).max(100), phone,
      bloodGroup, units: z.coerce.number().int().min(1).max(20),
      location: z.string().trim().min(3).max(180),
      urgency: z.enum(['urgent', 'today', 'scheduled']).default('urgent'),
    }).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { error } = await this.client().from('blood_requests').insert({
      contact_name: parsed.data.contactName, phone: parsed.data.phone,
      blood_group: parsed.data.bloodGroup, units: parsed.data.units,
      location: parsed.data.location, urgency: parsed.data.urgency,
    });
    if (error) { console.error('[RKWO] Blood request insert failed:', error.message, error.code); throw new ServiceUnavailableException('Could not submit blood request. Check the API Supabase configuration and database migration.'); }
    return { success: true, message: 'Blood support request received.' };
  }

  private async requireAdmin(token: string) {
    if (!token) throw new UnauthorizedException('Admin sign-in is required.');
    const client = this.client();
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user?.email || !data.user.email_confirmed_at) {
      throw new UnauthorizedException('Your session is invalid or your email is not verified.');
    }
    const allowed = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    if (!allowed.includes(data.user.email.toLowerCase())) {
      throw new ForbiddenException('This account is not authorized as an RKWO administrator.');
    }
    return data.user;
  }

  async adminOverview(token: string) {
    await this.requireAdmin(token);
    const client = this.client();
    const [donors, requests, pendingDonors, urgentRequests] = await Promise.all([
      client.from('blood_donor_registrations').select('id', { count: 'exact', head: true }),
      client.from('blood_requests').select('id', { count: 'exact', head: true }),
      client.from('blood_donor_registrations').select('id', { count: 'exact', head: true }).eq('review_status', 'pending'),
      client.from('blood_requests').select('id', { count: 'exact', head: true }).eq('status', 'new').eq('urgency', 'urgent'),
    ]);
    const failed = [donors, requests, pendingDonors, urgentRequests].find((result) => result.error);
    if (failed?.error) {
      console.error('[RKWO] Admin overview query failed:', failed.error.message, failed.error.code);
      throw new ServiceUnavailableException('Could not load dashboard data. Verify that the RKWO SQL migration has been applied.');
    }
    return {
      totalDonors: donors.count || 0,
      totalRequests: requests.count || 0,
      pendingDonors: pendingDonors.count || 0,
      urgentRequests: urgentRequests.count || 0,
    };
  }

  async adminDonors(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('blood_donor_registrations')
      .select('id,full_name,phone,blood_group,district,availability,review_status,created_at')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error('[RKWO] Admin donors query failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load donor registrations.');
    }
    return data || [];
  }

  async adminRequests(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('blood_requests')
      .select('id,contact_name,phone,blood_group,units,location,urgency,status,created_at')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error('[RKWO] Admin requests query failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load blood requests.');
    }
    return data || [];
  }

  async updateDonor(token: string, id: string, input: unknown) {
    await this.requireAdmin(token);
    const parsed = z.object({
      reviewStatus: z.enum(['pending', 'verified', 'declined']).optional(),
      availability: z.enum(['available', 'limited', 'unavailable']).optional(),
    }).refine((value) => Object.keys(value).length > 0).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const update: Record<string, string> = {};
    if (parsed.data.reviewStatus) update.review_status = parsed.data.reviewStatus;
    if (parsed.data.availability) update.availability = parsed.data.availability;
    const { data, error } = await this.client().from('blood_donor_registrations')
      .update(update).eq('id', id).select('id').maybeSingle();
    if (error) {
      console.error('[RKWO] Donor update failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not update donor.');
    }
    if (!data) throw new NotFoundException('Donor record not found.');
    return { success: true };
  }

  async updateBloodRequest(token: string, id: string, input: unknown) {
    await this.requireAdmin(token);
    const parsed = z.object({
      status: z.enum(['new', 'in_progress', 'fulfilled', 'closed']),
    }).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { data, error } = await this.client().from('blood_requests')
      .update({ status: parsed.data.status }).eq('id', id).select('id').maybeSingle();
    if (error) {
      console.error('[RKWO] Blood request update failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not update blood request.');
    }
    if (!data) throw new NotFoundException('Blood request not found.');
    return { success: true };
  }

  private async audit(actorId: string, action: string, entityType: string, entityId: string | null, details: Record<string, unknown> = {}) {
    const { error } = await this.client().from('fund_audit_logs').insert({
      actor_id: actorId, action, entity_type: entityType, entity_id: entityId, details,
    });
    if (error) {
      console.error('[RKWO] Fund audit insert failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not write the fundraising audit record.');
    }
  }

  async fundraisingOverview(token: string) {
    await this.requireAdmin(token);
    const client = this.client();
    const [campaigns, activeCampaigns, donations, confirmedDonations, expenses] = await Promise.all([
      client.from('fundraising_campaigns').select('id', { count: 'exact', head: true }),
      client.from('fundraising_campaigns').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      client.from('blockchain_donations').select('id', { count: 'exact', head: true }),
      client.from('blockchain_donations').select('amount').eq('status', 'confirmed'),
      client.from('fund_expenses').select('amount,currency,status'),
    ]);
    const failed = [campaigns, activeCampaigns, donations, confirmedDonations, expenses].find((r) => r.error);
    if (failed?.error) {
      console.error('[RKWO] Fundraising overview failed:', failed.error.message, failed.error.code);
      throw new ServiceUnavailableException('Fundraising database is not ready. Apply the Phase 1 Supabase migration.');
    }
    const totalConfirmedUsdc = (confirmedDonations.data || []).reduce((sum, row) => sum + decimalToMicros(row.amount), 0n);
    const pendingExpenses = (expenses.data || []).filter((row) => row.status === 'pending').length;
    const utilizedUsdc = (expenses.data || []).filter((row) => row.status === 'paid' && row.currency === 'USDC').reduce((sum,row) => sum + decimalToMicros(row.amount),0n);
    const utilizedPkr = (expenses.data || []).filter((row) => row.status === 'paid' && row.currency === 'PKR').reduce((sum,row) => sum + decimalToMicros(row.amount),0n);
    return {
      totalCampaigns: campaigns.count || 0,
      activeCampaigns: activeCampaigns.count || 0,
      totalDonations: donations.count || 0,
      confirmedUsdc: microsToDecimal(totalConfirmedUsdc),
      utilizedUsdc: microsToDecimal(utilizedUsdc),
      availableUsdc: microsToDecimal(totalConfirmedUsdc-utilizedUsdc),
      utilizedPkr: microsToDecimal(utilizedPkr),
      pendingExpenses,
      blockchainEnabled: Boolean(process.env.SEPOLIA_RPC_URL),
      network: 'ethereum-sepolia',
    };
  }

  async fundraisingCampaigns(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('fundraising_campaigns')
      .select('id,slug,title,description,category,goal_amount,currency,status,restricted_use,starts_at,ends_at,created_at,updated_at')
      .order('created_at', { ascending: false }).limit(300);
    if (error) {
      console.error('[RKWO] Campaign list failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load fundraising campaigns. Apply the Phase 1 migration if needed.');
    }
    const {data:donationRows,error:donationError}=await this.client().from('blockchain_donations').select('campaign_id,amount').eq('status','confirmed');
    if(donationError) throw new ServiceUnavailableException('Could not calculate campaign fundraising totals.');
    const totals=new Map<string,{amount:bigint,count:number}>();
    for(const row of donationRows||[]){const current=totals.get(row.campaign_id)||{amount:0n,count:0};current.amount+=decimalToMicros(row.amount);current.count+=1;totals.set(row.campaign_id,current);}
    return (data||[]).map((campaign)=>({...campaign,raised_amount:microsToDecimal(totals.get(campaign.id)?.amount||0n),donation_count:totals.get(campaign.id)?.count||0}));
  }

  async createFundraisingCampaign(token: string, input: unknown) {
    const user = await this.requireAdmin(token);
    const parsed = z.object({
      slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      title: z.string().trim().min(3).max(120),
      description: z.string().max(5000).default(''),
      category: z.enum(['general','education','medical','food','emergency','blood_support','other']).default('general'),
      goalAmount: z.preprocess((v) => v === null || v === '' ? null : Number(v), z.number().positive().max(1_000_000_000).nullable()).optional(),
      status: z.enum(['draft','active','paused','completed','archived']).default('draft'),
      restrictedUse: z.boolean().default(false),
    }).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { data, error } = await this.client().from('fundraising_campaigns').insert({
      slug: parsed.data.slug, title: parsed.data.title, description: parsed.data.description,
      category: parsed.data.category, goal_amount: parsed.data.goalAmount ?? null,
      status: parsed.data.status, restricted_use: parsed.data.restrictedUse, created_by: user.id,
    }).select('id,slug,title,status').single();
    if (error) {
      if (error.code === '23505') throw new BadRequestException('A campaign with this URL slug already exists.');
      console.error('[RKWO] Campaign create failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not create campaign.');
    }
    await this.audit(user.id, 'campaign.created', 'fundraising_campaign', data.id, { slug: data.slug, status: data.status });
    return { success: true, campaign: data };
  }

  async updateFundraisingCampaign(token: string, id: string, input: unknown) {
    const user = await this.requireAdmin(token);
    const parsed = z.object({
      title: z.string().trim().min(3).max(120).optional(),
      description: z.string().max(5000).optional(),
      category: z.enum(['general','education','medical','food','emergency','blood_support','other']).optional(),
      goalAmount: z.preprocess((v) => v === null || v === '' ? null : Number(v), z.number().positive().max(1_000_000_000).nullable()).optional(),
      status: z.enum(['draft','active','paused','completed','archived']).optional(),
      restrictedUse: z.boolean().optional(),
    }).refine((v) => Object.keys(v).length > 0).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const update: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) update.title = parsed.data.title;
    if (parsed.data.description !== undefined) update.description = parsed.data.description;
    if (parsed.data.category !== undefined) update.category = parsed.data.category;
    if (parsed.data.goalAmount !== undefined) update.goal_amount = parsed.data.goalAmount;
    if (parsed.data.status !== undefined) update.status = parsed.data.status;
    if (parsed.data.restrictedUse !== undefined) update.restricted_use = parsed.data.restrictedUse;
    const { data, error } = await this.client().from('fundraising_campaigns').update(update).eq('id', id).select('id,status').maybeSingle();
    if (error) {
      console.error('[RKWO] Campaign update failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not update campaign.');
    }
    if (!data) throw new NotFoundException('Campaign not found.');
    await this.audit(user.id, 'campaign.updated', 'fundraising_campaign', id, update);
    return { success: true };
  }

  async fundraisingDonors(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('donor_profiles')
      .select('id,display_name,email,is_anonymous,consent_to_contact,created_at')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error('[RKWO] Fundraising donor list failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load fundraising donor records.');
    }
    return data || [];
  }

  async fundraisingDonations(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('blockchain_donations')
      .select('id,campaign_id,network,chain_id,token_symbol,tx_hash,log_index,block_number,donor_wallet_address,treasury_wallet_address,amount,status,confirmation_count,verified_at,created_at,fundraising_campaigns(title)')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error('[RKWO] Donation list failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load donation records.');
    }
    return data || [];
  }

  async fundraisingTreasury(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('treasury_wallets')
      .select('id,network,chain_id,wallet_address,wallet_type,verification_status,signature_threshold,owner_addresses,is_active,created_at')
      .order('created_at', { ascending: false }).limit(20);
    if (error) {
      console.error('[RKWO] Treasury list failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load treasury configuration.');
    }
    return data || [];
  }

  async createTreasuryConfiguration(token: string, input: unknown) {
    const user = await this.requireAdmin(token);
    const parsed = z.object({
      network: z.enum(['ethereum-sepolia','ethereum-mainnet']),
      walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
      ownerAddresses: z.array(z.string().regex(/^0x[a-fA-F0-9]{40}$/)).length(3),
      isActive: z.boolean().default(false),
    }).refine((v) => new Set(v.ownerAddresses.map((x) => x.toLowerCase())).size === 3, { message: 'All three Safe owners must be different.' }).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    if (parsed.data.network === 'ethereum-mainnet') {
      throw new BadRequestException('Mainnet treasury configuration is disabled until the security and compliance gate is approved.');
    }
    const { data, error } = await this.client().from('treasury_wallets').insert({
      network: parsed.data.network, chain_id: 11155111, wallet_address: parsed.data.walletAddress,
      wallet_type: 'safe_multisig', verification_status: 'pending', signature_threshold: 2,
      owner_addresses: parsed.data.ownerAddresses, is_active: false,
    }).select('id,network,wallet_address,signature_threshold,is_active').single();
    if (error) {
      console.error('[RKWO] Treasury create failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not save treasury configuration.');
    }
    await this.audit(user.id, 'treasury.configured', 'treasury_wallet', data.id, { network: data.network, walletAddress: data.wallet_address, threshold: 2 });
    return { success: true, treasury: data };
  }

  async fundraisingExpenses(token: string) {
    await this.requireAdmin(token);
    const { data, error } = await this.client().from('fund_expenses')
      .select('id,campaign_id,amount,currency,category,purpose,payment_method,payment_tx_hash,payment_recipient_address,payment_reference,paid_by,paid_at,receipt_path,status,requested_by,created_at,fundraising_campaigns(title)')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error('[RKWO] Expense list failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not load fund utilization records.');
    }
    return data || [];
  }

  async createFundExpense(token: string, input: unknown) {
    const user = await this.requireAdmin(token);
    const parsed = z.object({
      campaignId: z.string().uuid().nullable().optional(),
      amount: z.coerce.number().positive().max(1_000_000_000),
      currency: z.enum(['USDC','PKR']),
      category: z.string().trim().min(2).max(80),
      purpose: z.string().trim().min(3).max(1000),
      paymentMethod: z.enum(['onchain_usdc','bank_transfer','cash','other']),
    }).refine((v) => v.paymentMethod !== 'onchain_usdc' || v.currency === 'USDC', { message: 'On-chain USDC expenses must use USDC currency.' }).safeParse(input);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { data, error } = await this.client().from('fund_expenses').insert({
      campaign_id: parsed.data.campaignId ?? null, amount: parsed.data.amount, currency: parsed.data.currency,
      category: parsed.data.category, purpose: parsed.data.purpose, payment_method: parsed.data.paymentMethod,
      requested_by: user.id, status: 'pending',
    }).select('id,status').single();
    if (error) {
      console.error('[RKWO] Expense create failed:', error.message, error.code);
      throw new ServiceUnavailableException('Could not create expense record.');
    }
    await this.audit(user.id, 'expense.created', 'fund_expense', data.id, { amount: parsed.data.amount, currency: parsed.data.currency });
    return { success: true, expense: data };
  }

  async databaseHealth() {
    try {
      const { error } = await this.client().from('blood_requests').select('id', { count: 'exact', head: true });
      if (error) {
        console.error('[RKWO] Supabase health check failed:', error.message, error.code);
        return { status: 'error', database: 'unavailable', reason: 'Supabase query failed', code: error.code || 'UNKNOWN' };
      }
      return { status: 'ok', database: 'connected' };
    } catch (error) {
      return { status: 'error', database: 'unavailable', reason: error instanceof Error ? error.message : 'Supabase is not configured' };
    }
  }
}
