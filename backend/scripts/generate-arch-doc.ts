import PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';

const OUT = '/Users/bharath/Documents/flareo-architecture.pdf';
const BLUE = '#3B6FE8';
const DARK = '#111827';
const GREY = '#6B7280';
const LIGHT = '#F3F4F6';
const WHITE = '#FFFFFF';

const doc = new PDFDocument({ size: 'A4', margins: { top: 60, bottom: 60, left: 60, right: 60 }, autoFirstPage: false });
const out = fs.createWriteStream(OUT);
doc.pipe(out);

const W = 595 - 120; // A4 width minus margins

// ── helpers ──────────────────────────────────────────────────────────────────

function newPage() {
  doc.addPage();
  // footer — draw at fixed y, then reset cursor to top
  doc.fontSize(8).fillColor(GREY).text(
    'Flareo Architecture Reference  |  flareo.in',
    60, 768, { width: W / 2, lineBreak: false }
  );
  doc.y = 72; // reset cursor to top of content area
}

function checkY(needed = 60) {
  if (doc.y + needed > 760) newPage();
}

function h1(text: string) {
  newPage();
  doc.rect(60, 60, W, 44).fill(BLUE);
  doc.fontSize(20).font('Helvetica-Bold').fillColor(WHITE).text(text, 72, 72, { width: W - 24 });
  doc.y = 120;
  doc.fillColor(DARK);
}

function h2(text: string) {
  checkY(40);
  doc.moveDown(0.6);
  doc.fontSize(13).font('Helvetica-Bold').fillColor(BLUE).text(text, 60, doc.y);
  doc.moveDown(0.2);
  doc.fillColor(DARK);
}

function h3(text: string) {
  checkY(30);
  doc.moveDown(0.4);
  doc.fontSize(11).font('Helvetica-Bold').fillColor(DARK).text(text, 60, doc.y);
  doc.moveDown(0.2);
}

function body(text: string) {
  checkY(20);
  doc.fontSize(9.5).font('Helvetica').fillColor('#374151').text(text, 60, doc.y, { width: W, lineGap: 3 });
  doc.moveDown(0.3);
}

function bullet(text: string, indent = 0) {
  checkY(16);
  const x = 68 + indent;
  const y = doc.y;
  doc.circle(x, y + 4.5, 2.5).fill(BLUE);
  doc.fontSize(9.5).font('Helvetica').fillColor('#374151').text(text, x + 10, y, { width: W - 10 - indent, lineGap: 2 });
  doc.moveDown(0.15);
}

function code(text: string) {
  checkY(30);
  const lines = text.split('\n').length;
  const h = lines * 13 + 16;
  const y = doc.y;
  doc.rect(60, y, W, h).fill(LIGHT);
  doc.fontSize(8).font('Courier').fillColor(DARK).text(text, 68, y + 8, { width: W - 16, lineGap: 2 });
  doc.y = y + h + 8;
  doc.font('Helvetica').fillColor(DARK);
}

function tblHeader(cols: { l: string; w: number }[]) {
  checkY(24);
  const y = doc.y;
  let x = 60;
  doc.rect(x, y, W, 20).fill(BLUE);
  cols.forEach(c => {
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor(WHITE).text(c.l, x + 5, y + 6, { width: c.w - 10, lineBreak: false });
    x += c.w;
  });
  doc.y = y + 20;
}

function tblRow(cells: string[], cols: { l: string; w: number }[], idx: number) {
  checkY(20);
  const y = doc.y;
  let x = 60;
  if (idx % 2 === 0) doc.rect(60, y, W, 18).fill('#F9FAFB');
  cols.forEach((c, i) => {
    doc.fontSize(8.5).font('Helvetica').fillColor(DARK).text(cells[i] ?? '', x + 5, y + 4, { width: c.w - 10, lineBreak: false });
    x += c.w;
  });
  doc.y = y + 18;
}

// ── COVER ─────────────────────────────────────────────────────────────────────

doc.addPage();
doc.rect(0, 0, 595, 260).fill(BLUE);
doc.circle(100, 130, 40).fill(WHITE);
doc.fontSize(34).font('Helvetica-Bold').fillColor(BLUE).text('F', 85, 113, { lineBreak: false });
doc.fontSize(42).font('Helvetica-Bold').fillColor(WHITE).text('Flareo', 158, 94, { lineBreak: false });
doc.fontSize(15).font('Helvetica').fillColor('#FFFFFFCC').text('Cloud Cost Intelligence', 158, 145, { lineBreak: false });
doc.fontSize(11).font('Helvetica').fillColor('#FFFFFF99').text('Architecture & Developer Reference', 158, 168, { lineBreak: false });

doc.y = 290;
doc.fontSize(12).font('Helvetica-Bold').fillColor(DARK).text('Complete System Reference', 60, doc.y, { align: 'center', width: W });
doc.moveDown(0.4);
doc.fontSize(9).font('Helvetica').fillColor(GREY).text(
  `Generated ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}`,
  60, doc.y, { align: 'center', width: W }
);
doc.moveDown(2);

// stack cards
const cards = [
  { l: 'Backend', v: 'NestJS', s: 'TypeScript REST API' },
  { l: 'Frontend', v: 'Next.js 14', s: 'React + Tailwind' },
  { l: 'Database', v: 'PostgreSQL', s: 'Prisma ORM on Supabase' },
  { l: 'Cache/Queue', v: 'Redis + Bull', s: 'Upstash + async jobs' },
];
const cw = W / 4;
const cy0 = doc.y;
cards.forEach((c, i) => {
  const cx = 60 + i * cw;
  doc.rect(cx + 3, cy0, cw - 6, 62).fill(LIGHT);
  doc.fontSize(7.5).font('Helvetica').fillColor(GREY).text(c.l, cx + 10, cy0 + 8, { lineBreak: false });
  doc.fontSize(13).font('Helvetica-Bold').fillColor(DARK).text(c.v, cx + 10, cy0 + 22, { lineBreak: false });
  doc.fontSize(7.5).font('Helvetica').fillColor(GREY).text(c.s, cx + 10, cy0 + 42, { lineBreak: false });
});
doc.y = cy0 + 80;

// ── 1. DATABASE ────────────────────────────────────────────────────────────────

h1('1. Database Schema');
body('Flareo uses PostgreSQL hosted on Supabase, accessed via Prisma ORM. Every table is scoped to an organization — no tenant can ever access another\'s data. Amounts use the Decimal type to avoid floating-point precision loss in financial calculations.');

h2('Core Tables');

const tables = [
  { n: 'User', p: 'One row per person. Stores credentials, profile, email verification state, and security fields (failed login count, lock timestamp).', f: 'id, email (unique), passwordHash, firstName, lastName, avatarUrl, isEmailVerified, failedLoginCount, lockedUntil, lastLoginAt, lastLoginIp' },
  { n: 'Organization', p: 'One row per company. Acts as the tenant boundary — every other record belongs to an org.', f: 'id, name, slug (unique), logoUrl, website, timezone, currency' },
  { n: 'OrganizationMember', p: 'Junction: links a User to an Organization with a role. One user can belong to multiple orgs.', f: 'id, organizationId, userId, role (ADMIN/FINANCE/ENGINEER/VIEWER), invitedByUserId, joinedAt' },
  { n: 'CloudAccount', p: 'A connected cloud billing account. Credentials are AES-256-GCM encrypted with a unique IV per record.', f: 'id, organizationId, provider, name, accountId, encryptedCreds, credIv, status, lastSyncAt, isActive' },
  { n: 'CostRecord', p: 'Raw billing data. One row per service per day per account. Amount uses Decimal for precision.', f: 'id, cloudAccountId, date, service, region, resourceId, amount (Decimal), currency, usageQuantity, unit, tags (JSON)' },
  { n: 'DailyCostSummary', p: 'Pre-aggregated daily totals per account with service breakdown JSON. Powers fast dashboard queries without scanning millions of CostRecords.', f: 'id, cloudAccountId, date, totalAmount, currency, breakdown ({ EC2: 120.50, S3: 45.00 })' },
  { n: 'SyncJob', p: 'Audit trail for every sync operation. Tracks status, record count, errors, duration.', f: 'id, cloudAccountId, status, startDate, endDate, recordsSynced, errorMessage, startedAt, completedAt' },
  { n: 'CostAnomaly', p: 'Z-score detected spending outliers. Stores expected vs actual amount and deviation percentage.', f: 'id, cloudAccountId, date, service, expectedAmount, actualAmount, deviation, severity, isAcknowledged' },
  { n: 'Recommendation', p: 'Savings opportunities from 3 engines. Lifecycle: OPEN -> IN_PROGRESS -> APPLIED or DISMISSED.', f: 'id, cloudAccountId, type, status, title, estimatedMonthlySavings, effort, priority, detectedAt, appliedAt' },
  { n: 'Budget', p: 'Spending limits. Period-based: DAILY/WEEKLY/MONTHLY/QUARTERLY/ANNUAL. Can filter by account or service.', f: 'id, organizationId, name, amount, currency, period, cloudAccountIds[], services[], currentSpend, isActive' },
  { n: 'AlertRule', p: 'Threshold rule on a budget. Max 1 alert per 24h per rule to prevent spam. Supports PERCENTAGE or ABSOLUTE threshold.', f: 'id, budgetId, thresholdType, thresholdValue, notifyEmails[], isActive, lastFiredAt' },
  { n: 'Report', p: 'Metadata for generated CSV/PDF reports. Files stored in Supabase Storage. Auto-expires after 7 days.', f: 'id, organizationId, name, parameters (JSON), format, fileUrl, fileSize, status, generatedAt, expiresAt' },
  { n: 'Subscription', p: 'Razorpay billing state. Controls cloud account limit and seat count based on plan tier.', f: 'id, organizationId, razorpaySubscriptionId, tier, status, trialEndsAt, seats, cloudAccountLimit' },
  { n: 'RefreshToken', p: 'Only SHA256 hashes stored — plaintext never persisted. isRevoked flag enables token rotation theft detection.', f: 'id, userId, tokenHash, expiresAt, isRevoked, ipAddress, userAgent' },
];

tables.forEach(t => {
  h3(t.n);
  body(t.p);
  const fh = doc.heightOfString('Fields: ' + t.f, { width: W - 16, fontSize: 8.5 }) + 20;
  checkY(fh + 10);
  const boxY = doc.y; // capture AFTER checkY — this is the stable base
  doc.rect(60, boxY, W, fh).fill(LIGHT);
  doc.fontSize(8.5).font('Helvetica').fillColor(GREY).text('Fields: ' + t.f, 68, boxY + 8, { width: W - 16, lineGap: 2 });
  doc.y = boxY + fh + 6; // always relative to captured boxY — no drift
  doc.font('Helvetica').fillColor(DARK);
});

h2('Enums');
const eCols = [{ l: 'Enum', w: 150 }, { l: 'Values', w: W - 150 }];
tblHeader(eCols);
[
  ['Role', 'ADMIN, FINANCE, ENGINEER, VIEWER'],
  ['CloudProvider', 'AWS, GCP, AZURE, DIGITALOCEAN'],
  ['SyncStatus', 'PENDING, RUNNING, SUCCESS, FAILED'],
  ['RecommendationType', 'IDLE_RESOURCE, RIGHTSIZING, RESERVED_INSTANCE, SPOT_INSTANCE, STORAGE_OPTIMIZATION, NETWORK_OPTIMIZATION'],
  ['RecommendationStatus', 'OPEN, IN_PROGRESS, APPLIED, DISMISSED'],
  ['AnomalySeverity', 'LOW, MEDIUM, HIGH, CRITICAL'],
  ['BudgetPeriod', 'DAILY, WEEKLY, MONTHLY, QUARTERLY, ANNUAL'],
  ['AlertThresholdType', 'PERCENTAGE, ABSOLUTE'],
  ['SubscriptionStatus', 'TRIALING, ACTIVE, PAST_DUE, CANCELED, UNPAID'],
  ['PlanTier', 'STARTER, PROFESSIONAL, ENTERPRISE'],
  ['ExportFormat', 'CSV, PDF, XLSX'],
].forEach((r, i) => tblRow(r, eCols, i));

// ── 2. SHARED PACKAGE ─────────────────────────────────────────────────────────

h1('2. Shared Package');
body('packages/shared/ is a TypeScript library imported by both backend and frontend via workspace:* in pnpm. It prevents enum drift and ensures both sides agree on types without publishing to npm.');
h3('enums.ts');
body('Exact mirror of Prisma schema enums. If Prisma enum changes, TypeScript immediately catches mismatches in both frontend and backend.');
h3('api.types.ts');
body('Defines the ApiResponse<T> wrapper returned by every endpoint:');
code('ApiResponse<T> = {\n  data: T\n  meta?: { total: number; page: number; limit: number; totalPages: number }\n  timestamp: string\n}');
h3('plans.ts');
body('PLAN_CONFIGS drives both the pricing page UI and subscription enforcement in the backend:');
const pCols = [{ l: 'Tier', w: 100 }, { l: 'Price (INR/mo)', w: 110 }, { l: 'Accounts', w: 90 }, { l: 'Seats', w: 70 }, { l: 'Sync', w: W - 370 }];
tblHeader(pCols);
[
  ['STARTER', 'Rs. 8,299', '3', '5', 'Daily'],
  ['PROFESSIONAL', 'Rs. 24,999', '10', '20', 'Hourly'],
  ['ENTERPRISE', 'Rs. 83,299', 'Unlimited', 'Unlimited', 'Real-time'],
].forEach((r, i) => tblRow(r, pCols, i));

// ── 3. AUTH MODULE ────────────────────────────────────────────────────────────

h1('3. Auth Module — Every Function Explained');
body('JWT stored in httpOnly cookies (XSS-proof). Access tokens expire in 1 hour. Refresh tokens expire in 7 days and rotate on every use to detect theft.');

h2('register(dto)');
body('Creates user, organization, membership, and trial subscription atomically in a single Prisma transaction — any failure rolls everything back.');
['Check email uniqueness — 409 ConflictException if taken',
 'Generate unique org slug (slugify name + random suffix on collision)',
 'bcrypt hash password — 12 salt rounds (deliberately slow against brute force)',
 'Prisma transaction: User + Organization + OrganizationMember + Subscription (14-day trial)',
 'Generate 6-digit OTP, SHA256 hash it, store hash in Redis (key: email-verify:{userId}, TTL: 900s)',
 'SendGrid: send HTML verification email with OTP',
 'Issue access JWT (1hr) + refresh JWT (7 days), hash refresh token, store in RefreshToken table',
 'Set both as httpOnly, Secure, SameSite=Strict cookies',
].forEach(s => bullet(s));

h2('login(email, password, ip, userAgent)');
['Find user by email — generic 401 if not found (prevents email enumeration)',
 'Check lockedUntil — if in future: 401 "Account temporarily locked"',
 'bcrypt.compare(password, hash) — constant-time prevents timing attacks',
 'Wrong password: increment failedLoginCount. If >= 10: set lockedUntil = now + 15 minutes',
 'Correct: reset failedLoginCount, update lastLoginAt + lastLoginIp',
 'Get OrganizationMember (org + role), issue new token pair, set cookies',
].forEach(s => bullet(s));

h2('refresh(refreshToken cookie)');
body('Token rotation: every refresh issues a new pair and revokes the old one. If a stolen token is used first, the real user\'s next refresh fails because the record is already revoked.');
['Verify JWT signature on refresh token',
 'SHA256 hash the token, find RefreshToken record by userId + tokenHash',
 'Check isRevoked = false and expiresAt > now',
 'Mark old RefreshToken.isRevoked = true',
 'Issue new token pair (new DB record), set new cookies',
].forEach(s => bullet(s));

h2('logout(userId)');
bullet('Revoke ALL RefreshToken records for this user (all devices/sessions)');
bullet('Clear accessToken and refreshToken cookies');

h2('verifyEmail(userId, otp)');
['SHA256 hash the provided OTP',
 'Get stored hash from Redis (key: email-verify:{userId})',
 'Mismatch or expired key: throw 400',
 'Match: set user.isEmailVerified = true, delete Redis key (OTP consumed)',
].forEach(s => bullet(s));

h2('Invite Flow (non-existing users)');
['ADMIN calls POST /organizations/:id/invite with email + role',
 'Backend looks up email in User table',
 'If user exists: add OrganizationMember directly, send notification email',
 'If not exists: crypto.randomBytes(24).toString("hex") -> 48-char token',
 'Redis: set org:invite:{token} = {organizationId, email, role}, TTL: 7 days',
 'SendGrid: branded invite email with /register?invite={token} link',
 'Register page reads ?invite=TOKEN, calls GET /auth/invite/:token -> pre-fills email + shows banner',
 'After register: POST /auth/accept-invite/:token creates OrganizationMember, deletes Redis key',
].forEach(s => bullet(s));

// ── 4. CLOUD ACCOUNTS ─────────────────────────────────────────────────────────

h1('4. Cloud Accounts Module');

h2('Credential Encryption (AES-256-GCM)');
body('Every cloud account\'s credentials are encrypted before storage. A unique IV (initialization vector) is generated per record — identical credentials produce different ciphertexts.');
code('encrypt(text):\n  iv = crypto.randomBytes(16)\n  cipher = createCipheriv("aes-256-gcm", ENCRYPTION_KEY_32_CHARS, iv)\n  ciphertext = cipher.update(text) + cipher.final()\n  authTag = cipher.getAuthTag()  // integrity check\n  stored = iv + authTag + ciphertext\n\ndecrypt(stored):\n  iv = stored.slice(0, 16)\n  authTag = stored.slice(16, 32)\n  ciphertext = stored.slice(32)\n  decipher.setAuthTag(authTag)  // throws if tampered\n  return decipher.update(ciphertext) + decipher.final()');
body('The GCM auth tag means any tampering with the stored credentials causes decryption to throw — preventing credential substitution attacks.');

h2('Provider Credential Verification');
const pCols2 = [{ l: 'Provider', w: 100 }, { l: 'Verification Method', w: W - 100 }];
tblHeader(pCols2);
[
  ['AWS', 'STS.GetCallerIdentity() with provided Access Key + Secret. Returns Account ID if valid.'],
  ['GCP', 'GoogleAuth with service account JSON. Test getAccessToken() call.'],
  ['Azure', 'ClientSecretCredential(tenantId, clientId, secret). Test token request to Azure AD.'],
  ['DigitalOcean', 'GET /account with provided API token. Returns account info if valid.'],
].forEach((r, i) => tblRow(r, pCols2, i));

h2('getCostData() — Normalized Output');
body('Each provider fetches billing data and returns normalized rows:');
code('{ date: "2026-03-18", service: "Amazon EC2", region: "ap-south-1",\n  amount: 660.25, currency: "INR", usageQuantity: 720, unit: "Hrs" }');
body('AWS Cost Explorer uses DAILY granularity grouped by SERVICE. USD amounts are converted to INR using the exchange rate in env (default 84).');

// ── 5. COST SYNC PIPELINE ─────────────────────────────────────────────────────

h1('5. Cost Sync Pipeline');
body('Sync runs as an async Bull queue — the API stays fast, sync happens in background. 3 concurrent workers, 3 retries with exponential backoff (10s, 20s, 40s).');

h2('Cron Schedule');
const sCols = [{ l: 'Schedule', w: 140 }, { l: 'Date Range', w: 90 }, { l: 'Purpose', w: W - 230 }];
tblHeader(sCols);
[
  ['Every hour', 'Last 2 days', 'Near-real-time. AWS lags 8-24h so 2-day window catches recent billing.'],
  ['Daily at 2:00 AM', 'Last 3 days', 'Reconciliation. Catches billing corrections AWS publishes after the fact.'],
  ['1st of month, 6 AM', 'Last 35 days', 'Full backfill. Catches gaps from failed syncs or new account connections.'],
].forEach((r, i) => tblRow(r, sCols, i));

h2('Bull Processor — Step by Step');
['1. Update SyncJob.status = RUNNING',
 '2. Fetch CloudAccount + decrypt credentials (AES-256-GCM)',
 '3. Call provider.getCostData(startDate, endDate) -> normalized rows array',
 '4. Upsert CostRecords in batches of 100 (prevents DB timeout on large datasets)',
 '   Upsert key: { cloudAccountId, date, service, region, resourceId } -- idempotent',
 '5. Group records by date, aggregate service amounts into breakdown JSON',
 '6. Upsert DailyCostSummary per date (replaces stale summaries)',
 '7. Update SyncJob: status=SUCCESS, recordsSynced=N',
 '8. Update CloudAccount: lastSyncAt=now, status=ACTIVE',
 '9. Invalidate Redis analytics cache for this organization',
 '10. Run AnomalyDetectionService.detect(cloudAccountId)',
 '11. Run RecommendationsService.generate(cloudAccountId)',
 '12. Run BudgetsService.checkAlerts(organizationId)',
].forEach(s => bullet(s));

body('Why Decimal.js? JavaScript float: 0.1 + 0.2 = 0.30000000000000004. For billing this is unacceptable. Decimal("0.1").plus("0.2") = "0.3" exactly. Every amount is wrapped in Decimal before arithmetic.');

// ── 6. ANALYTICS ──────────────────────────────────────────────────────────────

h1('6. Analytics Module');
body('Analytics endpoints serve pre-computed data from DailyCostSummary (fast) or on-demand aggregations from CostRecord. All results are Redis-cached.');

h2('getDashboard(organizationId) — Cached 15 minutes');
const dCols = [{ l: 'Field', w: 160 }, { l: 'Source', w: 110 }, { l: 'How computed', w: W - 270 }];
tblHeader(dCols);
[
  ['currentMonthCost', 'DailyCostSummary', 'SUM from 1st of month to today'],
  ['last30DaysCost', 'DailyCostSummary', 'SUM of last 30 days'],
  ['previous30DaysCost', 'DailyCostSummary', 'SUM of days 31-60 ago (for % change)'],
  ['costChangePercent', 'Computed', '((last30 - prev30) / prev30) * 100'],
  ['topServices', 'CostRecord', 'Top 5 services by SUM(amount) this month'],
  ['activeAccountCount', 'CloudAccount', 'COUNT where isActive=true AND status=ACTIVE'],
  ['unreadAlertCount', 'Alert', 'COUNT where isRead=false'],
].forEach((r, i) => tblRow(r, dCols, i));

h2('getCostTrend — Cached 1 hour');
body('Aggregates DailyCostSummary.totalAmount grouped by date, sorted ascending. Returns array for line chart.');

h2('getBreakdown — Cached 1 hour');
body('Groups CostRecord by service, sums amounts, returns top 20 with percentage of total. Powers pie/bar charts.');

h2('getForecast');
['1. Get last 60 days of daily totals from DailyCostSummary',
 '2. Compute 7-day moving average to smooth noise',
 '3. Fit linear trend (least-squares regression) to smoothed data',
 '4. Project forward 30 days using the trend slope',
 '5. Return { historical: [...], projected: [...] } for forecast chart',
].forEach(s => bullet(s));

// ── 7. ANOMALY DETECTION ──────────────────────────────────────────────────────

h1('7. Anomaly Detection — Z-Score Analysis');
body('Z-score measures how many standard deviations an observation is from the mean. Threshold of 2.5 catches genuine anomalies without too many false positives. No manual thresholds needed — adapts to each service\'s spending pattern automatically.');

code('z_score = (actual_cost - historical_mean) / historical_stddev\n\nIf |z| >= 2.5  ->  ANOMALY\n  |z| >= 5.0   ->  CRITICAL\n  |z| >= 4.0   ->  HIGH\n  |z| >= 3.0   ->  MEDIUM\n  |z| >= 2.5   ->  LOW');

h2('detectAnomalies(cloudAccountId) — Step by Step');
['1. Fetch 30 days of CostRecord grouped by service (baseline). Excludes last 2 days (AWS data unstable)',
 '2. Per service: compute mean and stdDev',
 '3. Fetch last 2 days of actual costs for same services (detection window)',
 '4. For each {date, service}: if stdDev == 0 skip (perfectly stable cost)',
 '5. zScore = |actual - mean| / stdDev',
 '6. If zScore >= 2.5: create CostAnomaly with severity, expectedAmount=mean, deviation=%',
 '7. Deduplication: skip if anomaly already exists for {cloudAccountId, date, service}',
 '8. HIGH/CRITICAL: trigger notification email to org admins',
].forEach(s => bullet(s));

body('Example: EC2 normally costs Rs. 500/day (stdDev Rs. 50). Spike day costs Rs. 3,000. zScore = (3000-500)/50 = 50 -> CRITICAL. Deviation = 500%.');

// ── 8. RECOMMENDATIONS ────────────────────────────────────────────────────────

h1('8. Recommendations Engine');
body('3 independent detectors run after every sync. Each deduplicates: won\'t create a recommendation if an OPEN or IN_PROGRESS one already exists for the same account + service + type.');

h2('Detector 1: Idle Resource');
bullet('Average daily cost per service over 30 days < Rs. 0.01');
bullet('Resource is effectively idle — safe to terminate');
bullet('Estimated savings: Rs. 0.30/month  |  Effort: LOW  |  Priority: 2');

h2('Detector 2: Reserved Instance Opportunity');
bullet('Monthly cost > Rs. 100 for all of the last 3 months (consistent baseline)');
bullet('Reserved Instances offer ~30% discount vs on-demand for committed usage');
bullet('Estimated savings: 30% of monthly spend  |  Effort: MEDIUM  |  Priority: 3');

h2('Detector 3: Rightsizing');
bullet('Peak daily cost / average daily cost > 5x (massive over-provisioning)');
bullet('Smaller instance type handles avg load with burst capacity');
bullet('Estimated savings: 20% of monthly spend  |  Effort: HIGH  |  Priority: 1');

h2('Recommendation Lifecycle');
code('OPEN  ->  user reviews\n      ->  IN_PROGRESS (user working on it)\n      ->  APPLIED (done, saves tracked)\n      ->  DISMISSED (not relevant)');
body('Only OPEN and IN_PROGRESS appear on dashboard. APPLIED/DISMISSED are archived for audit.');

// ── 9. BUDGETS & ALERTS ───────────────────────────────────────────────────────

h1('9. Budgets & Alerts');

h2('Period Start Calculation');
const bCols = [{ l: 'Period', w: 100 }, { l: 'Period Start', w: W - 100 }];
tblHeader(bCols);
[
  ['DAILY', 'Midnight (start of today)'],
  ['WEEKLY', 'Most recent Monday'],
  ['MONTHLY', '1st day of current month'],
  ['QUARTERLY', '1st day of current quarter (Jan 1, Apr 1, Jul 1, Oct 1)'],
  ['ANNUAL', 'January 1st of current year'],
].forEach((r, i) => tblRow(r, bCols, i));

h2('checkBudgets(organizationId)');
['1. Fetch all active budgets for the org',
 '2. Per budget: compute period start date based on period type',
 '3. SUM CostRecords from period start to now, filtered by budget.cloudAccountIds and budget.services',
 '4. Update budget.currentSpend with computed total',
 '5. Per AlertRule: compute threshold (PERCENTAGE: amount * pct/100, ABSOLUTE: fixed value)',
 '6. If currentSpend >= threshold AND lastFiredAt is null or > 24h ago:',
 '   -> Create Alert record, send emails to notifyEmails[], update lastFiredAt = now',
].forEach(s => bullet(s));

// ── 10. REPORTS ───────────────────────────────────────────────────────────────

h1('10. Reports Module');
body('Generated asynchronously. API creates Report(PENDING) and returns immediately. Frontend polls until SUCCESS or FAILED.');

h2('CSV Exporter');
['Extract column headers from first row keys',
 'Per row: stringify each value, escape commas/quotes/newlines per RFC 4180',
 'Wrap in double quotes if contains comma, double-quote, or newline',
 'Escape internal double-quotes by doubling them ("" inside quoted field)',
 'Join lines with \\n, return UTF-8 string',
].forEach(s => bullet(s));

h2('PDF Exporter (PDFKit)');
['1. PDFDocument with bufferPages: true (keeps all pages for footer loop)',
 '2. Page 1: blue header bar, "F" logo circle, Flareo title, report name + date',
 '3. Meta box: grey background, PERIOD / RECORDS / TOTAL COST in 3 columns',
 '4. Cost by Service: horizontal bar chart drawn with native PDFKit rects, scaled proportionally',
 '5. Detailed Breakdown table: dark header, alternating row colors, auto-paginates',
 '6. After all content: loop bufferedPageRange() -> draw footer on every page',
 '7. doc.end() flushes to Buffer',
 '8. Upload Buffer: PUT {SUPABASE_URL}/storage/v1/object/reports/{orgId}/{reportId}.pdf',
 '   with Authorization: Bearer {SERVICE_ROLE_KEY}, x-upsert: true',
 '9. Update Report: status=SUCCESS, fileUrl, fileSize, generatedAt',
].forEach(s => bullet(s));

h2('Download (GET /reports/:id/stream)');
['Fetch Report from DB, verify organizationId (tenant isolation)',
 'Check expiresAt > now (7-day expiry)',
 'Download from Supabase Storage via axios (responseType: arraybuffer)',
 'Set Content-Type + Content-Disposition: attachment; filename=... headers',
 'Pipe binary data to HTTP response (avoids CORS issues from direct Supabase redirect)',
].forEach(s => bullet(s));

// ── 11. NOTIFICATIONS ─────────────────────────────────────────────────────────

h1('11. Notifications Module');
body('All emails via SendGrid @sendgrid/mail. From: hello@flareo.in (verified sender domain, SPF+DKIM records in GoDaddy DNS).');

const nCols = [{ l: 'Method', w: 185 }, { l: 'Trigger', w: 110 }, { l: 'Content', w: W - 295 }];
tblHeader(nCols);
[
  ['sendVerificationEmail(to, otp)', 'Registration', '6-digit OTP, 15-min expiry warning, support link'],
  ['sendInviteEmail(to, inviter, org, role, url)', 'Invite member', 'Org name, role, inviter, Accept button, 7-day expiry'],
  ['sendAlertEmail(to, budget, spend, limit)', 'Budget alert', 'Budget name, current vs threshold amount, dashboard link'],
  ['sendAnomalyEmail(to, service, amount, dev)', 'HIGH/CRITICAL anomaly', 'Service, actual vs expected, deviation %, severity'],
  ['sendPasswordResetEmail(to, token)', 'Forgot password', 'Time-limited reset link, security notice'],
].forEach((r, i) => tblRow(r, nCols, i));

// ── 12. FRONTEND ──────────────────────────────────────────────────────────────

h1('12. Frontend Architecture');

h2('Route Structure');
code('/ (landing page)            public\n/(auth)/login               public\n/(auth)/register            public + invite flow via ?invite=TOKEN\n/(auth)/verify-email        public\n/(app)/dashboard            protected - auth required\n/(app)/analytics            protected\n/(app)/recommendations      protected\n/(app)/budgets              protected\n/(app)/reports              protected\n/(app)/cloud-accounts       protected\n/(app)/cloud-accounts/new   protected\n/(app)/settings/*           protected');

h2('Middleware (Edge Runtime)');
body('Runs before every request before the page renders. Only checks cookie existence (not validity — JWT verification would be too slow in Edge Runtime):');
['1. Check if path is in protectedRoutes list',
 '2. Read accessToken cookie from request headers',
 '3. Missing: redirect to /login?redirect={currentPath}',
 '4. Present: allow through — AuthHydrator validates on mount',
].forEach(s => bullet(s));

h2('AuthHydrator Component');
body('Client component in (app)/layout.tsx. Bridges the cookie (middleware sees it) and Zustand store (components use it):');
['If user already in Zustand store (from localStorage): return null, skip fetch',
 'If user null: call GET /auth/me',
 'Success: setAuth({ user, organization, role }) in Zustand store',
 'On 401 (token expired/invalid): redirect to /login',
].forEach(s => bullet(s));

h2('API Client (lib/api.ts)');
body('Axios instance with transparent token refresh:');
['baseURL: /api/v1 (Next.js rewrites proxy to backend in dev, env var in prod)',
 'withCredentials: true — sends httpOnly cookies automatically with every request',
 'Response interceptor: on 401:',
 '  a. Check not already retrying (prevents infinite loop)',
 '  b. Call POST /auth/refresh -> new token pair issued',
 '  c. If success: retry original request transparently',
 '  d. If refresh fails: clearAuth() in Zustand, redirect to /login',
].forEach(s => bullet(s));

h2('State Management');
h3('Zustand (useAuthStore)');
bullet('Stores: user, organization, role — persisted to localStorage (key: flareo-auth)');
bullet('Hydrated from localStorage on page load by Zustand persist middleware');
bullet('Methods: setAuth(data), clearAuth(), setOrganization(org)');

h3('TanStack Query (React Query)');
bullet('Handles all server data: analytics, recommendations, budgets, reports');
bullet('staleTime: 60s, cacheTime: 300s — balances freshness vs network calls');
bullet('Mutations call invalidateQueries to refresh affected data after writes');
bullet('Optimistic updates for status changes (recommendations, alerts read status)');

h2('Key Pages');
const pgCols = [{ l: 'Page', w: 140 }, { l: 'Data Source', w: 130 }, { l: 'Key Features', w: W - 270 }];
tblHeader(pgCols);
[
  ['Dashboard', '/analytics/dashboard', 'Time-aware greeting, 4 KPI cards, 30-day trend chart, top services'],
  ['Analytics', '/analytics/trends + /breakdown + /forecast', 'Date range filter, trend/breakdown/forecast charts, anomalies table'],
  ['Recommendations', '/recommendations', 'Filter by status, action guide modal with AWS steps + CLI on Apply'],
  ['Budgets', '/budgets', 'Budget CRUD, progress bars, alert threshold indicators'],
  ['Reports', '/reports', 'Report history, generate CSV/PDF, polls status, download button'],
  ['Cloud Accounts', '/cloud-accounts', 'List with status badges, sync timestamps, add new account'],
  ['Cloud Accs New', 'POST /cloud-accounts', 'Provider selector, dynamic credential form, live verification'],
  ['Settings Profile', '/users/me', 'Name, email, avatar upload (multipart to /users/me/avatar)'],
  ['Settings Members', '/organizations/:id/members', 'Member list, invite modal, role change, remove'],
].forEach((r, i) => tblRow(r, pgCols, i));

// ── 13. SECURITY ──────────────────────────────────────────────────────────────

h1('13. Security Architecture');
body('Defense-in-depth: 7 independent layers. Bypassing any single layer does not compromise the system.');

const secCols = [{ l: 'Layer', w: 110 }, { l: 'Technology', w: 140 }, { l: 'Protection', w: W - 250 }];
tblHeader(secCols);
[
  ['Transport', 'HTTPS + HSTS 1yr', 'All traffic encrypted. HSTS prevents SSL-stripping.'],
  ['HTTP Headers', 'Helmet.js', 'CSP restricts sources. X-Frame-Options: DENY. X-XSS-Protection.'],
  ['Authentication', 'JWT + httpOnly cookies', 'Tokens inaccessible to JS (XSS-proof). SameSite=Strict blocks CSRF.'],
  ['Authorization', 'JWT guard + RolesGuard', 'Every endpoint requires JWT. RBAC enforced via @Roles() decorator.'],
  ['Data Isolation', 'organizationId scoping', 'All DB queries scoped to JWT.organizationId. Zero cross-tenant leakage.'],
  ['Credential Security', 'AES-256-GCM + bcrypt-12', 'Cloud creds encrypted at rest. Passwords hashed with slow algorithm.'],
  ['Input Validation', 'SanitizationPipe + class-validator', 'HTML stripped globally. All DTO fields type-validated. 1MB size limit.'],
  ['Rate Limiting', 'ThrottlerGuard', '100 req/min global. Auth endpoints have stricter per-route limits.'],
  ['Monitoring', 'Sentry', 'All unhandled errors captured with stack trace + request context.'],
].forEach((r, i) => tblRow(r, secCols, i));

// ── 14. END-TO-END DATA FLOW ──────────────────────────────────────────────────

h1('14. End-to-End Data Flow');

h2('User Registration');
code('Browser POST /auth/register\n  -> ValidationPipe validates DTO fields\n  -> SanitizationPipe strips any HTML\n  -> AuthService.register():\n     -> Check email uniqueness\n     -> bcrypt hash password (12 rounds)\n     -> Prisma transaction: User + Org + Member + Subscription (trial)\n     -> Redis: store OTP hash (TTL 15min)\n     -> SendGrid: verification email with OTP\n     -> Issue JWT pair as httpOnly cookies\n  -> TransformInterceptor wraps: { data: { user, organization }, timestamp }');

h2('AWS Account Connection');
code('Browser POST /cloud-accounts { provider: AWS, accessKeyId, secretAccessKey }\n  -> STS.GetCallerIdentity() -- live credential check\n  -> AES-256-GCM encrypt credentials with unique IV\n  -> Prisma: create CloudAccount\n  -> Bull: enqueue sync job\n  <- Return CloudAccount (status: ACTIVE)\n\nBull Worker (async, concurrency 3):\n  -> Decrypt credentials\n  -> AWS Cost Explorer: GetCostAndUsage (DAILY, SERVICE grouping)\n  -> Batch upsert CostRecords (100 per batch)\n  -> Rebuild DailyCostSummary per date\n  -> Invalidate Redis analytics cache\n  -> Z-score anomaly detection\n  -> 3-detector recommendation engine\n  -> Budget threshold check -> alerts if crossed');

h2('Dashboard Page Load');
code('Request hits Next.js middleware:\n  -> Check accessToken cookie exists -> allow through\n  -> (app)/layout.tsx renders, AuthHydrator mounts:\n     -> Zustand user null (localStorage cleared)\n     -> GET /auth/me -> JwtAuthGuard validates cookie\n     -> setAuth({ user, organization, role }) in Zustand\n  -> Dashboard mounts, React Query: GET /analytics/dashboard\n     -> Backend: Redis cache hit (15min TTL)? Return cached\n     -> Cache miss: Prisma aggregate queries on PostgreSQL\n     -> Store in Redis, return to frontend\n  -> Recharts renders trend chart from /analytics/trends');

// ── 15. ENV VARS ──────────────────────────────────────────────────────────────

h1('15. Environment Variables');

h2('Backend (.env)');
const evCols = [{ l: 'Variable', w: 200 }, { l: 'Purpose', w: W - 200 }];
tblHeader(evCols);
[
  ['DATABASE_URL', 'PostgreSQL connection string (pooled via pgBouncer on Supabase)'],
  ['DIRECT_URL', 'Direct PostgreSQL URL (used by Prisma for schema migrations only)'],
  ['REDIS_URL', 'Redis connection string (Upstash hosted)'],
  ['JWT_SECRET', 'HS256 signing secret for access tokens (minimum 32 characters)'],
  ['JWT_EXPIRY', 'Access token lifetime in seconds (default: 3600 = 1 hour)'],
  ['JWT_REFRESH_EXPIRY', 'Refresh token lifetime in seconds (default: 604800 = 7 days)'],
  ['ENCRYPTION_KEY', 'Exactly 32-char key for AES-256-GCM cloud credential encryption'],
  ['SENDGRID_API_KEY', 'SendGrid API key for transactional email sending'],
  ['SENDGRID_FROM_EMAIL', 'Verified sender address (hello@flareo.in)'],
  ['RAZORPAY_KEY_ID', 'Razorpay public key ID for subscription creation'],
  ['RAZORPAY_KEY_SECRET', 'Razorpay secret key for API calls and webhook verification'],
  ['SUPABASE_URL', 'Supabase project URL for Storage REST API calls'],
  ['SUPABASE_SERVICE_ROLE_KEY', 'Service role JWT (bypasses Row Level Security for Storage)'],
  ['SENTRY_DSN', 'Sentry project DSN for backend error tracking'],
  ['ALLOWED_ORIGINS', 'CORS whitelist: https://flareo.in,https://www.flareo.in'],
  ['FRONTEND_URL', 'Frontend base URL used to build invite links in emails'],
  ['NODE_ENV', 'development or production (controls cookie Secure flag etc.)'],
  ['PORT', 'Backend HTTP port (default 3000)'],
].forEach((r, i) => tblRow(r, evCols, i));

h2('Frontend (.env.local)');
tblHeader(evCols);
[
  ['NEXT_PUBLIC_SENTRY_DSN', 'Sentry DSN for client-side (browser) error tracking'],
  ['NEXT_PUBLIC_RAZORPAY_KEY_ID', 'Razorpay public key for checkout widget (safe to expose)'],
  ['NEXT_PUBLIC_API_URL', 'API base URL (optional — defaults to /api/v1 via Next.js rewrite)'],
].forEach((r, i) => tblRow(r, evCols, i));

// ── 16. API ENDPOINTS ─────────────────────────────────────────────────────────

h1('16. API Endpoints Reference');

const epCols = [{ l: 'Method', w: 55 }, { l: 'Endpoint', w: 195 }, { l: 'Auth', w: 75 }, { l: 'Description', w: W - 325 }];

function epSection(title: string, rows: string[][]) {
  h2(title);
  tblHeader(epCols);
  rows.forEach((r, i) => tblRow(r, epCols, i));
}

epSection('Auth', [
  ['POST', '/auth/register', 'Public', 'Create account + org + 14-day trial subscription'],
  ['POST', '/auth/login', 'Public', 'Authenticate and receive JWT in httpOnly cookies'],
  ['POST', '/auth/refresh', 'Cookie', 'Rotate refresh token, issue new access + refresh pair'],
  ['POST', '/auth/logout', 'JWT', 'Revoke all sessions, clear cookies'],
  ['POST', '/auth/verify-email', 'JWT', 'Verify 6-digit OTP sent to email'],
  ['POST', '/auth/resend-verification', 'JWT', 'Resend OTP verification email'],
  ['GET', '/auth/me', 'JWT', 'Current user profile + organization + role'],
  ['GET', '/auth/invite/:token', 'Public', 'Get invite info (email, org name, role) from Redis token'],
  ['POST', '/auth/accept-invite/:token', 'JWT', 'Accept invite and join organization as member'],
]);

epSection('Cloud Accounts', [
  ['POST', '/cloud-accounts', 'JWT', 'Connect cloud account (verifies credentials live before saving)'],
  ['GET', '/cloud-accounts', 'JWT', 'List all connected accounts with sync status'],
  ['GET', '/cloud-accounts/:id', 'JWT', 'Get single account details'],
  ['DELETE', '/cloud-accounts/:id', 'ADMIN', 'Soft-delete account (sets isActive=false)'],
]);

epSection('Cost Sync', [
  ['GET', '/cost-sync/sync', 'JWT', 'Manually trigger sync for all active accounts in org'],
  ['GET', '/cost-sync/sync/:id', 'JWT', 'Trigger sync for one specific cloud account'],
]);

epSection('Analytics', [
  ['GET', '/analytics/dashboard', 'JWT', 'KPIs: costs, % change, top services, alert count (cached 15min)'],
  ['GET', '/analytics/trends', 'JWT', 'Daily cost trend array for line chart (cached 1hr)'],
  ['GET', '/analytics/breakdown', 'JWT', 'Service breakdown with percentages (cached 1hr)'],
  ['GET', '/analytics/forecast', 'JWT', '30-day cost forecast using linear regression'],
  ['GET', '/analytics/anomalies', 'JWT', 'List detected anomalies, filterable by severity'],
  ['PATCH', '/analytics/anomalies/:id/acknowledge', 'JWT', 'Mark anomaly as acknowledged'],
]);

epSection('Recommendations', [
  ['GET', '/recommendations', 'JWT', 'List recommendations, filterable by status and type'],
  ['PATCH', '/recommendations/:id/status', 'JWT', 'Update to IN_PROGRESS / APPLIED / DISMISSED'],
]);

epSection('Budgets', [
  ['POST', '/budgets', 'ADMIN', 'Create budget with alert rules'],
  ['GET', '/budgets', 'JWT', 'List all budgets with currentSpend and period info'],
  ['GET', '/budgets/:id', 'JWT', 'Get budget + alert rules + recent alerts'],
  ['PATCH', '/budgets/:id', 'ADMIN', 'Update budget amount, period, or alert rules'],
  ['DELETE', '/budgets/:id', 'ADMIN', 'Delete budget and all associated alert rules'],
]);

epSection('Reports', [
  ['POST', '/reports', 'JWT', 'Create report record, async generation starts immediately'],
  ['GET', '/reports', 'JWT', 'List last 50 reports, most recent first'],
  ['GET', '/reports/:id', 'JWT', 'Get report metadata and generation status'],
  ['GET', '/reports/:id/stream', 'JWT', 'Download report file (streams binary from Supabase)'],
]);

epSection('Users', [
  ['GET', '/users/me', 'JWT', 'Get own profile with organization membership'],
  ['PATCH', '/users/me', 'JWT', 'Update name and display preferences'],
  ['POST', '/users/me/avatar', 'JWT', 'Upload profile picture (multipart/form-data, max 5MB)'],
]);

epSection('Organizations', [
  ['GET', '/organizations/:id', 'JWT', 'Get organization details'],
  ['PATCH', '/organizations/:id', 'ADMIN', 'Update org name, logo, settings'],
  ['GET', '/organizations/:id/members', 'JWT', 'List all members with roles and profile info'],
  ['POST', '/organizations/:id/invite', 'ADMIN', 'Invite member by email (direct add or invite link)'],
  ['PATCH', '/organizations/:id/members/:uid/role', 'ADMIN', 'Change a member\'s role'],
  ['DELETE', '/organizations/:id/members/:uid', 'ADMIN', 'Remove member from organization'],
]);

epSection('Billing', [
  ['GET', '/billing/subscription', 'JWT', 'Current subscription: tier, status, limits, trial end'],
  ['POST', '/billing/subscribe', 'ADMIN', 'Create Razorpay subscription for selected plan'],
  ['POST', '/billing/cancel', 'ADMIN', 'Cancel subscription (takes effect at period end)'],
  ['POST', '/billing/webhook', 'Signature', 'Razorpay webhook: activated, charged, cancelled, failed'],
]);

// ── FINALIZE ──────────────────────────────────────────────────────────────────

doc.end();
out.on('finish', () => {
  console.log('PDF generated:', OUT);
});
