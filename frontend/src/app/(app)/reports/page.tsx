'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ExportFormat } from '@flareo/shared';
import { FileText, Download, Plus, Loader2, CheckCircle, XCircle, Clock } from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';

interface Report {
  id: string;
  name: string;
  format: string;
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED';
  fileUrl: string | null;
  fileSize: number | null;
  generatedAt: string | null;
  createdAt: string;
  parameters: {
    startDate?: string;
    endDate?: string;
    cloudAccountIds?: string[];
  };
}

interface ReportsResponse {
  data: Report[];
}

interface CloudAccount {
  id: string;
  name: string;
  provider: string;
}

export default function ReportsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    format: ExportFormat.CSV,
    startDate: '',
    endDate: '',
    cloudAccountIds: [] as string[],
  });

  const { data: reports, isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const res = await api.get<ReportsResponse>('/reports');
      return res.data.data;
    },
    refetchInterval: 30_000, // poll every 30s while reports may be processing
  });

  const { data: cloudAccounts } = useQuery({
    queryKey: ['cloud-accounts'],
    queryFn: async () => {
      const res = await api.get<{ data: CloudAccount[] }>('/cloud-accounts');
      return res.data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/reports', {
        name: form.name || `Report ${new Date().toLocaleDateString()}`,
        format: form.format,
        parameters: {
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
          cloudAccountIds: form.cloudAccountIds.length > 0 ? form.cloudAccountIds : undefined,
        },
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setShowForm(false);
      setForm({ name: '', format: ExportFormat.CSV, startDate: '', endDate: '', cloudAccountIds: [] });
    },
  });

  const statusIcon = (status: Report['status']) => {
    switch (status) {
      case 'SUCCESS':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'FAILED':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'RUNNING':
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const statusLabel = (status: Report['status']) => {
    if (status === 'SUCCESS') return 'Ready';
    if (status === 'RUNNING') return 'Generating…';
    return status.charAt(0) + status.slice(1).toLowerCase();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-gray-500 mt-1">Generate and download cost reports</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Report
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">Generate Report</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Report Name</label>
              <input
                type="text"
                placeholder="e.g. Q1 2025 Cost Report"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Format</label>
              <select
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value as ExportFormat })}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value={ExportFormat.CSV}>CSV</option>
                <option value={ExportFormat.XLSX}>XLSX</option>
                <option value={ExportFormat.PDF}>PDF</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {cloudAccounts && cloudAccounts.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Cloud Accounts <span className="text-gray-400 font-normal">(leave blank for all)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {cloudAccounts.map((acc) => {
                  const selected = form.cloudAccountIds.includes(acc.id);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          cloudAccountIds: selected
                            ? form.cloudAccountIds.filter((id) => id !== acc.id)
                            : [...form.cloudAccountIds, acc.id],
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                      }`}
                    >
                      {acc.provider} · {acc.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="bg-gray-100 text-gray-700 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Reports list */}
      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : reports && reports.length > 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
          {reports.map((report) => (
            <div key={report.id} className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-gray-400" />
                <div>
                  <p className="font-medium text-gray-900 text-sm">{report.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {report.format} ·{' '}
                    {report.parameters.startDate && report.parameters.endDate
                      ? `${new Date(report.parameters.startDate).toLocaleDateString()} – ${new Date(report.parameters.endDate).toLocaleDateString()}`
                      : 'All dates'}{' '}
                    · {new Date(report.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-gray-600">
                  {statusIcon(report.status)}
                  {statusLabel(report.status)}
                </div>

                {report.status === 'SUCCESS' && (
                  <button
                    onClick={async () => {
                      const res = await api.get(`/reports/${report.id}/download`, { responseType: 'blob' });
                      const ext = report.format === 'PDF' ? 'pdf' : 'csv';
                      const url = URL.createObjectURL(new Blob([res.data]));
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${report.name}.${ext}`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="flex items-center gap-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-1.5 rounded-md text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download {report.format}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-lg">
          <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No reports yet</p>
          <p className="text-gray-400 text-sm mt-1">Generate your first report to download cost data</p>
        </div>
      )}
    </div>
  );
}
