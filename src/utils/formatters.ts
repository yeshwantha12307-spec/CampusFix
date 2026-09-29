import { Priority, Status, Category } from '../types';

export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hour12: true,
    }).format(date);
  } catch {
    return dateString;
  }
}

export function timeAgo(dateString: string): string {
  try {
    const now = new Date();
    const past = new Date(dateString);
    const diffMs = now.getTime() - past.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay === 1) return 'Yesterday';
    if (diffDay < 7) return `${diffDay}d ago`;
    return formatDate(dateString);
  } catch {
    return 'Recently';
  }
}

export function getPriorityColor(priority: Priority): {
  bg: string;
  text: string;
  border: string;
  dot: string;
  badge: string;
} {
  switch (priority) {
    case 'Critical':
      return {
        bg: 'bg-red-50',
        text: 'text-red-700',
        border: 'border-red-200',
        dot: 'bg-red-500',
        badge: 'bg-red-100 text-red-800 border-red-200',
      };
    case 'High':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        dot: 'bg-amber-500',
        badge: 'bg-amber-100 text-amber-800 border-amber-200',
      };
    case 'Medium':
      return {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        dot: 'bg-blue-500',
        badge: 'bg-blue-100 text-blue-800 border-blue-200',
      };
    case 'Low':
    default:
      return {
        bg: 'bg-slate-50',
        text: 'text-slate-600',
        border: 'border-slate-200',
        dot: 'bg-slate-400',
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

export function getStatusColor(status: Status): {
  bg: string;
  text: string;
  border: string;
  dot: string;
  badge: string;
} {
  switch (status) {
    case 'Submitted':
    case 'Open':
      return {
        bg: 'bg-sky-50',
        text: 'text-sky-700',
        border: 'border-sky-200',
        dot: 'bg-sky-500',
        badge: 'bg-sky-100 text-sky-800 border-sky-200',
      };
    case 'AI Analyzed':
      return {
        bg: 'bg-violet-50',
        text: 'text-violet-700',
        border: 'border-violet-200',
        dot: 'bg-violet-500',
        badge: 'bg-violet-100 text-violet-800 border-violet-200',
      };
    case 'Assigned':
      return {
        bg: 'bg-indigo-50',
        text: 'text-indigo-700',
        border: 'border-indigo-200',
        dot: 'bg-indigo-500',
        badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      };
    case 'Accepted':
      return {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        dot: 'bg-blue-500',
        badge: 'bg-blue-100 text-blue-800 border-blue-200',
      };
    case 'In Progress':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        dot: 'bg-amber-500 animate-pulse',
        badge: 'bg-amber-100 text-amber-800 border-amber-200',
      };
    case 'Work Completed':
    case 'Student Verification':
      return {
        bg: 'bg-purple-50',
        text: 'text-purple-700',
        border: 'border-purple-200',
        dot: 'bg-purple-500 animate-bounce',
        badge: 'bg-purple-100 text-purple-800 border-purple-200',
      };
    case 'Resolved':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        dot: 'bg-emerald-500',
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    case 'Reopened':
      return {
        bg: 'bg-orange-50',
        text: 'text-orange-700',
        border: 'border-orange-200',
        dot: 'bg-orange-500',
        badge: 'bg-orange-100 text-orange-800 border-orange-200',
      };
    case 'Escalated':
      return {
        bg: 'bg-red-50',
        text: 'text-red-700',
        border: 'border-red-300',
        dot: 'bg-red-600 animate-ping',
        badge: 'bg-red-100 text-red-900 border-red-300 font-bold',
      };
    case 'Rejected':
      return {
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        dot: 'bg-rose-500',
        badge: 'bg-rose-100 text-rose-800 border-rose-200',
      };
    default:
      return {
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        border: 'border-slate-200',
        dot: 'bg-slate-400',
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

export function getCategoryBadge(category: Category): {
  badge: string;
} {
  const map: Record<Category, string> = {
    Network: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    Electrical: 'bg-amber-50 text-amber-800 border-amber-200',
    Plumbing: 'bg-blue-50 text-blue-800 border-blue-200',
    Sanitation: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Transport: 'bg-purple-50 text-purple-800 border-purple-200',
    Hostel: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Laboratory: 'bg-violet-50 text-violet-800 border-violet-200',
    Security: 'bg-rose-50 text-rose-800 border-rose-200',
    Infrastructure: 'bg-stone-50 text-stone-800 border-stone-200',
    Furniture: 'bg-orange-50 text-orange-800 border-orange-200',
    'Civil Works': 'bg-teal-50 text-teal-800 border-teal-200',
    Other: 'bg-slate-50 text-slate-800 border-slate-200',
  };
  return { badge: map[category] || 'bg-slate-50 text-slate-800 border-slate-200' };
}

export function compressImageFile(file: File, maxWidth = 1024, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(readerEvent.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
      img.src = readerEvent.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

