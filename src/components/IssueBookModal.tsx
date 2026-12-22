import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import type { Book, Member } from '../types';
import { Modal } from './Modal';

interface IssueBookModalProps {
  open: boolean;
  onClose: () => void;
  defaultBookId?: number | null;
  defaultMemberId?: number | null;
  onIssued: (summary: string) => void;
  onError: (msg: string) => void;
}

const LOAN_PERIODS = [7, 14, 21, 30];

export function IssueBookModal({
  open,
  onClose,
  defaultBookId,
  defaultMemberId,
  onIssued,
  onError,
}: IssueBookModalProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [bookId, setBookId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [loanDays, setLoanDays] = useState(14);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    Promise.all([api.listBooks({ availability: 'all', sort: 'title' }), api.listMembers({})])
      .then(([booksRes, membersRes]) => {
        setBooks(booksRes.books);
        setMembers(membersRes.members);
        if (defaultBookId) {
          setBookId(String(defaultBookId));
        } else {
          const firstAvail = booksRes.books.find((b) => b.available_copies > 0);
          setBookId(firstAvail ? String(firstAvail.id) : '');
        }
        if (defaultMemberId) {
          setMemberId(String(defaultMemberId));
        } else {
          const firstActive = membersRes.members.find((m) => m.status === 'Active');
          setMemberId(firstActive ? String(firstActive.id) : '');
        }
        setLoanDays(14);
        setNotes('');
      })
      .catch((err: Error) => onError(err.message))
      .finally(() => setLoading(false));
  }, [open, defaultBookId, defaultMemberId, onError]);

  const selectedBook = books.find((b) => String(b.id) === bookId);
  const selectedMember = members.find((m) => String(m.id) === memberId);

  const dueDatePreview = (() => {
    const d = new Date();
    d.setDate(d.getDate() + loanDays);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  })();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookId || !memberId) {
      onError('Select both a book and a member before issuing.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.issueLoan({
        book_id: Number(bookId),
        member_id: Number(memberId),
        loan_days: loanDays,
        notes: notes.trim(),
      });
      onIssued(`Issued "${res.loan.book_title}" to ${res.loan.member_name}`);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to issue book.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue book"
      subtitle="Check out an available copy to an active library member."
    >
      {loading ? (
        <div className="space-y-4 py-4">
          <div className="h-10 rounded-lg bg-[#EEF1F5] animate-pulse" />
          <div className="h-10 rounded-lg bg-[#EEF1F5] animate-pulse" />
          <div className="h-10 rounded-lg bg-[#EEF1F5] animate-pulse" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="issue-book" className="block text-sm font-medium text-[#141A23] mb-1.5">
              Book title
            </label>
            <select
              id="issue-book"
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] focus:border-[#1B5E4B] focus:outline-none"
            >
              <option value="" disabled>
                Choose a book…
              </option>
              {books.map((b) => (
                <option key={b.id} value={b.id} disabled={b.available_copies <= 0}>
                  {b.title} — {b.author} ({b.available_copies}/{b.total_copies} available)
                </option>
              ))}
            </select>
            {selectedBook && (
              <p className="mt-1.5 text-xs text-[#6B7280] font-mono tabular-nums">
                {selectedBook.call_number} · {selectedBook.shelf_location || 'Main Stacks'} · {selectedBook.available_copies} of {selectedBook.total_copies} on shelf
              </p>
            )}
          </div>

          <div>
            <label htmlFor="issue-member" className="block text-sm font-medium text-[#141A23] mb-1.5">
              Member
            </label>
            <select
              id="issue-member"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] focus:border-[#1B5E4B] focus:outline-none"
            >
              <option value="" disabled>
                Choose a member…
              </option>
              {members.map((m) => (
                <option key={m.id} value={m.id} disabled={m.status !== 'Active'}>
                  {m.full_name} ({m.member_code}) · {m.membership_tier}
                  {m.status !== 'Active' ? ' — Suspended' : ` · ${m.active_loans_count ?? 0}/${m.max_loans} loans`}
                </option>
              ))}
            </select>
            {selectedMember && (
              <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">
                Active loans: {selectedMember.active_loans_count ?? 0} of {selectedMember.max_loans} allowed
                {selectedMember.outstanding_fine > 0 && (
                  <span className="text-[#B91C1C]"> · Unpaid fine: ${selectedMember.outstanding_fine.toFixed(2)}</span>
                )}
              </p>
            )}
          </div>

          <div>
            <span className="block text-sm font-medium text-[#141A23] mb-1.5">Loan duration</span>
            <div className="grid grid-cols-4 gap-2 p-1 rounded-lg bg-[#EEF1F5]">
              {LOAN_PERIODS.map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setLoanDays(days)}
                  className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    loanDays === days
                      ? 'bg-white text-[#141A23] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#141A23]'
                  }`}
                >
                  {days} days
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[#6B7280] font-mono tabular-nums">
              Due back {dueDatePreview} · Overdue fee $0.50/day
            </p>
          </div>

          <div>
            <label htmlFor="issue-notes" className="block text-sm font-medium text-[#141A23] mb-1.5">
              Desk note <span className="font-normal text-[#6B7280]">(optional)</span>
            </label>
            <input
              id="issue-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Course reserve, condition note, or reading request"
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] placeholder:text-[#9CA3AF] focus:border-[#1B5E4B] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#4B5563] hover:text-[#141A23] rounded-lg hover:bg-[#EEF1F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !bookId || !memberId}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Issuing…' : 'Confirm issue'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
