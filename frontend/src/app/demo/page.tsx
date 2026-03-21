'use client';

import React from 'react';
import Link from 'next/link';
import {
  TrendingUp, Cloud, DollarSign, AlertTriangle,
  Lightbulb, ArrowRight, ShieldCheck, Sun, X,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

const TREND_DATA = [
  { date: '02-20', amount: 8200 },
  { date: '02-21', amount: 7800 },
  { date: '02-22', amount: 9100 },
  { date: '02-23', amount: 8600 },
  { date: '02-24', amount: 10200 },
  { date: '02-25', amount: 9400 },
  { date: '02-26', amount: 8900 },
  { date: '02-27', amount: 11300 },
  { date: '02-28', amount: 10800 },
  { date: '03-01', amount: 12100 },
  { date: '03-02', amount: 11600 },
  { date: '03-03', amount: 13200 },
  { date: '03-04', amount: 12400 },
  { date: '03-05', amount: 14100 },
  { date: '03-06', amount: 13500 },
  { date: '03-07', amount: 15200 },
  { date: '03-08', amount: 14600 },
  { date: '03-09', amount: 16100 },
  { date: '03-10', amount: 15400 },
  { date: '03-11', amount: 17200 },
  { date: '03-12', amount: 16800 },
  { date: '03-13', amount: 18400 },
  { date: '03-14', amount: 17600 },
  { date: '03-15', amount: 19200 },
  { date: '03-16', amount: 18100 },
  { date: '03-17', amount: 20400 },
  { date: '03-18', amount: 19800 },
  { date: '03-19', amount: 21600 },
  { date: '03-20', amount: 20900 },
  { date: '03-21', amount: 22300 },
];

const TOP_SERVICES = [
  { service: 'Amazon EC2', amount: 89400 },
  { service: 'Google Cloud Run', amount: 43200 },
  { service: 'Azure App Service', amount: 31800 },
  { service: 'Amazon S3', amount: 18600 },
  { service: 'Cloud SQL', amount: 12100 },
];

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

const ALERTS = [
  { id: '1', budget: 'AWS Production', message: 'Reached 90% of ₹1,00,000 monthly budget', isRead: false, time: '2h ago' },
  { id: '2', budget: 'GCP Analytics', message: 'Exceeded ₹50,000 budget by ₹4,200', isRead: false, time: '5h ago' },
  { id: '3', budget: 'Azure Dev', message: 'Reached 75% of ₹25,000 monthly budget', isRead: true, time: '1d ago' },
];

const RECOMMENDATIONS = [
  { id: '1', type: 'Idle Resource', service: 'EC2 · i-0a3f2b1c', saving: '₹3,200/mo', effort: 'Low', color: 'text-green-600 bg-green-50' },
  { id: '2', type: 'Reserved Instance', service: 'Amazon EC2', saving: '₹26,800/mo', effort: 'Medium', color: 'text-blue-600 bg-blue-50' },
  { id: '3', type: 'Rightsizing', service: 'Cloud SQL · db-prod', saving: '₹2,400/mo', effort: 'High', color: 'text-purple-600 bg-purple-50' },
];

function StatCard({ title, value, icon, subtitle, subtitleColor = 'text-gray-500' }: {
  title: string; value: string; icon: React.ReactNode; subtitle: string; subtitleColor?: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {icon}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className={`text-xs mt-1 ${subtitleColor}`}>{subtitle}</p>
    </div>
  );
}

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF7]">
      {/* Demo banner */}
      <div className="bg-stone-900 text-white text-center py-2.5 px-4 text-sm flex items-center justify-center gap-3">
        <span className="font-medium">You&apos;re viewing a demo — data is for illustration only</span>
        <Link href="/register" className="bg-white text-stone-900 font-semibold text-xs px-3 py-1 rounded-full hover:bg-stone-100 transition-colors">
          Start for free
        </Link>
        <Link href="/" className="text-stone-400 hover:text-white ml-1">
          <X className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex min-h-[calc(100vh-40px)]">
        {/* Mock sidebar */}
        <div className="w-56 bg-white border-r border-stone-100 flex-shrink-0 hidden md:flex flex-col py-6 px-4 gap-1">
          <div className="flex items-center gap-2 px-3 mb-6">
            <div className="h-7 w-7 rounded-lg bg-stone-900 flex items-center justify-center">
              <span className="text-white text-xs font-bold">F</span>
            </div>
            <span className="font-semibold text-stone-900 text-sm">Flareo</span>
          </div>
          {['Dashboard', 'Analytics', 'Cloud Accounts', 'Budgets', 'Recommendations', 'Reports', 'Alerts'].map((item, i) => (
            <div key={item} className={`px-3 py-2 rounded-lg text-sm ${i === 0 ? 'bg-stone-100 font-medium text-stone-900' : 'text-stone-500'}`}>
              {item}
            </div>
          ))}
        </div>

        {/* Main content */}
        <main className="flex-1 overflow-auto">
          <div className="sticky top-0 z-10 flex justify-end px-8 py-3 bg-[#FAFAF7]/80 backdrop-blur-sm border-b border-stone-100/60">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-stone-200 flex items-center justify-center text-xs font-medium text-stone-600">AD</div>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-8 py-6 space-y-6">
            {/* Header */}
            <div>
              <p className="flex items-center gap-1.5 text-sm font-medium text-stone-400 mb-0.5">
                <Sun className="h-4 w-4 text-orange-400" strokeWidth={1.5} />
                Good afternoon, Acme Corp
              </p>
              <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
              <p className="text-gray-500 mt-1">Your cloud spending overview</p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="This Month"
                value="₹2,23,400"
                icon={<DollarSign className="h-5 w-5 text-blue-500" />}
                subtitle="Current billing period"
              />
              <StatCard
                title="Last 30 Days"
                value="₹4,12,800"
                icon={<TrendingUp className="h-5 w-5 text-red-500" />}
                subtitle="+18.4% vs previous period"
                subtitleColor="text-red-500"
              />
              <StatCard
                title="Cloud Accounts"
                value="4"
                icon={<Cloud className="h-5 w-5 text-indigo-500" />}
                subtitle="AWS · GCP · Azure · DigitalOcean"
              />
              <StatCard
                title="Active Alerts"
                value="2"
                icon={<AlertTriangle className="h-5 w-5 text-yellow-500" />}
                subtitle="Unread budget alerts"
                subtitleColor="text-yellow-600"
              />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-base font-semibold text-gray-900 mb-4">Cost Trend (Last 30 Days)</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={TREND_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip formatter={(v: number) => [`₹${v.toLocaleString()}`, 'Spend']} />
                    <Line type="monotone" dataKey="amount" stroke="#3B82F6" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-base font-semibold text-gray-900 mb-4">Top Services</h2>
                <div className="space-y-3">
                  {TOP_SERVICES.map((s, i) => (
                    <div key={s.service} className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i] }} />
                      <div className="flex-1 min-w-0 flex justify-between items-center">
                        <p className="text-sm text-gray-700 truncate">{s.service}</p>
                        <p className="text-sm font-medium text-gray-900 ml-2">₹{(s.amount / 1000).toFixed(1)}k</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recommendations */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-gray-900">Cost Recommendations</h2>
                <span className="text-xs bg-green-50 text-green-700 font-medium px-2.5 py-1 rounded-full">₹32,400/mo potential savings</span>
              </div>
              <div className="space-y-3">
                {RECOMMENDATIONS.map((r) => (
                  <div key={r.id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-stone-50 border border-stone-100">
                    <div className="flex items-center gap-3">
                      <Lightbulb className="h-4 w-4 text-stone-400 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-stone-900">{r.type}</p>
                        <p className="text-xs text-stone-500">{r.service}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${r.color}`}>{r.effort} effort</span>
                      <span className="text-sm font-semibold text-green-600">{r.saving}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Alerts */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-gray-900">Recent Alerts</h2>
                <span className="text-sm font-medium text-blue-600 flex items-center gap-1">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="space-y-2">
                {ALERTS.map((alert) => (
                  <div key={alert.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${alert.isRead ? 'bg-stone-50' : 'bg-yellow-50 border border-yellow-100'}`}>
                    <AlertTriangle className={`h-4 w-4 flex-shrink-0 ${alert.isRead ? 'text-stone-400' : 'text-yellow-500'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">{alert.budget}</p>
                      <p className="text-xs text-stone-500 truncate">{alert.message}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!alert.isRead && <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" />}
                      <span className="text-xs text-stone-400">{alert.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* All clear */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-emerald-900">Ready to track your real costs?</p>
                <p className="text-sm text-emerald-700 mt-0.5">
                  Connect your cloud accounts and start saving.{' '}
                  <Link href="/register" className="underline font-medium">Create free account →</Link>
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
