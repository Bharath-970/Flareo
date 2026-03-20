'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Zap, Mail, MessageSquare, ArrowRight } from 'lucide-react';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate submission — wire up to your email service when ready
    await new Promise(r => setTimeout(r, 900));
    setSent(true);
    setLoading(false);
  };

  const channels = [
    { icon: Mail,           label: 'General enquiries',  value: 'hello@flareo.in',    href: 'mailto:hello@flareo.in' },
    { icon: Mail,           label: 'Billing & payments', value: 'billing@flareo.in',  href: 'mailto:billing@flareo.in' },
    { icon: Mail,           label: 'Security issues',    value: 'security@flareo.in', href: 'mailto:security@flareo.in' },
    { icon: MessageSquare,  label: 'Enterprise sales',   value: 'sales@flareo.in',    href: 'mailto:sales@flareo.in' },
  ];

  return (
    <div className="relative min-h-screen bg-[#FAFAF7]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70" />

      {/* Minimal nav */}
      <header className="relative border-b border-stone-200/60 bg-white/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-blue-600 flex items-center justify-center">
              <Zap className="h-3 w-3 text-white" />
            </div>
            <span className="font-bold text-stone-900">Flareo</span>
          </Link>
          <Link href="/" className="text-sm text-stone-500 hover:text-stone-900 transition-colors">← Back to home</Link>
        </div>
      </header>

      <main className="relative max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <p className="text-xs font-semibold text-blue-600 uppercase tracking-widest mb-3">Contact</p>
          <h1 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 mb-4">Get in touch</h1>
          <p className="text-stone-500 text-base max-w-md mx-auto">
            Have a question, found a bug, or want to explore Enterprise? We typically reply within one business day.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">

          {/* Left — channels */}
          <div className="lg:col-span-2 space-y-4">
            <p className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-5">Direct channels</p>
            {channels.map(c => (
              <a key={c.label} href={c.href}
                className="flex items-start gap-4 p-4 bg-white rounded-2xl border border-stone-100 hover:border-stone-300 hover:shadow-sm transition-all group">
                <div className="mt-0.5 h-8 w-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                  <c.icon className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-stone-400 mb-0.5">{c.label}</p>
                  <p className="text-sm font-semibold text-stone-800 group-hover:text-blue-600 transition-colors">{c.value}</p>
                </div>
              </a>
            ))}
          </div>

          {/* Right — form */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-stone-100 p-8 shadow-sm">
              {sent ? (
                <div className="text-center py-10">
                  <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                    <ArrowRight className="h-5 w-5 text-green-600 rotate-[-45deg]" />
                  </div>
                  <h3 className="font-semibold text-stone-900 text-lg mb-2">Message sent</h3>
                  <p className="text-stone-500 text-sm">We&apos;ll get back to you within one business day.</p>
                  <button onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }); }}
                    className="mt-6 text-sm text-blue-600 hover:underline">Send another message</button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1.5">Name</label>
                      <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        placeholder="Your name"
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1.5">Email</label>
                      <input required type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                        placeholder="you@company.com"
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">Subject</label>
                    <input required value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                      placeholder="What's this about?"
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">Message</label>
                    <textarea required rows={5} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                      placeholder="Tell us what you need..."
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all resize-none" />
                  </div>
                  <button type="submit" disabled={loading}
                    className="w-full flex items-center justify-center gap-2 bg-stone-900 text-white text-sm font-semibold py-3 rounded-xl hover:bg-stone-700 transition-colors disabled:opacity-60">
                    {loading ? 'Sending…' : <>Send message <ArrowRight className="h-4 w-4" /></>}
                  </button>
                </form>
              )}
            </div>
          </div>

        </div>
      </main>

      <footer className="relative border-t border-stone-200 mt-10 py-8">
        <div className="max-w-5xl mx-auto px-6 flex items-center justify-between text-sm text-stone-400">
          <span>© 2026 Flareo. All rights reserved.</span>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-stone-700 transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-stone-700 transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
