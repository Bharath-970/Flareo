import Link from 'next/link';
import { Zap } from 'lucide-react';

export const metadata = { title: 'Terms of Service — Flareo' };

export default function TermsPage() {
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
        <h1 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 mb-3">Terms of Service</h1>
        <p className="text-stone-400 text-sm mb-12">Last updated: March 17, 2026</p>

        <div className="space-y-10 text-stone-600 text-[15px] leading-relaxed">

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">1. Acceptance of terms</h2>
            <p>By creating a Flareo account or using any part of our service, you agree to be bound by these Terms of Service. If you do not agree, do not use Flareo. These terms apply to all users, including individual users and organizations.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">2. Description of service</h2>
            <p>Flareo is a cloud cost intelligence platform that connects to your cloud provider accounts (AWS, GCP, Azure, DigitalOcean), ingests billing data, and provides analytics, anomaly detection, budget management, and cost optimization recommendations.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">3. Account responsibilities</h2>
            <p>You are responsible for maintaining the security of your account credentials and for all activity that occurs under your account. You must notify us immediately of any unauthorized access at <a href="mailto:security@flareo.in" className="text-blue-600 hover:underline">security@flareo.in</a>.</p>
            <p className="mt-3">You must not share login credentials between users. Each team member must have their own account. Organization administrators are responsible for managing member access and permissions.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">4. Acceptable use</h2>
            <p>You agree not to:</p>
            <ul className="list-disc list-inside space-y-2 mt-3">
              <li>Use Flareo for any unlawful purpose</li>
              <li>Attempt to gain unauthorized access to other accounts or systems</li>
              <li>Reverse engineer, decompile, or disassemble any part of the service</li>
              <li>Use the service to store or transmit malicious code</li>
              <li>Resell or sublicense access to the service without written permission</li>
              <li>Exceed any API rate limits or automated access restrictions</li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">5. Billing and payments</h2>
            <p>Paid plans are billed monthly or annually via Razorpay. You authorize us to charge your payment method on each billing cycle. All prices are listed in INR and include applicable taxes.</p>
            <p className="mt-3">New accounts begin with a 14-day free trial on the Starter plan. No credit card is required to start a trial. After the trial, you must select a paid plan to continue using the service.</p>
            <p className="mt-3">Refunds are available within 7 days of a charge if you have not used the service during that billing period. Contact <a href="mailto:billing@flareo.in" className="text-blue-600 hover:underline">billing@flareo.in</a> to request a refund.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">6. Data and privacy</h2>
            <p>Our collection and use of your data is governed by our <Link href="/privacy" className="text-blue-600 hover:underline">Privacy Policy</Link>. By using Flareo, you grant us permission to access your cloud provider billing APIs solely to provide the service.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">7. Uptime and service levels</h2>
            <p>We target 99.9% monthly uptime for the Flareo API and dashboard. Scheduled maintenance windows will be communicated at least 24 hours in advance. Uptime is measured excluding scheduled maintenance and events outside our reasonable control.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">8. Limitation of liability</h2>
            <p>Flareo is provided "as is" without warranties of any kind. We are not liable for any indirect, incidental, special, or consequential damages arising from your use of the service, including but not limited to loss of revenue, data, or business opportunities.</p>
            <p className="mt-3">Our total liability for any claim related to the service shall not exceed the amount you paid us in the 3 months preceding the claim.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">9. Termination</h2>
            <p>You may cancel your account at any time from the billing settings page. We may suspend or terminate your account if you violate these terms. Upon termination, your access to the service will cease and your data will be deleted after 30 days.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">10. Changes to terms</h2>
            <p>We may update these terms at any time. We will notify you by email at least 14 days before any material changes take effect. Your continued use of the service after the effective date constitutes acceptance of the updated terms.</p>
          </section>

          <section>
            <h2 className="font-semibold text-stone-900 text-lg mb-3">11. Contact</h2>
            <p>Questions about these terms? Email us at <a href="mailto:legal@flareo.in" className="text-blue-600 hover:underline">legal@flareo.in</a>.</p>
          </section>

        </div>
      </main>

      <footer className="relative border-t border-stone-200 mt-10 py-8">
        <div className="max-w-4xl mx-auto px-6 flex items-center justify-between text-sm text-stone-400">
          <span>© 2026 Flareo. All rights reserved.</span>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-stone-700 transition-colors">Privacy</Link>
            <Link href="/contact" className="hover:text-stone-700 transition-colors">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
