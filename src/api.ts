import type { Book, DashboardData, Loan, Member, ReportsData } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && typeof data.error === 'string') {
        message = data.error;
      }
    } catch {
      // Ignore parse error and use generic message
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  getDashboard(): Promise<DashboardData> {
    return request<DashboardData>('/api/dashboard');
  },

  getReports(): Promise<ReportsData> {
    return request<ReportsData>('/api/reports');
  },

  // Books
  listBooks(params: { q?: string; genre?: string; availability?: string; sort?: string } = {}): Promise<{ books: Book[] }> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.genre && params.genre !== 'all') qs.set('genre', params.genre);
    if (params.availability && params.availability !== 'all') qs.set('availability', params.availability);
    if (params.sort) qs.set('sort', params.sort);
    const query = qs.toString();
    return request<{ books: Book[] }>(`/api/books${query ? `?${query}` : ''}`);
  },

  getBook(id: number): Promise<{ book: Book }> {
    return request<{ book: Book }>(`/api/books/${id}`);
  },

  createBook(payload: Partial<Book>): Promise<{ book: Book }> {
    return request<{ book: Book }>('/api/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateBook(id: number, payload: Partial<Book>): Promise<{ book: Book }> {
    return request<{ book: Book }>(`/api/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteBook(id: number): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>(`/api/books/${id}`, {
      method: 'DELETE',
    });
  },

  // Members
  listMembers(params: { q?: string; tier?: string; status?: string } = {}): Promise<{ members: Member[] }> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.tier && params.tier !== 'all') qs.set('tier', params.tier);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    const query = qs.toString();
    return request<{ members: Member[] }>(`/api/members${query ? `?${query}` : ''}`);
  },

  getMember(id: number): Promise<{ member: Member }> {
    return request<{ member: Member }>(`/api/members/${id}`);
  },

  createMember(payload: Partial<Member>): Promise<{ member: Member }> {
    return request<{ member: Member }>('/api/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMember(id: number, payload: Partial<Member>): Promise<{ member: Member }> {
    return request<{ member: Member }>(`/api/members/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteMember(id: number): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>(`/api/members/${id}`, {
      method: 'DELETE',
    });
  },

  payFine(memberId: number, amount?: number): Promise<{ member: Member }> {
    return request<{ member: Member }>(`/api/members/${memberId}/pay-fine`, {
      method: 'POST',
      body: JSON.stringify(amount !== undefined ? { amount } : {}),
    });
  },

  // Loans
  listLoans(params: { status?: string; q?: string } = {}): Promise<{ loans: Loan[]; daily_fine_rate: number }> {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.q) qs.set('q', params.q);
    const query = qs.toString();
    return request<{ loans: Loan[]; daily_fine_rate: number }>(`/api/loans${query ? `?${query}` : ''}`);
  },

  issueLoan(payload: { book_id: number; member_id: number; loan_days: number; notes?: string }): Promise<{ loan: Loan }> {
    return request<{ loan: Loan }>('/api/loans/issue', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  returnLoan(loanId: number): Promise<{ loan: Loan }> {
    return request<{ loan: Loan }>(`/api/loans/${loanId}/return`, {
      method: 'POST',
    });
  },

  renewLoan(loanId: number): Promise<{ loan: Loan }> {
    return request<{ loan: Loan }>(`/api/loans/${loanId}/renew`, {
      method: 'POST',
    });
  },
};

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const clean = isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate;
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelativeTime(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const diffHours = Math.floor(diffMs / 3_600_000);
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatShortDate(isoTimestamp);
}
