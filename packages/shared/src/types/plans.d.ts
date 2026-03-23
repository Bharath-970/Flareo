import { PlanTier } from './enums';
export interface PlanConfig {
    tier: PlanTier;
    name: string;
    priceInr: number;
    cloudAccountLimit: number;
    seatLimit: number;
    trialDays?: number;
    features: string[];
}
export declare const PLAN_CONFIGS: Record<PlanTier, PlanConfig>;
