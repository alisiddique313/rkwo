import { BadRequestException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Contract, Interface, JsonRpcProvider, getAddress, formatUnits, parseUnits } from 'ethers';
import { z } from 'zod';

const SEPOLIA_CHAIN_ID = 11155111;
const SEPOLIA_USDC = getAddress('0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238');
const erc20 = new Interface(['event Transfer(address indexed from,address indexed to,uint256 value)']);
const safeAbi = ['function getOwners() view returns (address[])','function getThreshold() view returns (uint256)'];
function decimalToMicros(value:unknown):bigint{const [whole,fraction='']=String(value??'0').split('.');return BigInt(whole||'0')*1_000_000n+BigInt((fraction+'000000').slice(0,6));}
function microsToDecimal(value:bigint):string{const negative=value<0n;const n=negative?-value:value;return `${negative?'-':''}${n/1_000_000n}.${(n%1_000_000n).toString().padStart(6,'0')}`;}

@Injectable()
export class FundraisingService {
  private db(): SupabaseClient {
    const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
    if(!url||!key) throw new ServiceUnavailableException('Supabase server configuration is missing.');
    return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  }
  private provider(): JsonRpcProvider {
    const rpc=process.env.SEPOLIA_RPC_URL;
    if(!rpc) throw new ServiceUnavailableException('SEPOLIA_RPC_URL is not configured in the API environment.');
    return new JsonRpcProvider(rpc,SEPOLIA_CHAIN_ID,{staticNetwork:true});
  }
  private async admin(token:string) {
    if(!token) throw new UnauthorizedException('Admin sign-in required.');
    const {data,error}=await this.db().auth.getUser(token); const user=data.user;
    if(error||!user?.email||!user.email_confirmed_at) throw new UnauthorizedException('A verified admin session is required.');
    const allowed=(process.env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    if(!allowed.includes(user.email.toLowerCase())) throw new ForbiddenException('This account is not on the RKWO admin allowlist.');
    const email=user.email.toLowerCase();
    const superAdmins=(process.env.SUPER_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    const finance=(process.env.FINANCE_MANAGER_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    const role=superAdmins.includes(email)?'SUPER_ADMIN':finance.includes(email)?'FINANCE_MANAGER':'ADMIN';
    return {user,role};
  }
  private async audit(actorId:string,action:string,type:string,id:string|null,details:Record<string,unknown>={}) {
    const {error}=await this.db().from('fund_audit_logs').insert({actor_id:actorId,action,entity_type:type,entity_id:id,details});
    if(error) { console.error('[RKWO] fundraising audit insert failed',error.message,error.code); throw new ServiceUnavailableException('Audit log write failed.'); }
  }
  async publicCampaigns() {
    const {data,error}=await this.db().from('fundraising_campaigns').select('id,slug,title,description,category,goal_amount,currency').eq('status','active').order('created_at',{ascending:false}).limit(100);
    if(error) throw new ServiceUnavailableException('Could not load active campaigns.');
    const {data:donations,error:donationError}=await this.db().from('blockchain_donations').select('campaign_id,amount').eq('status','confirmed');
    if(donationError) throw new ServiceUnavailableException('Could not calculate campaign totals.');
    const totals=new Map<string,bigint>(); for(const row of donations||[]) totals.set(row.campaign_id,(totals.get(row.campaign_id)||0n)+decimalToMicros(row.amount));
    return (data||[]).map(c=>({...c,raised_amount:microsToDecimal(totals.get(c.id)||0n)}));
  }
  async publicTreasury() {
    const {data,error}=await this.db().from('treasury_wallets').select('wallet_address,network,chain_id').eq('network','ethereum-sepolia').eq('verification_status','verified').eq('is_active',true).maybeSingle();
    if(error) throw new ServiceUnavailableException('Could not load verified Sepolia treasury.');
    return {network:'ethereum-sepolia',chainId:SEPOLIA_CHAIN_ID,usdcAddress:SEPOLIA_USDC,treasuryAddress:data?.wallet_address||null,ready:Boolean(data?.wallet_address)};
  }
  async verifyTreasury(token:string,input:unknown) {
    const {user}=await this.admin(token);
    const p=z.object({treasuryId:z.string().uuid()}).safeParse(input); if(!p.success) throw new BadRequestException(p.error.flatten());
    const db=this.db(); const {data:row,error}=await db.from('treasury_wallets').select('*').eq('id',p.data.treasuryId).maybeSingle();
    if(error) throw new ServiceUnavailableException('Could not load treasury configuration.');
    if(!row) throw new NotFoundException('Treasury configuration not found.');
    if(row.network!=='ethereum-sepolia'||Number(row.chain_id)!==SEPOLIA_CHAIN_ID) throw new BadRequestException('Only Ethereum Sepolia treasury verification is enabled.');
    try {
      const provider=this.provider(); const network=await provider.getNetwork();
      if(Number(network.chainId)!==SEPOLIA_CHAIN_ID) throw new Error('RPC endpoint is not Ethereum Sepolia.');
      const safe=new Contract(getAddress(row.wallet_address),safeAbi,provider);
      const [owners,threshold,code]=await Promise.all([safe.getOwners(),safe.getThreshold(),provider.getCode(row.wallet_address)]);
      if(code==='0x') throw new Error('The treasury address has no deployed contract code.');
      const expected=(row.owner_addresses as string[]).map((x)=>getAddress(x)).sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase()));
      const actual=(owners as string[]).map((x)=>getAddress(x)).sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase()));
      if(Number(threshold)!==2||actual.length!==3||expected.join('|').toLowerCase()!==actual.join('|').toLowerCase()) throw new Error('On-chain Safe owners or threshold do not match the submitted 2-of-3 configuration.');
      await db.from('treasury_wallets').update({is_active:false}).eq('network','ethereum-sepolia');
      const {error:updateError}=await db.from('treasury_wallets').update({verification_status:'verified',is_active:true}).eq('id',row.id);
      if(updateError) throw updateError;
      await this.audit(user.id,'treasury.verified','treasury_wallet',row.id,{network:row.network,threshold:2,owners:actual});
      return {success:true,verificationStatus:'verified',isActive:true,threshold:2,owners:actual};
    } catch(e) { const message=e instanceof Error?e.message:'Safe verification failed.'; throw new BadRequestException(message); }
  }
  async verifyDonation(input:unknown) {
    const p=z.object({campaignId:z.string().uuid(),txHash:z.string().regex(/^0x[a-fA-F0-9]{64}$/),isAnonymous:z.boolean().default(true),displayName:z.string().trim().min(1).max(120).optional().nullable(),email:z.string().trim().email().max(254).optional().nullable(),consentToContact:z.boolean().default(false)}).safeParse(input);
    if(!p.success) throw new BadRequestException(p.error.flatten());
    if(p.data.isAnonymous&&(p.data.displayName||p.data.email)) throw new BadRequestException('Anonymous donations cannot include donor name or email.');
    const db=this.db();
    const [{data:campaign,error:campaignError},{data:treasury,error:treasuryError}]=await Promise.all([
      db.from('fundraising_campaigns').select('id,title,status').eq('id',p.data.campaignId).maybeSingle(),
      db.from('treasury_wallets').select('wallet_address').eq('network','ethereum-sepolia').eq('verification_status','verified').eq('is_active',true).maybeSingle(),
    ]);
    if(campaignError||treasuryError) throw new ServiceUnavailableException('Fundraising configuration could not be loaded.');
    if(!campaign||campaign.status!=='active') throw new BadRequestException('This campaign is not active.');
    if(!treasury) throw new BadRequestException('RKWO Sepolia treasury has not been verified and activated by an administrator.');
    let receipt:any, tx:any, currentBlock:number;
    try { const provider=this.provider(); const network=await provider.getNetwork(); if(Number(network.chainId)!==SEPOLIA_CHAIN_ID) throw new Error('RPC is not connected to Sepolia.'); [receipt,tx,currentBlock]=await Promise.all([provider.getTransactionReceipt(p.data.txHash),provider.getTransaction(p.data.txHash),provider.getBlockNumber()]); }
    catch(e) { throw new BadRequestException(e instanceof Error?e.message:'Could not query Sepolia transaction.'); }
    if(!receipt||!tx) throw new BadRequestException('Transaction not found on Ethereum Sepolia.');
    if(receipt.status!==1) throw new BadRequestException('Blockchain transaction failed.');
    const confirmations=currentBlock-receipt.blockNumber+1;
    const minimum=Math.max(1,Number(process.env.SEPOLIA_MIN_CONFIRMATIONS||1));
    if(confirmations<minimum) throw new BadRequestException(`Transaction needs ${minimum} confirmation(s); current confirmations: ${confirmations}.`);
    const treasuryAddress=getAddress(treasury.wallet_address); const donorAddress=getAddress(tx.from);
    const matching=receipt.logs.filter((log:any)=>log.address.toLowerCase()===SEPOLIA_USDC.toLowerCase()).map((log:any)=>({log,parsed:(()=>{try{return erc20.parseLog(log)}catch{return null}})()})).filter((x:any)=>x.parsed&&getAddress(x.parsed.args.to)===treasuryAddress&&getAddress(x.parsed.args.from)===donorAddress&&x.parsed.args.value>0n);
    if(!matching.length) throw new BadRequestException('This transaction does not contain an official Sepolia USDC transfer from the sender to the active RKWO Safe treasury.');
    const {data:existingDonation,error:existingError}=await db.from('blockchain_donations').select('id').eq('network','ethereum-sepolia').eq('tx_hash',p.data.txHash).limit(1);
    if(existingError) throw new ServiceUnavailableException('Could not check for duplicate donation.');
    if(existingDonation?.length) throw new BadRequestException('This transaction has already been recorded.');
    let donorId:string|null=null;
    if(!p.data.isAnonymous&&(p.data.displayName||p.data.email)) {
      const {data:donor,error}=await db.from('donor_profiles').insert({display_name:p.data.displayName||null,email:p.data.email||null,is_anonymous:false,consent_to_contact:p.data.consentToContact}).select('id').single();
      if(error) throw new ServiceUnavailableException('Could not save donor details.'); donorId=donor.id;
    } else {
      const {data:donor,error}=await db.from('donor_profiles').insert({display_name:null,email:null,is_anonymous:true,consent_to_contact:false}).select('id').single();
      if(error) throw new ServiceUnavailableException('Could not save anonymous donor record.'); donorId=donor.id;
    }
    const inserted=[];
    for(const item of matching) {
      const amount=formatUnits(item.parsed.args.value,6); const logIndex=Number(item.log.index);
      const {data,error}=await db.from('blockchain_donations').insert({campaign_id:p.data.campaignId,donor_id:donorId,network:'ethereum-sepolia',chain_id:SEPOLIA_CHAIN_ID,token_symbol:'USDC',token_contract_address:SEPOLIA_USDC,tx_hash:p.data.txHash,log_index:logIndex,block_number:receipt.blockNumber,donor_wallet_address:donorAddress,treasury_wallet_address:treasuryAddress,amount,status:'confirmed',confirmation_count:confirmations,verified_at:new Date().toISOString()}).select('id,amount,tx_hash,log_index').single();
      if(error) { if(error.code==='23505') throw new BadRequestException('This transaction log has already been recorded.'); throw new ServiceUnavailableException('Could not save verified donation.'); }
      inserted.push(data);
      const {error:auditError}=await db.from('fund_audit_logs').insert({actor_id:null,action:'donation.verified',entity_type:'blockchain_donation',entity_id:data.id,details:{network:'ethereum-sepolia',campaignId:p.data.campaignId,txHash:p.data.txHash,amount,donorWallet:donorAddress}});
      if(auditError) console.error('[RKWO] Donation audit write failed:',auditError.message,auditError.code);
    }
    return {success:true,network:'ethereum-sepolia',campaign:campaign.title,donorWallet:donorAddress,confirmations,donations:inserted,explorerUrl:`https://sepolia.etherscan.io/tx/${p.data.txHash}`};
  }
  async permissions(token:string) { const {user,role}=await this.admin(token); return {email:user.email,role}; }
  async auditHistory(token:string) {
    await this.admin(token); const {data,error}=await this.db().from('fund_audit_logs').select('id,actor_id,action,entity_type,entity_id,details,created_at').order('created_at',{ascending:false}).limit(200);
    if(error) throw new ServiceUnavailableException('Could not load fundraising audit history.'); return data||[];
  }
  async approveExpense(token:string,id:string,input:unknown) {
    const {user,role}=await this.admin(token);
    if(role!=='SUPER_ADMIN'&&role!=='FINANCE_MANAGER') throw new ForbiddenException('Only Super Admin and Finance Manager can approve expenses.');
    const p=z.object({decision:z.enum(['approved','rejected']),note:z.string().max(1000).optional()}).safeParse(input); if(!p.success) throw new BadRequestException(p.error.flatten());
    const db=this.db(); const {data:expense,error}=await db.from('fund_expenses').select('id,status,requested_by').eq('id',id).maybeSingle();
    if(error) throw new ServiceUnavailableException('Could not load expense.'); if(!expense) throw new NotFoundException('Expense not found.');
    if(expense.requested_by===user.id) throw new ForbiddenException('The person who requested an expense cannot approve their own request.');
    if(expense.status!=='pending') throw new BadRequestException('Only pending expenses can be approved or rejected.');
    const {error:insertError}=await db.from('expense_approvals').insert({expense_id:id,approver_id:user.id,approver_role:role,decision:p.data.decision,note:p.data.note||null});
    if(insertError) { if(insertError.code==='23505') throw new BadRequestException('You have already submitted a decision for this expense.'); throw new ServiceUnavailableException('Could not save expense approval.'); }
    const {data:approvals,error:readError}=await db.from('expense_approvals').select('approver_role,decision').eq('expense_id',id);
    if(readError) throw new ServiceUnavailableException('Could not read approval history.');
    let nextStatus='pending';
    if((approvals||[]).some(a=>a.decision==='rejected')) nextStatus='rejected';
    else if(['SUPER_ADMIN','FINANCE_MANAGER'].every(r=>(approvals||[]).some(a=>a.approver_role===r&&a.decision==='approved'))) nextStatus='approved';
    if(nextStatus!=='pending') await db.from('fund_expenses').update({status:nextStatus}).eq('id',id);
    await this.audit(user.id,`expense.${p.data.decision}`,'fund_expense',id,{role,decision:p.data.decision,nextStatus});
    return {success:true,status:nextStatus,approvals};
  }

  async markExpensePaid(token:string,id:string,input:unknown) {
    const {user,role}=await this.admin(token);
    if(role!=='SUPER_ADMIN'&&role!=='FINANCE_MANAGER') throw new ForbiddenException('Only Super Admin or Finance Manager can mark an approved expense as paid.');
    const p=z.object({paymentTxHash:z.string().regex(/^0x[a-fA-F0-9]{64}$/).optional(),recipientAddress:z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional(),paymentReference:z.string().trim().max(300).optional()}).safeParse(input);
    if(!p.success) throw new BadRequestException(p.error.flatten());
    const db=this.db(); const {data:expense,error}=await db.from('fund_expenses').select('id,amount,currency,payment_method,status').eq('id',id).maybeSingle();
    if(error) throw new ServiceUnavailableException('Could not load expense.'); if(!expense) throw new NotFoundException('Expense not found.');
    if(expense.status!=='approved') throw new BadRequestException('Only expenses with both required approvals can be marked paid.');
    let recipient:string|null=null;
    if(expense.payment_method==='onchain_usdc') {
      if(expense.currency!=='USDC'||!p.data.paymentTxHash||!p.data.recipientAddress) throw new BadRequestException('On-chain USDC expenses require a Sepolia transaction hash and recipient address.');
      const {data:treasury,error:treasuryError}=await db.from('treasury_wallets').select('wallet_address').eq('network','ethereum-sepolia').eq('is_active',true).eq('verification_status','verified').maybeSingle();
      if(treasuryError||!treasury) throw new BadRequestException('No active verified RKWO Safe treasury is configured.');
      const provider=this.provider(); const network=await provider.getNetwork(); if(Number(network.chainId)!==SEPOLIA_CHAIN_ID) throw new BadRequestException('RPC endpoint is not Ethereum Sepolia.');
      const [receipt,currentBlock]=await Promise.all([provider.getTransactionReceipt(p.data.paymentTxHash),provider.getBlockNumber()]);
      if(!receipt||receipt.status!==1) throw new BadRequestException('Outgoing payment transaction is missing or failed.');
      const min=Math.max(1,Number(process.env.SEPOLIA_MIN_CONFIRMATIONS||1)); if(currentBlock-receipt.blockNumber+1<min) throw new BadRequestException(`Payment needs ${min} confirmation(s).`);
      recipient=getAddress(p.data.recipientAddress); const safe=getAddress(treasury.wallet_address); const expected=parseUnits(String(expense.amount),6);
      const matched=receipt.logs.some((log:any)=>{if(log.address.toLowerCase()!==SEPOLIA_USDC.toLowerCase())return false;try{const ev=erc20.parseLog(log);return Boolean(ev&&getAddress(ev.args.from)===safe&&getAddress(ev.args.to)===recipient&&ev.args.value===expected);}catch{return false;}});
      if(!matched) throw new BadRequestException('Transaction does not prove the exact approved USDC amount was sent from the RKWO Safe to the specified recipient.');
    } else if(!p.data.paymentReference) {
      throw new BadRequestException('Enter a bank transfer, cash voucher or other payment reference before marking this expense paid.');
    }
    const update={status:'paid',payment_tx_hash:p.data.paymentTxHash||null,payment_recipient_address:recipient, payment_reference:p.data.paymentReference||null,paid_by:user.id,paid_at:new Date().toISOString()};
    const {error:updateError}=await db.from('fund_expenses').update(update).eq('id',id);
    if(updateError) throw new ServiceUnavailableException('Could not mark expense paid. Apply the latest fundraising SQL migration.');
    await this.audit(user.id,'expense.paid','fund_expense',id,{currency:expense.currency,amount:expense.amount,paymentMethod:expense.payment_method,txHash:p.data.paymentTxHash||null,recipient});
    return {success:true,status:'paid'};
  }
  async expenseApprovals(token:string,id:string) {
    await this.admin(token); const {data,error}=await this.db().from('expense_approvals').select('id,approver_role,decision,note,created_at').eq('expense_id',id).order('created_at');
    if(error) throw new ServiceUnavailableException('Could not load expense approvals.'); return data||[];
  }
}
