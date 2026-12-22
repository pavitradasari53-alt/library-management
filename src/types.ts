export type MembershipTier = 'Student' | 'Faculty' | 'Community' | 'Research';
export type MemberStatus = 'Active' | 'Suspended';
export type LoanStatus = 'Active' | 'Due Soon' | 'Overdue' | 'Returned';

export interface Book {
  id: number;
  title: string;
  author: string;
  isbn: string;
  call_number: string;
  genre: string;
  publisher: string;
  published_year: number;
  shelf_location: string;
  total_copies: number;
  available_copies: number;
  cover_image: string;
  description: string;
  created_at: string;
  active_loans_count?: number;
  total_borrows_count?: number;
  loans?: Loan[];
}

export interface Member {
  id: number;
  member_code: string;
  full_name: string;
  email: string;
  phone: string;
  membership_tier: MembershipTier;
  status: MemberStatus;
  max_loans: number;
  outstanding_fine: number;
  joined_date: string;
  active_loans_count?: number;
  total_loans_count?: number;
  loans?: Loan[];
}

export interface Loan {
  id: number;
  book_id: number;
  member_id: number;
  issued_date: string;
  due_date: string;
  returned_date: string | null;
  renewals_count: number;
  fine_amount: number;
  fine_paid: number;
  notes: string;
  book_title: string;
  book_author: string;
  isbn?: string;
  call_number: string;
  genre?: string;
  member_name: string;
  member_code: string;
  member_email?: string;
  membership_tier?: MembershipTier;
  status: LoanStatus;
  days_overdue: number;
  effective_fine: number;
  days_until_due: number;
}

export interface ActivityItem {
  id: number;
  event_type: 'issue' | 'return' | 'renew' | 'fine_paid' | 'book_added' | 'member_added';
  summary: string;
  created_at: string;
}

export interface DashboardData {
  kpis: {
    total_titles: number;
    total_copies: number;
    available_copies: number;
    checked_out_copies: number;
    total_members: number;
    active_members: number;
    active_loans: number;
    overdue_count: number;
    due_soon_count: number;
    outstanding_fines: number;
    accrued_overdue_fines: number;
  };
  overdue_loans: Loan[];
  due_soon_loans: Loan[];
  genre_breakdown: {
    genre: string;
    titles: number;
    copies: number;
    total_borrows: number;
  }[];
  monthly_trend: {
    month: string;
    issued: number;
    returned: number;
  }[];
  recent_activity: ActivityItem[];
  daily_fine_rate: number;
}

export interface ReportsData {
  summary: {
    total_loans: number;
    returned_loans: number;
    collected_fines: number;
    pending_fines: number;
    overdue_count: number;
    daily_fine_rate: number;
  };
  genre_stats: {
    genre: string;
    titles: number;
    total_copies: number;
    available_copies: number;
    loan_count: number;
  }[];
  top_books: {
    id: number;
    title: string;
    author: string;
    genre: string;
    call_number: string;
    available_copies: number;
    total_copies: number;
    borrow_count: number;
  }[];
  top_members: {
    id: number;
    member_code: string;
    full_name: string;
    membership_tier: MembershipTier;
    outstanding_fine: number;
    total_borrows: number;
    active_loans: number;
  }[];
  overdue_aging: {
    '1_to_7_days': number;
    '8_to_14_days': number;
    '15_plus_days': number;
  };
}

export type AppView = 'overview' | 'catalog' | 'circulation' | 'members' | 'reports';

export const BOOK_GENRES = [
  'Architecture',
  'Literature',
  'Science',
  'History',
  'Design',
  'Computer Science',
  'Philosophy',
  'Economics',
] as const;

export const MEMBERSHIP_TIERS: MembershipTier[] = ['Student', 'Faculty', 'Research', 'Community'];
