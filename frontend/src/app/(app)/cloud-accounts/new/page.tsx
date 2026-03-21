'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { CloudProvider } from '@flareo/shared';
import { Lock, Eye, Shield } from 'lucide-react';

const providers = [
  { id: CloudProvider.AWS, label: 'Amazon Web Services', color: 'border-orange-400', fields: ['accessKeyId', 'secretAccessKey', 'region'] },
  { id: CloudProvider.GCP, label: 'Google Cloud Platform', color: 'border-blue-400', fields: ['projectId', 'serviceAccountKey'] },
  { id: CloudProvider.AZURE, label: 'Microsoft Azure', color: 'border-sky-400', fields: ['tenantId', 'clientId', 'clientSecret', 'subscriptionId'] },
  { id: CloudProvider.DIGITALOCEAN, label: 'DigitalOcean', color: 'border-indigo-400', fields: ['apiToken'] },
];

const fieldLabels: Record<string, string> = {
  accessKeyId: 'Access Key ID',
  secretAccessKey: 'Secret Access Key',
  region: 'Default Region (e.g. us-east-1)',
  projectId: 'Project ID',
  serviceAccountKey: 'Service Account Key (JSON)',
  tenantId: 'Tenant ID',
  clientId: 'Client ID',
  clientSecret: 'Client Secret',
  subscriptionId: 'Subscription ID',
  apiToken: 'API Token',
};

export default function NewCloudAccountPage() {
  const router = useRouter();
  const [selectedProvider, setSelectedProvider] = useState<CloudProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit } = useForm<{
    name: string;
    [key: string]: string;
  }>();

  const provider = providers.find((p) => p.id === selectedProvider);

  const onSubmit = async (formData: Record<string, string>) => {
    if (!selectedProvider) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const { name, ...credFields } = formData;
      const credentials: Record<string, string> = {};
      for (const field of provider?.fields ?? []) {
        credentials[field] = credFields[field] ?? '';
      }

      await api.post('/cloud-accounts', { provider: selectedProvider, name, credentials });
      router.push('/cloud-accounts');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(axiosErr.response?.data?.message ?? 'Failed to add account. Check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Connect Cloud Account</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Select your cloud provider and enter credentials</p>
      </div>

      {/* Trust copy — shown BEFORE any credentials (death mode #6) */}
      <div className="rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/20 p-4 space-y-2">
        <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300 font-semibold text-sm">
          <Lock className="h-4 w-4" />
          Read-only access only
        </div>
        <div className="space-y-1.5">
          {[
            { icon: Eye, text: 'Flareo requests the minimum permissions needed to detect waste.' },
            { icon: Shield, text: 'It cannot delete, stop, or modify anything until you explicitly approve each action.' },
            { icon: Lock, text: 'Permissions are scoped to cost data + resource metadata — no application access.' },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-start gap-2">
              <Icon className="h-3.5 w-3.5 text-blue-400 dark:text-blue-500 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-blue-700 dark:text-blue-400">{text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Provider selector */}
      <div className="grid grid-cols-2 gap-3">
        {providers.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelectedProvider(p.id)}
            className={`p-4 border-2 rounded-lg text-left transition-all ${
              selectedProvider === p.id ? `${p.color} bg-gray-50` : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <p className="font-medium text-gray-900 text-sm">{p.label}</p>
            <p className="text-xs text-gray-500 mt-1">{p.id}</p>
          </button>
        ))}
      </div>

      {/* Credential form */}
      {selectedProvider && provider && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Account Name</label>
              <input
                {...register('name', { required: true })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="My AWS Production"
              />
            </div>

            {provider.fields.map((field) => (
              <div key={field}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {fieldLabels[field] ?? field}
                </label>
                {field === 'serviceAccountKey' ? (
                  <textarea
                    {...register(field, { required: true })}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    placeholder='{"type": "service_account", ...}'
                  />
                ) : (
                  <input
                    {...register(field, { required: true })}
                    type={field.toLowerCase().includes('secret') || field === 'apiToken' ? 'password' : 'text'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>
            ))}

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? 'Verifying & connecting...' : 'Connect Account'}
              </button>
              <button
                type="button"
                onClick={() => router.push('/cloud-accounts')}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
