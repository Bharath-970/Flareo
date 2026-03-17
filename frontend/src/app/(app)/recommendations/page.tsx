'use client';

import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import { Lightbulb, CheckCircle, XCircle, TrendingDown } from 'lucide-react';

interface Recommendation {
  id: string;
  type: string;
  title: string;
  description: string;
  estimatedMonthlySavings: number;
  effort: string | null;
  priority: number;
  status: string;
  cloudAccount: { name: string; provider: string };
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

export default function RecommendationsPage() {
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['recommendations'],
    queryFn: async () => {
      const [recs, savings] = await Promise.all([
        api.get<{ data: Recommendation[] }>('/recommendations'),
        api.get<{ data: { totalMonthlySavingsOpportunity: number } }>('/recommendations/savings-opportunity'),
      ]);
      return { recommendations: recs.data.data, savingsTotal: savings.data.data.totalMonthlySavingsOpportunity };
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/recommendations/${id}/status`, { status }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['recommendations'] }),
  });

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  }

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

      {/* Recommendations list */}
      {!data?.recommendations || data.recommendations.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-lg p-12 text-center">
          <Lightbulb className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No recommendations yet</h3>
          <p className="text-gray-500 text-sm mt-2">Sync your cloud accounts to generate optimization recommendations.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.recommendations.map((rec) => (
            <div key={rec.id} className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                      {typeLabel[rec.type] ?? rec.type}
                    </span>
                    {rec.effort && (
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${effortColor[rec.effort] ?? 'bg-gray-100 text-gray-700'}`}>
                        {rec.effort} effort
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
                      onClick={() => updateMutation.mutate({ id: rec.id, status: 'APPLIED' })}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700"
                    >
                      <CheckCircle className="h-3.5 w-3.5" />
                      Apply
                    </button>
                    <button
                      onClick={() => updateMutation.mutate({ id: rec.id, status: 'DISMISSED' })}
                      className="flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 text-gray-600 rounded text-xs font-medium hover:bg-gray-50"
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
    </div>
  );
}
