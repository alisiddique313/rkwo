import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { FundraisingService } from './fundraising.service';

@Controller('community')
export class FundraisingController {
  constructor(private readonly fundraising:FundraisingService) {}
  private bearer(value?:string) { const m=value?.match(/^Bearer\s+(.+)$/i); return m?.[1]||''; }
  @Get('fundraising/public-campaigns') publicCampaigns(){return this.fundraising.publicCampaigns();}
  @Get('fundraising/public-treasury') publicTreasury(){return this.fundraising.publicTreasury();}
  @Post('fundraising/donations/verify') verifyDonation(@Body() body:unknown){return this.fundraising.verifyDonation(body);}
  @Get('admin/fundraising/audit') auditHistory(@Headers('authorization') auth?:string){return this.fundraising.auditHistory(this.bearer(auth));}
  @Get('admin/fundraising/permissions') permissions(@Headers('authorization') auth?:string){return this.fundraising.permissions(this.bearer(auth));}
  @Post('admin/fundraising/treasury/verify') verifyTreasury(@Headers('authorization') auth:string|undefined,@Body() body:unknown){return this.fundraising.verifyTreasury(this.bearer(auth),body);}
  @Post('admin/fundraising/expenses/:id/approval') approveExpense(@Headers('authorization') auth:string|undefined,@Param('id') id:string,@Body() body:unknown){return this.fundraising.approveExpense(this.bearer(auth),id,body);}
  @Post('admin/fundraising/expenses/:id/paid') markExpensePaid(@Headers('authorization') auth:string|undefined,@Param('id') id:string,@Body() body:unknown){return this.fundraising.markExpensePaid(this.bearer(auth),id,body);}
  @Get('admin/fundraising/expenses/:id/approvals') expenseApprovals(@Headers('authorization') auth:string|undefined,@Param('id') id:string){return this.fundraising.expenseApprovals(this.bearer(auth),id);}
}
