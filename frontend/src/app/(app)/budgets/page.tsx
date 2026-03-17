'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import { Plus, Target, Trash2 } from 'lucide-react';
import { BudgetPeriod } from '@flareo/shared';

interface Budget {
  id: string;
  name: string;
  amount: number;
  currency: string;
  period: string;
  currentSpend: number;
  percentUsed: number;
  isActive: boolean;
}

export default function BudgetsPage() {
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const { data } = useQuery({
    queryKey: ['budgets'],
    queryFn: async () => {
      const res = await api.get<{ data: Budget[] }>('/budgets');
      return res.data.data;
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<{
    name: string;
    amount: string;
    period: BudgetPeriod;
    startDate: string;
    notifyEmail: string;
  }>();

  const createMutation = useMutation({
    mutationFn: (data: { name: string; amount: string; period: BudgetPeriod; startDate: string; notifyEmail: string }) =>
      api.post('/budgets', {
        name: data.name,
        amount: parseFloat(data.amount),
        period: data.period,
        startDate: data.startDate,
        alertRules: data.notifyEmail ? [{
          thresholdType: 'PERCENTAGE',
          thresholdValue: 80,
          notifyEmails: [data.notifyEmail],
        }] : [],
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setShowForm(false);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/budgets/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['budgets'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Budgets</h1>
          <p className="text-gray-500 mt-1">Set spending limits and get alerted when exceeded</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Budget
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-semibold text-gray-900 mb-4">Create Budget</h3>
          <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input {...register('name', { required: true })} className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="Q4 AWS Budget" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount ({currency})</label>
              <input {...register('amount', { required: true })} type="number" className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="50000" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Period</label>
              <select {...register('period')} className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm">
                {Object.values(BudgetPeriod).map((p) => (
                  <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input {...register('startDate', { required: true })} type="date" className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Alert Email (at 80% threshold)</label>
              <input {...register('notifyEmail')} type="email" className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="alerts@company.com" />
            </div>
            <div className="col-span-2 flex gap-3">
              <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                {isSubmitting ? 'Creating...' : 'Create Budget'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Budget list */}
      {!data || data.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-lg p-12 text-center">
          <Target className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No budgets yet</h3>
          <p className="text-gray-500 text-sm mt-2">Create a budget to start monitoring your cloud spending.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.map((budget) => (
            <div key={budget.id} className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{budget.name}</h3>
                  <p className="text-sm text-gray-500 capitalize">{budget.period.toLowerCase()} budget</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(budget.currentSpend, budget.currency)}</p>
                    <p className="text-sm text-gray-400">of {formatCurrency(budget.amount, budget.currency)}</p>
                  </div>
                  <button onClick={() => deleteMutation.mutate(budget.id)} className="text-gray-400 hover:text-red-500 p-1">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-2">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{budget.percentUsed.toFixed(1)}% used</span>
                  <span>{(100 - budget.percentUsed).toFixed(1)}% remaining</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      budget.percentUsed >= 100 ? 'bg-red-500' :
                      budget.percentUsed >= 80 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(budget.percentUsed, 100)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
