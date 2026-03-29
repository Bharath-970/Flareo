import { SetMetadata } from '@nestjs/common';
import { PlanTier } from '@flareo/shared';

// Constants symbol for fetching metadata
export const TIER_KEY = 'require_tier';

// The Decorator uses PlanTier enum from shared package
export const RequireTier = (minTier: PlanTier) => SetMetadata(TIER_KEY, minTier);
