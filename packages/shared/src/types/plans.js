"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PLAN_CONFIGS = void 0;
const enums_1 = require("./enums");
exports.PLAN_CONFIGS = {
    [enums_1.PlanTier.STARTER]: {
        tier: enums_1.PlanTier.STARTER,
        name: 'Starter',
        priceInr: 2099,
        cloudAccountLimit: 3,
        seatLimit: 5,
        trialDays: 60,
        features: [
            'Up to 3 cloud accounts',
            'Up to 5 team members',
            'Daily cost sync',
            'Basic analytics',
            'Email alerts',
            'CSV exports',
            'Audit logs (7 days, up to 300 rows)',
        ],
    },
    [enums_1.PlanTier.PROFESSIONAL]: {
        tier: enums_1.PlanTier.PROFESSIONAL,
        name: 'Professional',
        priceInr: 5999,
        cloudAccountLimit: 10,
        seatLimit: 20,
        trialDays: 30,
        features: [
            'Up to 10 cloud accounts',
            'Up to 20 team members',
            'Hourly cost sync',
            'Advanced analytics & forecasting',
            'Anomaly detection',
            'AI recommendations',
            'Email + Slack alerts',
            'CSV & PDF exports',
            'Budget management',
            'Audit logs (90 days + filters)',
        ],
    },
    [enums_1.PlanTier.ENTERPRISE]: {
        tier: enums_1.PlanTier.ENTERPRISE,
        name: 'Enterprise',
        priceInr: 12999,
        cloudAccountLimit: -1,
        seatLimit: -1,
        features: [
            'Unlimited cloud accounts',
            'Unlimited team members',
            'Real-time cost sync',
            'Full analytics suite',
            'Anomaly detection & AI recommendations',
            'Custom alert rules',
            'All export formats',
            'Cost allocation & chargeback',
            'Audit logs (unlimited + export/compliance)',
            'Priority support',
            'Custom integrations',
        ],
    },
};
//# sourceMappingURL=plans.js.map