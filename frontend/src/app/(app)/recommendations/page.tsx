'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CloudProvider, PlanTier } from '@flareo/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toaster';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import {
  Lightbulb, CheckCircle, XCircle, TrendingDown, AlertTriangle,
  Terminal, Info, X, ArrowRight, Zap,
} from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';

interface Recommendation {
  id: string;
  type: string;
  title: string;
  description: string;
  region?: string | null;
  resourceId?: string | null;
  estimatedMonthlySavings: number;
  effort: string | null;
  priority: number;
  status: 'OPEN' | 'IN_PROGRESS' | 'APPLIED' | 'DISMISSED';
  currency: string;
  cloudAccount: { name: string; provider: string };
  metadata?: Record<string, any>;
}

const effortColor: Record<string, string> = {
  LOW: 'bg-green-100 text-green-700',
  MEDIUM: 'bg-yellow-100 text-yellow-700',
  HIGH: 'bg-red-100 text-red-700',
};

const typeLabel: Record<string, string> = {
  IDLE_RESOURCE: 'Idle Resource',
  RIGHTSIZING: 'Rightsizing',
  RESERVED_INSTANCE: 'Reserved Instance',
  SPOT_INSTANCE: 'Spot Instance',
  STORAGE_OPTIMIZATION: 'Storage Optimization',
  NETWORK_OPTIMIZATION: 'Network Optimization',
};

interface ActionGuide {
  irreversible: boolean;
  warning?: string;
  impact: string[];
  steps: string[];
  cli?: string;
}

// Use structured data from recommendation metadata
function getEffectiveRegion(rec: Recommendation): string | null {
  return rec.metadata?.region ?? rec.region ?? null;
}

function getEffectiveZone(rec: Recommendation): string | null {
  return rec.metadata?.zone ?? rec.metadata?.region ?? rec.region ?? null;
}

function getEffectiveResourceGroup(rec: Recommendation): string | null {
  return rec.metadata?.resourceGroup ?? null;
}

function withAwsRegion(command: string, rec: Recommendation): string {
  const region = getEffectiveRegion(rec);
  if (region) return `${command} --region ${region}`;
  return `${command} --region <YOUR_REGION>\n# Replace <YOUR_REGION> with the resource's AWS region`;
}

function withGcpZone(command: string, rec: Recommendation): string {
  const zone = getEffectiveZone(rec);
  if (zone) return `${command} --zone=${zone}`;
  return `${command} --zone=<YOUR_ZONE>\n# Replace <YOUR_ZONE> with the resource's GCP zone`;
}

function withAzureRgAndVmName(command: string, rec: Recommendation): string {
  const rg = getEffectiveResourceGroup(rec);
  const vmName = rec.resourceId?.split('/').pop(); // Assuming resourceId is VM name or ends with it
  if (rg && vmName) return `${command} --resource-group ${rg} --name ${vmName}`;
  return `${command} --resource-group <RESOURCE_GROUP> --name <VM_NAME>\n# Replace with actual resource group and VM name`;
}

function withDoDropletId(command: string, rec: Recommendation): string {
  const dropletId = rec.resourceId; // Assuming resourceId is the Droplet ID
  if (dropletId) return `${command} ${dropletId}`;
  return `${command} <DROPLET_ID>\n# Replace <DROPLET_ID> with the actual Droplet ID`;
}

function getActionGuide(rec: Recommendation): ActionGuide {
  const t = rec.type;
  const title = rec.title.toLowerCase();
  const provider = rec.cloudAccount.provider;
  const currency = rec.currency;

  if (provider === CloudProvider.AWS) {
    if (t === 'IDLE_RESOURCE' && title.includes('load balancer')) {
      return {
        irreversible: true,
        warning: 'This permanently deletes the load balancer. Update any DNS records or Route 53 aliases pointing to it first.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month immediately`,
          'The ALB and its listeners will be permanently removed',
          'Any targets registered to this ALB will be deregistered',
          'Existing connections will be dropped',
        ],
        steps: [
          'Open the AWS Console → EC2 → Load Balancers',
          'Identify the Application Load Balancer receiving 0 requests',
          'Check the Listeners tab — confirm no active rules are needed',
          'Go to Route 53 (or your DNS provider) and remove any alias records pointing to this ALB',
          'Back in Load Balancers — select the ALB → Actions → Delete load balancer',
          'Type "confirm" in the prompt and click Delete',
          'Return here and click "Mark as applied" to record the saving',
        ],
        cli: withAwsRegion('aws elbv2 delete-load-balancer --load-balancer-arn <ALB_ARN>', rec),
      };
    }

    if (t === 'IDLE_RESOURCE') {
      return {
        irreversible: false,
        warning: 'Verify the resource is truly idle before deleting. Check CloudWatch metrics for recent activity.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'The idle resource will be stopped or deleted',
          'No active workloads should be affected',
        ],
        steps: [
          'Open the AWS Console and navigate to the relevant service',
          'Check CloudWatch metrics — confirm the resource has had no activity for 14+ days',
          'Stop or terminate the idle resource',
          'Monitor for 24 hours to ensure nothing breaks',
          'Return here and click "Mark as applied"',
        ],
      };
    }

    if (t === 'RIGHTSIZING') {
      return {
        irreversible: false,
        warning: 'Downsizing reduces compute headroom. Monitor CPU and memory closely for 48 hours after the change.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month (~38% reduction)`,
          'vCPU and RAM will be reduced to match actual usage',
          'Application performance stays the same if avg CPU < 15%',
          'Instance must be stopped briefly during the resize',
        ],
        steps: [
          'Open AWS Console → EC2 → Instances',
          'Select the over-provisioned instance → Instance State → Stop',
          'Wait for the instance to fully stop (Status: stopped)',
          'Actions → Instance Settings → Change Instance Type',
          'Select the recommended type (e.g. t3.small)',
          'Start the instance → verify your application is running',
          'Set a CloudWatch alarm: CPU > 80% for 15 min → notify you',
          'Return here and click "Mark as applied"',
        ],
        cli: withAwsRegion('aws ec2 modify-instance-attribute --instance-id <ID> --instance-type t3.small', rec),
      };
    }

    if (t === 'RESERVED_INSTANCE') {
      return {
        irreversible: false,
        warning: 'Reserved Instances are a 1-year commitment. You pay for the full term regardless of usage. Confirm you need this instance for at least 12 months.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month (~42% vs on-demand)`,
          'No change to the running instance — billing switches automatically',
          'Commitment: 1 year, paid monthly or upfront',
          'Savings begin immediately after purchase',
        ],
        steps: [
          'Open AWS Console → RDS → Reserved instances',
          'Click "Purchase reserved DB instances"',
          'Select the same DB instance class you are currently running',
          'Choose Term: 1 year, Offering type: Partial Upfront (best balance)',
          'Set Quantity to match your current instance count',
          'Review the total cost and confirm purchase',
          'AWS will automatically apply the RI discount to matching instances',
          'Return here and click "Mark as applied"',
        ],
      };
    }

    if (t === 'STORAGE_OPTIMIZATION') {
      return {
        irreversible: false,
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month on storage costs`,
          'Objects not accessed in 30 days auto-move to cheaper storage tiers',
          'Zero downtime — objects remain fully accessible at all times',
          'Slight retrieval latency from Archive tiers (milliseconds to seconds)',
        ],
        steps: [
          'Open AWS Console → S3 → select the bucket',
          'Go to Management tab → Create lifecycle rule',
          'Name the rule "intelligent-tiering", apply to all objects',
          'Add transition: "Move current versions to Intelligent-Tiering" — After 0 days',
          'Save the rule — AWS will begin tiering objects automatically',
          'Repeat for each affected bucket (you have 3)',
          'Return here and click "Mark as applied"',
        ],
        cli: 'aws s3 cp s3://BUCKET s3://BUCKET --recursive --storage-class INTELLIGENT_TIERING',
      };
    }
  } else if (provider === CloudProvider.GCP) {
    if (t === 'IDLE_RESOURCE' && title.includes('compute instance')) {
      return {
        irreversible: false,
        warning: 'Verify the VM is truly idle before stopping. Check Cloud Monitoring for recent activity.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'The idle VM will be stopped',
          'Disk and IP will be preserved',
        ],
        steps: [
          'Open the GCP Console → Compute Engine → VM Instances',
          'Identify the idle VM',
          'Check Cloud Monitoring for CPU/network activity — confirm no activity for 14+ days',
          'Select the VM → STOP',
          'Monitor for 24 hours to ensure nothing breaks',
          'Return here and click "Mark as applied"',
        ],
        cli: withGcpZone('gcloud compute instances stop <INSTANCE_NAME>', rec),
      };
    }
    if (t === 'IDLE_RESOURCE' && title.includes('persistent disk')) {
      return {
        irreversible: true,
        warning: 'Disk data will be permanently lost. Ensure no critical data is stored and no snapshots are needed.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'The persistent disk will be deleted',
          'This action is irreversible',
        ],
        steps: [
          'Open the GCP Console → Compute Engine → Disks',
          'Identify the idle disk',
          'Confirm the disk is unattached to any VM',
          'Select the disk → DELETE',
          'Type "DELETE" to confirm',
          'Return here and click "Mark as applied"',
        ],
        cli: withGcpZone('gcloud compute disks delete <DISK_NAME>', rec),
      };
    }
    if (t === 'RIGHTSIZING' && title.includes('compute instance')) {
      return {
        irreversible: false,
        warning: 'Downsizing reduces compute headroom. Monitor CPU and memory closely for 48 hours after the change.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'vCPU and RAM will be reduced to match actual usage',
          'Instance must be stopped briefly during the resize',
        ],
        steps: [
          'Open GCP Console → Compute Engine → VM Instances',
          'Select the over-provisioned instance → STOP',
          'Wait for the instance to fully stop',
          'Click EDIT → Machine type → change to recommended (e.g., e2-medium)',
          'Click START → verify your application is running',
          'Set a Cloud Monitoring alert: CPU > 80% for 15 min → notify you',
          'Return here and click "Mark as applied"',
        ],
        cli: withGcpZone('gcloud compute instances set-machine-type <INSTANCE_NAME> --machine-type=e2-medium', rec),
      };
    }
  } else if (provider === CloudProvider.AZURE) {
    if (t === 'IDLE_RESOURCE' && title.includes('virtual machine')) {
      return {
        irreversible: false,
        warning: 'Verify the VM is truly idle before deallocating. Check Azure Monitor for recent activity.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'The idle VM will be deallocated (compute billing stops)',
          'Disk and public IP will be preserved',
        ],
        steps: [
          'Open the Azure Portal → Virtual Machines',
          'Identify the idle VM',
          'Check Azure Monitor for CPU/network activity — confirm no activity for 14+ days',
          'Select the VM → Stop (Deallocate)',
          'Monitor for 24 hours to ensure nothing breaks',
          'Return here and click "Mark as applied"',
        ],
        cli: withAzureRgAndVmName('az vm deallocate', rec),
      };
    }
    if (t === 'IDLE_RESOURCE' && title.includes('managed disk')) {
      return {
        irreversible: true,
        warning: 'Disk data will be permanently lost. Ensure no critical data is stored and no snapshots are needed.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'The managed disk will be deleted',
          'This action is irreversible',
        ],
        steps: [
          'Open the Azure Portal → Disks',
          'Identify the idle disk',
          'Confirm the disk is unattached to any VM',
          'Select the disk → Delete',
          'Type "Yes" to confirm',
          'Return here and click "Mark as applied"',
        ],
        cli: `az disk delete --resource-group ${getEffectiveResourceGroup(rec) ?? '<RESOURCE_GROUP>'} --name ${rec.resourceId?.split('/').pop() ?? '<DISK_NAME>'}`,
      };
    }
    if (t === 'RIGHTSIZING' && title.includes('virtual machine')) {
      return {
        irreversible: false,
        warning: 'Downsizing reduces compute headroom. Monitor CPU and memory closely for 48 hours after the change.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'VM size will be reduced to match actual usage',
          'VM must be deallocated briefly during the resize',
        ],
        steps: [
          'Open Azure Portal → Virtual Machines',
          'Select the over-provisioned VM → Stop',
          'Wait for the VM to deallocate',
          'Click Size → change to recommended (e.g., Standard_B2s)',
          'Click Start → verify your application is running',
          'Set an Azure Monitor alert: CPU > 80% for 15 min → notify you',
          'Return here and click "Mark as applied"',
        ],
        cli: withAzureRgAndVmName('az vm resize --size Standard_B2s', rec),
      };
    }
  } else if (provider === CloudProvider.DIGITALOCEAN) {
    if (t === 'IDLE_RESOURCE' && title.includes('droplet')) {
      return {
        irreversible: false,
        warning: 'Verify the Droplet is truly idle before powering off. DigitalOcean still bills for powered-off Droplets.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month (by evaluating for deletion)`,
          'The idle Droplet will be powered off',
          'IP and disk will be preserved',
        ],
        steps: [
          'Open the DigitalOcean Console → Droplets',
          'Identify the idle Droplet',
          'Check Droplet graphs for CPU/network activity — confirm no activity for 14+ days',
          'Select the Droplet → Power → Power Off',
          'Monitor for 24 hours to ensure nothing breaks',
          'Return here and click "Mark as applied"',
        ],
        cli: withDoDropletId('doctl compute droplet-action power-off', rec),
      };
    }
    if (t === 'IDLE_RESOURCE' && title.includes('volume')) {
      return {
        irreversible: true,
        warning: 'Volume data will be permanently lost. Ensure no critical data is stored.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'The volume will be deleted',
          'This action is irreversible',
        ],
        steps: [
          'Open the DigitalOcean Console → Volumes',
          'Identify the idle volume',
          'Confirm the volume is detached from any Droplet',
          'Select the volume → More → Destroy',
          'Type the volume name to confirm',
          'Return here and click "Mark as applied"',
        ],
        cli: withDoDropletId('doctl compute volume delete', rec),
      };
    }
    if (t === 'RIGHTSIZING' && title.includes('droplet')) {
      return {
        irreversible: false,
        warning: 'Downsizing reduces compute headroom. Monitor CPU and memory closely for 48 hours after the change.',
        impact: [
          `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
          'Droplet size will be reduced to match actual usage',
          'Droplet must be powered off briefly during the resize',
        ],
        steps: [
          'Open DigitalOcean Console → Droplets',
          'Select the over-provisioned Droplet → Power → Power Off',
          'Wait for the Droplet to power off',
          'Click Resize → change to recommended (e.g., s-1vcpu-1gb)',
          'Click Power → Power On → verify your application is running',
          'Set a monitoring alert: CPU > 80% for 15 min → notify you',
          'Return here and click "Mark as applied"',
        ],
        cli: withDoDropletId('doctl compute droplet-action resize --size s-1vcpu-1gb', rec),
      };
    }
  }

  // Generic fallback
  return {
    irreversible: false,
    impact: [
      `Save ~${formatCurrency(rec.estimatedMonthlySavings, currency)}/month`,
      'Follow the steps below to apply this optimization',
    ],
    steps: [
      'Review the recommendation details above',
      `Log into your ${provider} Console`,
      'Apply the recommended configuration change',
      'Verify the change is working as expected',
      'Return here and click "Mark as applied"',
    ],
  };
}

// IAM Policy for AWS write permissions
const IAM_POLICY_JSON = `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ec2:StopInstances",
        "ec2:StartInstances",
        "ec2:TerminateInstances",
        "ec2:DeleteVolume",
        "ec2:ReleaseAddress",
        "ec2:ModifyInstanceAttribute",
        "s3:DeleteObject",
        "s3:DeleteBucket",
        "s3:ListBucket",
        "s3:GetBucketVersioning",
        "s3:PutBucketVersioning",
        "rds:StopDBInstance",
        "rds:StartDBInstance",
        "rds:ModifyDBInstance"
      ],
      "Resource": "*"
    }
  ]
}`;

function ApplyModal({
  rec,
  onExecute,
  onMarkApplied,
  onClose,
  isPending,
}: {
  rec: Recommendation;
  onExecute: () => void;
  onMarkApplied: () => void;
  onClose: () => void;
  isPending: boolean;
}) {
  const guide = getActionGuide(rec);
  const currency = useAuthStore((s) => s.organization?.currency ?? 'INR');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-stone-100">
          <div className="flex-1 pr-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                {typeLabel[rec.type] ?? rec.type}
              </span>
            </div>
            <h2 className="text-lg font-bold text-stone-900">{rec.title}</h2>
            <p className="text-sm text-stone-500 mt-1">{rec.description}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-all flex-shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Savings callout */}
          <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
            <TrendingDown className="h-5 w-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-green-800">
                {formatCurrency(rec.estimatedMonthlySavings, currency)}/month savings
              </p>
              <p className="text-xs text-green-600 mt-0.5">After applying this recommendation</p>
            </div>
          </div>

          {/* Warning */}
          {guide.irreversible && (
            <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700 font-medium">
                This action is <strong>irreversible</strong>. {guide.warning}
              </p>
            </div>
          )}
          {!guide.irreversible && guide.warning && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <Info className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-amber-700">{guide.warning}</p>
            </div>
          )}

          {/* What will change */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2.5">
              What changes
            </h3>
            <ul className="space-y-2">
              {guide.impact.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-stone-700">
                  <Zap className="h-3.5 w-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Steps */}
          <div className="pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2.5">
              Steps to apply
            </h3>
            <ol className="space-y-2.5">
              {guide.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex-shrink-0 h-5 w-5 rounded-full bg-stone-900 text-white text-[10px] font-bold flex items-center justify-center mt-0.5 dark:bg-gray-700">
                    {i + 1}
                  </span>
                  <p className="text-sm text-stone-700 leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* CLI snippet */}
          {guide.cli && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2 flex items-center gap-1.5">
                <Terminal className="h-3 w-3" /> Or use CLI
              </h3>
              <pre className="bg-stone-900 text-green-400 text-xs rounded-xl px-4 py-3 overflow-x-auto font-mono leading-relaxed whitespace-pre-wrap break-all">
                {guide.cli}
              </pre>
            </div>
          )}

          {/* Note */}
          <p className="text-xs text-stone-400 bg-stone-50 rounded-xl px-4 py-3 dark:bg-gray-800 dark:text-gray-400">
            Flareo can execute this change for you automatically. Choose "Execute with Flareo" to queue the action, or apply it yourself and choose "Mark as applied".
          </p>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 px-6 py-6 border-t border-stone-100 bg-stone-50 rounded-b-2xl">
          <button
            onClick={onExecute}
            disabled={isPending}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all disabled:opacity-60 shadow-lg shadow-blue-100"
          >
            {isPending ? (
              <div className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Zap className="h-4 w-4 fill-current" />
                Execute with Flareo
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
          
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-stone-200 rounded-xl text-sm font-semibold text-stone-700 hover:bg-white transition-all"
            >
              Cancel
            </button>
            <button
              onClick={onMarkApplied}
              disabled={isPending}
              className="flex-1 px-4 py-2.5 border border-green-200 bg-green-50 text-green-700 rounded-xl text-sm font-semibold hover:bg-green-100 transition-all disabled:opacity-60"
            >
              Mark as applied manually
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RecommendationsPage() {
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';
  const tier = (organization?.subscription?.tier as PlanTier | undefined) ?? PlanTier.STARTER;
  const canUseRecommendations =
    tier === PlanTier.PROFESSIONAL || tier === PlanTier.ENTERPRISE;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [applyingRec, setApplyingRec] = useState<Recommendation | null>(null);
  const [effortFilter, setEffortFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'savings' | 'priority'>('priority');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['recommendations'],
    queryFn: async () => {
      const [recs, savings] = await Promise.all([
        api.get<{ data: Recommendation[] }>('/recommendations'),
        api.get<{ data: { totalMonthlySavingsOpportunity: number } }>('/recommendations/savings-opportunity'),
      ]);
      return { recommendations: recs.data.data, savingsTotal: savings.data.data.totalMonthlySavingsOpportunity };
    },
    enabled: canUseRecommendations,
    staleTime: 5 * 60_000,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/recommendations/${id}/status`, { status }),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      if (variables.status === 'DISMISSED') {
        toast.success('Recommendation dismissed');
      } else if (variables.status === 'APPLIED') {
        toast.success('Resource marked as optimized');
      }
      setApplyingRec(null);
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message ?? 'Operation failed';
      toast.error(msg);
      setApplyingRec(null);
    },
  });

  const executeMutation = useMutation({
    mutationFn: (id: string) => api.post(`/cloud-actions/execute-recommendation/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      void queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
      toast.success('Action queued successfully');
      setApplyingRec(null);
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message ?? 'Failed to queue action';
      toast.error(msg);
      setApplyingRec(null);
    },
  });

  const filteredRecs = useMemo(() => {
    if (!data?.recommendations) return [];
    return [...data.recommendations]
      .filter((r) => effortFilter === null || r.effort === effortFilter)
      .sort((a, b) =>
        sortBy === 'savings'
          ? b.estimatedMonthlySavings - a.estimatedMonthlySavings
          : b.priority - a.priority,
      );
  }, [data?.recommendations, effortFilter, sortBy]);

  if (!canUseRecommendations) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Recommendations</h1>
          <p className="text-gray-500 mt-1">AI-powered cost optimization suggestions</p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 text-center">
          <AlertTriangle className="h-10 w-10 text-blue-500 mx-auto mb-3" />
          <p className="font-semibold text-blue-900">Professional Plan Required</p>
          <p className="text-sm text-blue-700 mt-1">
            Recommendations are available on Professional and Enterprise plans.
          </p>
          <Link
            href="/settings/billing"
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            Upgrade Plan
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) return <TableSkeleton rows={5} />;
  if (isError) return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <AlertTriangle className="h-10 w-10 text-red-400 mb-3" />
      <p className="font-semibold text-gray-900">Failed to load recommendations</p>
      <p className="text-sm text-gray-500 mt-1">Please refresh the page to try again.</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Recommendations</h1>
        <p className="text-gray-500 mt-1">AI-powered cost optimization suggestions</p>
      </div>

      {/* Savings summary */}
      {(data?.savingsTotal ?? 0) > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
          <TrendingDown className="h-6 w-6 text-green-600 flex-shrink-0" />
          <div>
            <p className="font-semibold text-green-900">
              {formatCurrency(data?.savingsTotal ?? 0, currency)}/month savings opportunity
            </p>
            <p className="text-sm text-green-700 mt-0.5">Apply these recommendations to reduce your cloud bill</p>
          </div>
        </div>
      )}

      {/* Filters */}
      {(data?.recommendations?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-gray-500">Effort:</span>
            {[null, 'LOW', 'MEDIUM', 'HIGH'].map((e) => (
              <button
                key={e ?? 'all'}
                onClick={() => setEffortFilter(e)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${effortFilter === e
                  ? 'bg-stone-900 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'
                  }`}
              >
                {e === null ? 'All' : e.charAt(0) + e.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-xs font-medium text-gray-500">Sort:</span>
            {(['priority', 'savings'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors capitalize ${sortBy === s
                  ? 'bg-stone-900 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'
                  }`}
              >
                {s === 'savings' ? 'Highest savings' : 'Priority'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations list */}
      {filteredRecs.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-lg p-12 text-center">
          <Lightbulb className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No recommendations yet</h3>
          <p className="text-gray-500 text-sm mt-2">Sync your cloud accounts to generate optimization recommendations.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecs.map((rec) => (
            <div key={rec.id} className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                      {typeLabel[rec.type] ?? rec.type}
                    </span>
                    {rec.effort && (
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${effortColor[rec.effort] ?? 'bg-gray-100 text-gray-700'}`}>
                        {rec.effort.charAt(0) + rec.effort.slice(1).toLowerCase()} effort
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-gray-900">{rec.title}</h3>
                  <p className="text-sm text-gray-600 mt-1">{rec.description}</p>
                  <p className="text-xs text-gray-400 mt-2">{rec.cloudAccount.provider} · {rec.cloudAccount.name}</p>
                </div>

                <div className="text-right flex-shrink-0">
                  <p className="text-lg font-bold text-green-600">
                    {formatCurrency(rec.estimatedMonthlySavings, currency)}
                  </p>
                  <p className="text-xs text-gray-400">per month</p>

                  <div className="flex gap-2 mt-3 justify-end">
                    <button
                      onClick={() => setApplyingRec(rec)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 transition-colors"
                    >
                      <CheckCircle className="h-3.5 w-3.5" />
                      Apply
                    </button>
                    <button
                      onClick={() => updateMutation.mutate({ id: rec.id, status: 'DISMISSED' })}
                      disabled={updateMutation.isPending}
                      className="flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 text-gray-600 rounded text-xs font-medium hover:bg-gray-50 transition-colors"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Apply confirmation modal */}

      {applyingRec && (
        <ApplyModal
          rec={applyingRec}
          onExecute={() => executeMutation.mutate(applyingRec.id)}
          onMarkApplied={() => updateMutation.mutate({ id: applyingRec.id, status: 'APPLIED' })}
          onClose={() => setApplyingRec(null)}
          isPending={executeMutation.isPending || updateMutation.isPending}
        />
      )}
    </div>
  );
}
