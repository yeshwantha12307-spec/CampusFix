import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Complaint } from '../../types';

interface ChartsProps {
  complaints: Complaint[];
}

export const CategoryBarChart: React.FC<ChartsProps> = ({ complaints }) => {
  // Aggregate count by category
  const categoryCounts: Record<string, number> = {};
  complaints.forEach((c) => {
    categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
  });

  const data = Object.keys(categoryCounts).map((cat) => ({
    category: cat,
    count: categoryCounts[cat],
  }));

  // Sort descending
  data.sort((a, b) => b.count - a.count);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Complaints by Category</h4>
          <p className="text-xs text-slate-500">Distribution across campus infrastructure domains</p>
        </div>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis
              dataKey="category"
              tick={{ fontSize: 11, fill: '#64748b' }}
              interval={0}
              angle={-25}
              textAnchor="end"
            />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e2e8f0',
                borderRadius: '0.75rem',
                fontSize: '12px',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
              }}
            />
            <Bar dataKey="count" name="Reports" fill="#3b82f6" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const StatusPieChart: React.FC<ChartsProps> = ({ complaints }) => {
  const statusCounts: Record<string, number> = {
    Open: 0,
    Assigned: 0,
    'In Progress': 0,
    Resolved: 0,
  };

  complaints.forEach((c) => {
    if (statusCounts[c.status] !== undefined) {
      statusCounts[c.status]++;
    }
  });

  const data = [
    { name: 'Open', value: statusCounts['Open'], color: '#0ea5e9' },
    { name: 'Assigned', value: statusCounts['Assigned'], color: '#6366f1' },
    { name: 'In Progress', value: statusCounts['In Progress'], color: '#f59e0b' },
    { name: 'Resolved', value: statusCounts['Resolved'], color: '#10b981' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Complaints by Status</h4>
          <p className="text-xs text-slate-500">Live operational lifecycle breakdown</p>
        </div>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={4}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e2e8f0',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
            />
            <Legend
              verticalAlign="bottom"
              height={36}
              iconType="circle"
              wrapperStyle={{ fontSize: '12px' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const WeeklyTrendChart: React.FC = () => {
  // Realistic weekly campus trend data
  const data = [
    { day: 'Mon', reported: 18, resolved: 14 },
    { day: 'Tue', reported: 24, resolved: 22 },
    { day: 'Wed', reported: 31, resolved: 28 },
    { day: 'Thu', reported: 22, resolved: 25 },
    { day: 'Fri', reported: 29, resolved: 26 },
    { day: 'Sat', reported: 12, resolved: 15 },
    { day: 'Sun', reported: 8, resolved: 10 },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Weekly Complaint Trend</h4>
          <p className="text-xs text-slate-500">Intake velocity vs resolution throughput</p>
        </div>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorReported" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e2e8f0',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
            />
            <Legend verticalAlign="top" align="right" wrapperStyle={{ fontSize: '12px', paddingBottom: '8px' }} />
            <Area
              type="monotone"
              dataKey="reported"
              name="Reported Issues"
              stroke="#2563eb"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorReported)"
            />
            <Area
              type="monotone"
              dataKey="resolved"
              name="Resolved Issues"
              stroke="#059669"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorResolved)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const ResolutionTimeChart: React.FC = () => {
  const data = [
    { department: 'IT Support', avgHours: 3.2, target: 4.0 },
    { department: 'Electrical', avgHours: 4.8, target: 6.0 },
    { department: 'Plumbing', avgHours: 5.5, target: 6.0 },
    { department: 'Housekeeping', avgHours: 2.1, target: 3.0 },
    { department: 'Civil Works', avgHours: 14.2, target: 16.0 },
    { department: 'Lab Support', avgHours: 6.0, target: 8.0 },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Average Resolution Time</h4>
          <p className="text-xs text-slate-500">Mean time to resolution (hours) vs SLA targets</p>
        </div>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis
              dataKey="department"
              tick={{ fontSize: 11, fill: '#64748b' }}
              interval={0}
              angle={-25}
              textAnchor="end"
            />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="h" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e2e8f0',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
            />
            <Legend verticalAlign="top" align="right" wrapperStyle={{ fontSize: '12px', paddingBottom: '8px' }} />
            <Bar dataKey="avgHours" name="Actual Avg (hrs)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            <Bar dataKey="target" name="Target SLA (hrs)" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
