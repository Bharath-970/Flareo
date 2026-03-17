'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CloudProvider } from '@flareo/shared';
import { CheckCircle, Cloud, Loader2 } from 'lucide-react';

const STEPS = ['Welcome', 'Connect Cloud', 'Done'];

const PROVIDER_FIELDS: Record<string, { label: string; key: string; type?: string }[]> = {
  [CloudProvider.AWS]: [
    { label: 'Access Key ID', key: 'accessKeyId' },
    { label: 'Secret Access Key', key: 'secretAccessKey', type: 'password' },
    { label: 'Region', key: 'region' },
  ],
  [CloudProvider.GCP]: [
    { label: 'Project ID', key: 'projectId' },
    { label: 'Service Account JSON', key: 'serviceAccountJson', type: 'password' },
  ],
  [CloudProvider.AZURE]: [
    { label: 'Tenant ID', key: 'tenantId' },
    { label: 'Client ID', key: 'clientId' },
    { label: 'Client Secret', key: 'clientSecret', type: 'password' },
    { label: 'Subscription ID', key: 'subscriptionId' },
  ],
  [CloudProvider.DIGITALOCEAN]: [
    { label: 'API Token', key: 'apiToken', type: 'password' },
  ],
};

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [provider, setProvider] = useState<CloudProvider | null>(null);
  const [accountName, setAccountName] = useState('');
  const [creds, setCreds] = useState<Record<string, string>>({});

  const connectMutation = useMutation({
    mutationFn: async () => {
      await api.post('/cloud-accounts', {
        name: accountName,
        provider,
        credentials: creds,
      });
    },
    onSuccess: () => setStep(2),
  });

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm w-full max-w-lg p-8">

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-8">
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div className={`flex items-center gap-1.5 text-sm font-medium ${i <= step ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`h-6 w-6 rounded-full flex items-center justify-center text-xs ${i < step ? 'bg-blue-600 text-white' : i === step ? 'border-2 border-blue-600 text-blue-600' : 'border-2 border-gray-300 text-gray-400'}`}>
                  {i < step ? '✓' : i + 1}
                </div>
                {s}
              </div>
              {i < STEPS.length - 1 && <div className="flex-1 h-px bg-gray-200" />}
            </React.Fragment>
          ))}
        </div>

        {/* Step 0: Welcome */}
        {step === 0 && (
          <div className="text-center">
            <Cloud className="h-14 w-14 text-blue-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900">Welcome to Flareo</h2>
            <p className="text-gray-500 mt-2 mb-8">
              Let&apos;s get started by connecting your first cloud account. This takes about 2 minutes.
            </p>
            <button
              onClick={() => setStep(1)}
              className="w-full bg-blue-600 text-white py-2.5 rounded-md font-medium hover:bg-blue-700"
            >
              Get Started
            </button>
            <button
              onClick={() => router.push('/dashboard')}
              className="w-full mt-3 text-gray-500 text-sm hover:text-gray-700"
            >
              Skip for now
            </button>
          </div>
        )}

        {/* Step 1: Connect Cloud */}
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-gray-900">Connect a Cloud Account</h2>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Account Name</label>
              <input
                type="text"
                placeholder="e.g. Production AWS"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Cloud Provider</label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(CloudProvider).map((p) => (
                  <button
                    key={p}
                    onClick={() => { setProvider(p); setCreds({}); }}
                    className={`border-2 rounded-md py-2.5 px-3 text-sm font-medium transition-colors ${provider === p ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300 text-gray-700'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {provider && (
              <div className="space-y-3">
                {PROVIDER_FIELDS[provider].map((field) => (
                  <div key={field.key}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{field.label}</label>
                    <input
                      type={field.type ?? 'text'}
                      value={creds[field.key] ?? ''}
                      onChange={(e) => setCreds({ ...creds, [field.key]: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                ))}
              </div>
            )}

            {connectMutation.isError && (
              <p className="text-sm text-red-600">Failed to connect account. Please check your credentials.</p>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => connectMutation.mutate()}
                disabled={!provider || !accountName || connectMutation.isPending}
                className="flex-1 bg-blue-600 text-white py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {connectMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Connect Account
              </button>
              <button
                onClick={() => router.push('/dashboard')}
                className="px-4 py-2 text-gray-500 text-sm hover:text-gray-700"
              >
                Skip
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Done */}
        {step === 2 && (
          <div className="text-center">
            <CheckCircle className="h-14 w-14 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900">You&apos;re all set!</h2>
            <p className="text-gray-500 mt-2 mb-8">
              Your cloud account is connected. We&apos;re syncing your cost data now — it may take a few minutes.
            </p>
            <button
              onClick={() => router.push('/dashboard')}
              className="w-full bg-blue-600 text-white py-2.5 rounded-md font-medium hover:bg-blue-700"
            >
              Go to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
