'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CloudProvider } from '@flareo/shared';
import { Lock, Eye, Shield, Copy, Check, ExternalLink } from 'lucide-react';

// ─── Provider list ────────────────────────────────────────────────────────────

type ProviderMeta = {
  id: CloudProvider;
  label: string;
  color: string;
  connectionMethod: 'oauth' | 'iam-role' | 'keys';
};

const PROVIDERS: ProviderMeta[] = [
  { id: CloudProvider.AWS, label: 'Amazon Web Services', color: 'border-orange-400', connectionMethod: 'iam-role' },
  { id: CloudProvider.GCP, label: 'Google Cloud Platform', color: 'border-blue-400', connectionMethod: 'oauth' },
  { id: CloudProvider.AZURE, label: 'Microsoft Azure', color: 'border-sky-400', connectionMethod: 'oauth' },
  { id: CloudProvider.DIGITALOCEAN, label: 'DigitalOcean', color: 'border-indigo-400', connectionMethod: 'oauth' },
];

// ─── AWS IAM Role tab ─────────────────────────────────────────────────────────

interface AwsSetupData {
  externalId: string;
  flareoAccountId: string;
}

function AwsIamRoleTab({ accountName }: { accountName: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [setupData, setSetupData] = useState<AwsSetupData | null>(null);
  const [roleArn, setRoleArn] = useState('');
  const [enableOptimizations, setEnableOptimizations] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    api
      .get<{ data: AwsSetupData }>('/cloud-accounts/setup/aws')
      .then((r) => setSetupData(r.data.data))
      .catch(() => setError('Failed to generate setup credentials. Please refresh.'));
  }, []);

  const cfnUrl = setupData
    ? `https://console.aws.amazon.com/cloudformation/home#/stacks/create/review` +
      `?templateURL=${encodeURIComponent('https://flareo-public-assets.s3.ap-south-1.amazonaws.com/cfn/flareo-readonly-role.yaml')}` +
      `&stackName=FlareoConnect` +
      `&param_ExternalId=${encodeURIComponent(setupData.externalId)}` +
      `&param_FlareoAccountId=${encodeURIComponent(setupData.flareoAccountId)}` +
      `&param_EnableOptimizations=${enableOptimizations ? 'Yes' : 'No'}`
    : null;

  const copyExternalId = async () => {
    if (!setupData) return;
    await navigator.clipboard.writeText(setupData.externalId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim()) {
      setError('Please enter an account name above before finishing the connection.');
      return;
    }
    if (!roleArn.trim()) {
      setError('Please paste the Role ARN from the CloudFormation Outputs tab.');
      return;
    }
    if (!setupData) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post('/cloud-accounts', {
        provider: CloudProvider.AWS,
        name: accountName,
        roleArn: roleArn.trim(),
        externalId: setupData.externalId,
        permissionLevel: enableOptimizations ? 'READ_WRITE' : 'READ_ONLY',
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['cloud-accounts-list'] }),
      ]);
      router.push('/cloud-accounts');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(axiosErr.response?.data?.message ?? 'Failed to connect. Check the role ARN.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Step 1 */}
      <div className="bg-orange-50 border border-orange-200 rounded-xl p-5">
        <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide mb-2">Step 1 — Note your External ID</p>
        <p className="text-sm text-gray-600 mb-3">
          This unique ID ties the IAM role to Flareo only. Copy it — you'll need it in CloudFormation.
        </p>
        {setupData ? (
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-white border border-orange-200 rounded-lg px-3 py-2 text-sm font-mono text-gray-800 break-all">
              {setupData.externalId}
            </code>
            <button
              onClick={copyExternalId}
              className="shrink-0 p-2 rounded-lg border border-orange-200 bg-white hover:bg-orange-50 transition-colors"
              title="Copy External ID"
            >
              {copied ? (
                <Check className="h-4 w-4 text-green-600" />
              ) : (
                <Copy className="h-4 w-4 text-gray-500" />
              )}
            </button>
          </div>
        ) : (
          <div className="h-9 bg-orange-100 rounded-lg animate-pulse" />
        )}
      </div>

      {/* Step 1.5 (Opt-in) */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
        <label className="flex items-start gap-3 cursor-pointer group">
          <div className="flex items-center h-5 mt-0.5">
            <input
              type="checkbox"
              checked={enableOptimizations}
              onChange={(e) => setEnableOptimizations(e.target.checked)}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>
          <div>
            <p className="text-sm font-bold text-blue-800 group-hover:text-blue-900">Grant Optimization Permissions</p>
            <p className="text-xs text-blue-600 mt-1 leading-relaxed">
              Enable "One-Click Execution" to let Flareo stop idle instances or release unused EIPs for you. 
              Always requires your final approval for each action.
            </p>
          </div>
        </label>
      </div>

      {/* Step 2 */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Step 2 — Launch the CloudFormation Stack</p>
        <p className="text-sm text-gray-600 mb-4">
          This creates a secure IAM role in your AWS account. Takes about 30 seconds.
        </p>
        <a
          href={cfnUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
            cfnUrl
              ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-100'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
          onClick={(e) => !cfnUrl && e.preventDefault()}
        >
          <ExternalLink className="h-4 w-4" />
          Launch Stack {enableOptimizations ? 'with Optimizations' : 'Read-Only'}
        </a>
      </div>

      {/* Step 3 */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Step 3 — Paste the Role ARN</p>
        <p className="text-sm text-gray-600 mb-4">
          After the stack finishes, go to the <strong>Outputs</strong> tab and copy the <code className="bg-gray-100 px-1 rounded text-xs">RoleArn</code> value.
        </p>
        {error && (
          <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            value={roleArn}
            onChange={(e) => setRoleArn(e.target.value)}
            placeholder="arn:aws:iam::123456789012:role/FlareoRole"
            className="w-full px-3 py-2 border border-blue-100 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400 bg-stone-50"
          />
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isSubmitting || !setupData}
              className="px-6 py-2.5 bg-stone-900 text-white rounded-lg text-sm font-semibold hover:bg-stone-800 disabled:opacity-50 transition-all shadow-md active:scale-95"
            >
              {isSubmitting ? 'Verifying & connecting...' : 'Finish Connection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── AWS Access Keys tab (legacy) ────────────────────────────────────────────

function AwsKeysTab({ accountName }: { accountName: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { register, handleSubmit } = useForm<Record<string, string>>();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (formData: Record<string, string>) => {
    if (!accountName.trim()) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post('/cloud-accounts', {
        provider: CloudProvider.AWS,
        name: accountName,
        credentials: {
          accessKeyId: formData.accessKeyId,
          secretAccessKey: formData.secretAccessKey,
          region: formData.region || 'us-east-1',
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['cloud-accounts-list'] }),
      ]);
      router.push('/cloud-accounts');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(axiosErr.response?.data?.message ?? 'Failed to connect. Check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {[
          { field: 'accessKeyId', label: 'Access Key ID', type: 'text', placeholder: 'AKIAIOSFODNN7EXAMPLE' },
          { field: 'secretAccessKey', label: 'Secret Access Key', type: 'password', placeholder: '••••••••' },
          { field: 'region', label: 'Default Region (optional)', type: 'text', placeholder: 'us-east-1' },
        ].map(({ field, label, type, placeholder }) => (
          <div key={field}>
            <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
            <input
              {...register(field, { required: field !== 'region' })}
              type={type}
              placeholder={placeholder}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        ))}
        <button
          type="submit"
          disabled={isSubmitting || !accountName.trim()}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Verifying & connecting...' : 'Connect Account'}
        </button>
      </form>
    </div>
  );
}

// ─── OAuth provider section ───────────────────────────────────────────────────

interface OAuthProviderFormProps {
  provider: CloudProvider;
  accountName: string;
  onAccountNameChange: (v: string) => void;
}

function OAuthProviderForm({ provider, accountName, onAccountNameChange }: OAuthProviderFormProps) {
  const [projectId, setProjectId] = useState('');
  const [subscriptionId, setSubscriptionId] = useState('');
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { label, buttonLabel, buttonColor, needsProjectId, needsSubscriptionId } = (() => {
    switch (provider) {
      case CloudProvider.GCP:
        return {
          label: 'Google Cloud',
          buttonLabel: 'Continue with Google',
          buttonColor: 'bg-blue-600 hover:bg-blue-700',
          needsProjectId: true,
          needsSubscriptionId: false,
        };
      case CloudProvider.AZURE:
        return {
          label: 'Microsoft Azure',
          buttonLabel: 'Continue with Microsoft',
          buttonColor: 'bg-sky-600 hover:bg-sky-700',
          needsProjectId: false,
          needsSubscriptionId: true,
        };
      case CloudProvider.DIGITALOCEAN:
        return {
          label: 'DigitalOcean',
          buttonLabel: 'Continue with DigitalOcean',
          buttonColor: 'bg-indigo-600 hover:bg-indigo-700',
          needsProjectId: false,
          needsSubscriptionId: false,
        };
      default:
        return { label: '', buttonLabel: '', buttonColor: '', needsProjectId: false, needsSubscriptionId: false };
    }
  })();

  const canConnect =
    accountName.trim() &&
    (!needsProjectId || projectId.trim()) &&
    (!needsSubscriptionId || subscriptionId.trim());

  const handleConnect = async () => {
    if (!canConnect) return;
    setError(null);
    setIsRedirecting(true);
    try {
      const params = new URLSearchParams({ name: accountName });
      if (projectId) params.set('projectId', projectId);
      if (subscriptionId) params.set('subscriptionId', subscriptionId);

      const res = await api.get<{ data: { url: string } }>(
        `/cloud-accounts/oauth/${provider}/authorize?${params.toString()}`,
      );
      // Navigate the browser to the OAuth provider consent screen
      window.location.href = res.data.data.url;
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(axiosErr.response?.data?.message ?? 'Failed to start OAuth flow.');
      setIsRedirecting(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Account Name</label>
        <input
          value={accountName}
          onChange={(e) => onAccountNameChange(e.target.value)}
          placeholder={`My ${label} Account`}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      {needsProjectId && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">GCP Project ID</label>
          <input
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder="my-project-id"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}
      {needsSubscriptionId && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Azure Subscription ID</label>
          <input
            value={subscriptionId}
            onChange={(e) => setSubscriptionId(e.target.value)}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
          />
        </div>
      )}
      <button
        onClick={handleConnect}
        disabled={!canConnect || isRedirecting}
        className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-semibold transition-colors disabled:opacity-50 ${buttonColor}`}
      >
        {isRedirecting ? 'Redirecting...' : buttonLabel}
      </button>
      <p className="text-xs text-gray-500 text-center">
        You'll be redirected to {label} to authorize read-only access. No credentials are stored on Flareo's side.
      </p>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function NewCloudAccountPage() {
  const router = useRouter();
  const [selectedProvider, setSelectedProvider] = useState<CloudProvider | null>(null);
  const [awsTab, setAwsTab] = useState<'iam-role' | 'keys'>('iam-role');
  const [accountName, setAccountName] = useState('');

  const providerMeta = PROVIDERS.find((p) => p.id === selectedProvider);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Connect Cloud Account</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Select your cloud provider and connect securely</p>
      </div>

      {/* Trust banner */}
      <div className="rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/20 p-4 space-y-2">
        <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300 font-semibold text-sm">
          <Lock className="h-4 w-4" />
          Read-only access only
        </div>
        <div className="space-y-1.5">
          {[
            { icon: Eye, text: 'Flareo requests the minimum permissions needed to detect waste.' },
            { icon: Shield, text: 'It cannot delete, stop, or modify anything until you explicitly approve each action.' },
            { icon: Lock, text: 'AWS: no long-lived keys stored — uses IAM Role with temporary credentials.' },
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
        {PROVIDERS.map((p) => (
          <button
            key={p.id}
            onClick={() => { setSelectedProvider(p.id); setAccountName(''); }}
            className={`p-4 border-2 rounded-xl text-left transition-all ${
              selectedProvider === p.id ? `${p.color} bg-gray-50` : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <p className="font-medium text-gray-900 text-sm">{p.label}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {p.connectionMethod === 'iam-role' ? 'IAM Role (no keys)' : 'OAuth — one click'}
            </p>
          </button>
        ))}
      </div>

      {/* Provider form */}
      {selectedProvider && providerMeta && (
        <div className="space-y-4">
          {/* AWS — tabs */}
          {selectedProvider === CloudProvider.AWS && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Name</label>
                <input
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="My AWS Production"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Tabs */}
              <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setAwsTab('iam-role')}
                  className={`flex-1 text-sm py-1.5 rounded-md font-medium transition-colors ${
                    awsTab === 'iam-role' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  IAM Role{' '}
                  <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full ml-1">Recommended</span>
                </button>
                <button
                  onClick={() => setAwsTab('keys')}
                  className={`flex-1 text-sm py-1.5 rounded-md font-medium transition-colors ${
                    awsTab === 'keys' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Access Keys
                  <span className="text-[10px] bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded-full ml-1">Legacy</span>
                </button>
              </div>

              {awsTab === 'iam-role' ? (
                <AwsIamRoleTab accountName={accountName} />
              ) : (
                <AwsKeysTab accountName={accountName} />
              )}
            </>
          )}

          {/* OAuth providers */}
          {selectedProvider !== CloudProvider.AWS && (
            <div className="bg-white border border-gray-200 rounded-xl p-5">
              <OAuthProviderForm
                provider={selectedProvider}
                accountName={accountName}
                onAccountNameChange={setAccountName}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => router.push('/cloud-accounts')}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            ← Cancel
          </button>
        </div>
      )}
    </div>
  );
}
