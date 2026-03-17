import Link from 'next/link';
import { Zap } from 'lucide-react';

export const metadata = { title: 'Privacy Policy — Flareo' };

export default function PrivacyPage() {
  return (
    <div className="relative min-h-screen bg-[#FAFAF7]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70" />

      {/* Minimal nav */}
      <header className="relative border-b border-stone-200/60 bg-white/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-blue-600 flex items-center justify-center">
              <Zap className="h-3 w-3 text-white" />
            </div>
            <span className="font-bold text-stone-900">Flareo</span>
          </Link>
          <Link href="/" className="text-sm text-stone-500 hover:text-stone-900 transition-colors">← Back to home</Link>
        </div>
      </header>

      <main className="relative max-w-3xl mx-auto px-6 py-20">
        <p className="text-xs font-semibold text-blue-600 uppercase tracking-widest mb-3">Legal</p>
        <h1 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 mb-3">Privacy Policy</h1>
        <p className="text-stone-400 text-sm mb-12">Last updated: March 17, 2026</p>

        <div className="space-y-10 text-stone-600 text-[15px] leading-relaxed">

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">1. Information we collect</h2>
            <p>When you create a Flareo account, we collect your name, email address, and organization name. When you connect cloud accounts, we collect and store the credentials you provide (AWS access keys, GCP service account keys, Azure client secrets, DigitalOcean API tokens) encrypted at rest using AES-256.</p>
            <p className="mt-3">We also collect usage data such as pages visited, features used, and session duration to improve the product.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">2. How we use your information</h2>
            <ul className="list-disc list-inside space-y-2">
              <li>To provide and operate the Flareo platform</li>
              <li>To sync cost data from your connected cloud providers</li>
              <li>To send budget alerts and anomaly notifications</li>
              <li>To generate reports and analytics you request</li>
              <li>To improve and develop new features</li>
              <li>To communicate product updates and billing information</li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">3. Data storage and security</h2>
            <p>Your data is stored on Supabase-managed PostgreSQL databases hosted in the AWS ap-southeast-1 region. Cloud provider credentials are encrypted with <strong>AES-256-GCM authenticated encryption</strong> before storage — the algorithm provides both confidentiality and integrity verification, protecting against tampering. Encryption keys are never stored alongside the data.</p>
            <p className="mt-3">We use TLS 1.3 for all data in transit. Session tokens are stored exclusively in <strong>httpOnly, Secure, SameSite cookies</strong> — they are never accessible to JavaScript, eliminating the risk of token theft via XSS. Access tokens expire after 1 hour and refresh tokens after 7 days.</p>
            <p className="mt-3">All authentication attempts are logged. Accounts are locked after 10 consecutive failed login attempts. Passwords must meet a minimum complexity requirement (uppercase, lowercase, number, and special character). All sessions can be viewed and revoked from your account settings.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">4. Data sharing</h2>
            <p>We do not sell, rent, or share your personal data with third parties for marketing purposes. We may share data with:</p>
            <ul className="list-disc list-inside space-y-2 mt-3">
              <li><strong>Supabase</strong> — database hosting</li>
              <li><strong>Upstash</strong> — Redis caching and job queues</li>
              <li><strong>SendGrid</strong> — transactional email delivery</li>
              <li><strong>Razorpay</strong> — payment processing (billing data only)</li>
            </ul>
            <p className="mt-3">Each sub-processor is bound by data processing agreements consistent with applicable privacy laws.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">5. Data retention</h2>
            <p>We retain your account data for as long as your account is active. Cost records and analytics data are retained based on your plan tier (30 days on Starter, 12 months on Professional, unlimited on Enterprise). You may request deletion of your account and all associated data at any time.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">6. Your rights</h2>
            <p>You have the right to access, correct, export, or delete your personal data. To exercise any of these rights, contact us at <a href="mailto:privacy@flareo.in" className="text-blue-600 hover:underline">privacy@flareo.in</a>. We will respond within 30 days.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">7. Cookies</h2>
            <p>We use only essential cookies necessary to maintain your session. We do not use tracking or advertising cookies. You can disable cookies in your browser but this will prevent you from staying logged in.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">8. Changes to this policy</h2>
            <p>We may update this policy from time to time. We will notify you by email of any material changes at least 14 days before they take effect.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">9. Contact</h2>
            <p>Questions about this policy? Email us at <a href="mailto:privacy@flareo.in" className="text-blue-600 hover:underline">privacy@flareo.in</a>.</p>
          </section>

        </div>
      </main>

      <footer className="relative border-t border-stone-200 mt-10 py-8">
        <div className="max-w-4xl mx-auto px-6 flex items-center justify-between text-sm text-stone-400">
          <span>© 2026 Flareo. All rights reserved.</span>
          <div className="flex gap-6">
            <Link href="/terms" className="hover:text-stone-700 transition-colors">Terms</Link>
            <Link href="/contact" className="hover:text-stone-700 transition-colors">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
