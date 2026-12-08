import { Body, Controller, Post, Get, Patch, Param, Headers, UnauthorizedException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CommunityService } from './community.service';

@ApiTags('Community')
@Controller('community')
export class CommunityController {
  constructor(private readonly community: CommunityService) {}

  @Post('donors')
  @ApiOperation({ summary: 'Submit a private blood donor registration' })
  registerDonor(@Body() body: unknown) { return this.community.registerDonor(body); }

  @Post('blood-requests')
  @ApiOperation({ summary: 'Submit a blood support request' })
  createBloodRequest(@Body() body: unknown) { return this.community.createBloodRequest(body); }

  private bearer(authorization?: string) {
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new UnauthorizedException('Missing admin bearer token.');
    return match[1];
  }

  @Get('admin/fundraising/overview')
  fundraisingOverview(@Headers('authorization') authorization?: string) {
    return this.community.fundraisingOverview(this.bearer(authorization));
  }

  @Get('admin/fundraising/campaigns')
  fundraisingCampaigns(@Headers('authorization') authorization?: string) {
    return this.community.fundraisingCampaigns(this.bearer(authorization));
  }

  @Post('admin/fundraising/campaigns')
  createFundraisingCampaign(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    return this.community.createFundraisingCampaign(this.bearer(authorization), body);
  }

  @Patch('admin/fundraising/campaigns/:id')
  updateFundraisingCampaign(@Headers('authorization') authorization: string | undefined, @Param('id') id: string, @Body() body: unknown) {
    return this.community.updateFundraisingCampaign(this.bearer(authorization), id, body);
  }

  @Get('admin/fundraising/donors')
  fundraisingDonors(@Headers('authorization') authorization?: string) {
    return this.community.fundraisingDonors(this.bearer(authorization));
  }

  @Get('admin/fundraising/donations')
  fundraisingDonations(@Headers('authorization') authorization?: string) {
    return this.community.fundraisingDonations(this.bearer(authorization));
  }

  @Get('admin/fundraising/treasury')
  fundraisingTreasury(@Headers('authorization') authorization?: string) {
    return this.community.fundraisingTreasury(this.bearer(authorization));
  }

  @Post('admin/fundraising/treasury')
  createTreasuryConfiguration(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    return this.community.createTreasuryConfiguration(this.bearer(authorization), body);
  }

  @Get('admin/fundraising/expenses')
  fundraisingExpenses(@Headers('authorization') authorization?: string) {
    return this.community.fundraisingExpenses(this.bearer(authorization));
  }

  @Post('admin/fundraising/expenses')
  createFundExpense(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    return this.community.createFundExpense(this.bearer(authorization), body);
  }

  @Get('admin/overview')
  @ApiOperation({ summary: 'Get private RKWO admin dashboard totals' })
  adminOverview(@Headers('authorization') authorization?: string) {
    return this.community.adminOverview(this.bearer(authorization));
  }

  @Get('admin/donors')
  @ApiOperation({ summary: 'List private donor registrations for approved admins' })
  adminDonors(@Headers('authorization') authorization?: string) {
    return this.community.adminDonors(this.bearer(authorization));
  }

  @Get('admin/blood-requests')
  @ApiOperation({ summary: 'List private blood requests for approved admins' })
  adminRequests(@Headers('authorization') authorization?: string) {
    return this.community.adminRequests(this.bearer(authorization));
  }

  @Patch('admin/donors/:id')
  @ApiOperation({ summary: 'Update donor review and availability' })
  updateDonor(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.community.updateDonor(this.bearer(authorization), id, body);
  }

  @Patch('admin/blood-requests/:id')
  @ApiOperation({ summary: 'Update blood request status' })
  updateBloodRequest(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.community.updateBloodRequest(this.bearer(authorization), id, body);
  }
}
