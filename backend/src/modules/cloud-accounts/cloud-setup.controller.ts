import {
  Controller,
  Get,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';

@Controller({ path: 'cloud-setup' })
export class CloudSetupController {
  private readonly logger = new Logger(CloudSetupController.name);

  constructor() {
    this.logger.log('CloudSetupController mounted at api/v1/cloud-setup');
  }

  // ─── AWS IAM Role Setup ─────────────────────────────────────────────────────

  /**
   * Returns temporary credentials/identifiers for AWS IAM role creation.
   * Wrapped in a 'data' field to match the frontend's r.data.data expectation.
   */
  @Get('aws-info')
  @Roles(Role.ADMIN, Role.FINANCE)
  awsSetup() {
    this.logger.log('AWS setup credentials requested');
    return {
      data: {
        externalId: randomUUID(),
        // Use the unified environment variable name
        flareoAccountId: process.env['AWS_MASTER_ACCOUNT_ID'] ?? '123456789012',
      },
    };
  }
}
