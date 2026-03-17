"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PLAN_CONFIGS = void 0;
const enums_1 = require("./enums");
exports.PLAN_CONFIGS = {
    [enums_1.PlanTier.STARTER]: {
        tier: enums_1.PlanTier.STARTER,
        name: 'Starter',
        priceInr: 8299,
        cloudAccountLimit: 3,
        seatLimit: 5,
        features: [
            'Up to 3 cloud accounts',
            'Up to 5 team members',
            'Daily cost sync',
            'Basic analytics',
            'Email alerts',
            'CSV exports',
        ],
    },
    [enums_1.PlanTier.PROFESSIONAL]: {
        tier: enums_1.PlanTier.PROFESSIONAL,
        name: 'Professional',
        priceInr: 24999,
        cloudAccountLimit: 10,
        seatLimit: 20,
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
        ],
    },
    [enums_1.PlanTier.ENTERPRISE]: {
        tier: enums_1.PlanTier.ENTERPRISE,
        name: 'Enterprise',
        priceInr: 83299,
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
            'Audit logs',
            'Priority support',
            'Custom integrations',
        ],
    },
};
//# sourceMappingURL=plans.js.map