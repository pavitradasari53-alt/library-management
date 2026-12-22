import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Search, Plus, Edit3, Trash2, DollarSign } from 'lucide-react';
import { api, formatCurrency, formatShortDate } from '../api';
import { MEMBERSHIP_TIERS, type Member, type MembershipTier } from '../types';
import { Modal } from './Modal';

interface MembersViewProps {
  onOpenIssueForMember: (memberId: number) => void;
  onNotify: (tone: 'success' | 'error', text: string) => void;
  refreshSignal: number;
  addMemberSignal: number;
}

const DEFAULT_LIMITS: Record<MembershipTier, number> = {
  Student: 5,
  Faculty: 12,
  Research: 10,
  Community: 4,
};

export function MembersView({
  onOpenIssueForMember,
  onNotify,
  refreshSignal,
  addMemberSignal,
}: MembersViewProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [memberTier, setMemberTier] = useState<MembershipTier>('Student');
  const [memberStatus, setMemberStatus] = useState<'Active' | 'Suspended'>('Active');
  const [maxLoans, setMaxLoans] = useState(5);
  const [saving, setSaving] = useState(false);

  const [detailMember, setDetailMember] = useState<Member | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [fineTarget, setFineTarget] = useState<Member | null>(null);
  const [finePayment, setFinePayment] = useState('');

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listMembers({ q: query, tier, status });
      setMembers(res.members);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load members.');
    } finally {
      setLoading(false);
    }
  }, [query, tier, status, onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMembers();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadMembers, refreshSignal]);

  const openAddModal = useCallback(() => {
    setEditingMember(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setMemberTier('Student');
    setMemberStatus('Active');
    setMaxLoans(DEFAULT_LIMITS.Student);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (addMemberSignal > 0) {
      openAddModal();
    }
  }, [addMemberSignal, openAddModal]);

  const openEditModal = (m: Member) => {
    setEditingMember(m);
    setFullName(m.full_name);
    setEmail(m.email);
    setPhone(m.phone);
    setMemberTier(m.membership_tier);
    setMemberStatus(m.status);
    setMaxLoans(m.max_loans);
    setDetailMember(null);
    setFormOpen(true);
  };

  const openDetailModal = async (memberId: number) => {
    setDetailLoading(true);
    try {
      const res = await api.getMember(memberId);
      setDetailMember(res.member);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load member account.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingMember) {
        await api.updateMember(editingMember.id, {
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          membership_tier: memberTier,
          status: memberStatus,
          max_loans: Number(maxLoans),
        });
        onNotify('success', `Updated account for ${fullName.trim()}.`);
      } else {
        await api.createMember({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          membership_tier: memberTier,
          max_loans: Number(maxLoans),
        });
        onNotify('success', `Registered ${fullName.trim()}.`);
      }
      setFormOpen(false);
      await loadMembers();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save member.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: Member) => {
    try {
      await api.deleteMember(m.id);
      onNotify('success', `Removed ${m.full_name}.`);
      setDetailMember(null);
      await loadMembers();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not remove member.');
    }
  };

  const handlePayFine = async (e: FormEvent) => {
    e.preventDefault();
    if (!fineTarget) return;
    const parsed = Number(finePayment);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onNotify('error', 'Enter a payment amount greater than zero.');
      return;
    }
    try {
      const res = await api.payFine(fineTarget.id, parsed);
      onNotify(
        'success',
        `Recorded ${formatCurrency(parsed)} payment for ${res.member.full_name}. Remaining balance ${formatCurrency(res.member.outstanding_fine)}.`,
      );
      setFineTarget(null);
      setDetailMember(null);
      await loadMembers();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to record fine payment.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, code, email, or phone…"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] placeholder:text-[#9CA3AF] focus:border-[#1B5E4B] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by tier"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] focus:border-[#1B5E4B] focus:outline-none"
          >
            <option value="all">All tiers</option>
            {MEMBERSHIP_TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <div className="flex items-center p-1 rounded-lg bg-[#EEF1F5]">
            {['all', 'Active', 'Suspended'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setStatus(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  status === opt
                    ? 'bg-white text-[#141A23] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#141A23]'
                }`}
              >
                {opt === 'all' ? 'All' : opt}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium text-[#1B5E4B] hover:bg-[#ECF4F1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Register member
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded bg-[#EEF1F5] animate-pulse" />
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h3 className="font-display text-lg font-semibold text-[#141A23]">No members found</h3>
            <p className="mt-1.5 text-sm text-[#6B7280]">
              Adjust filters or register a new library patron to begin issuing books.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors cursor-pointer"
            >
              Register member
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                  <th className="py-3 px-5">Member</th>
                  <th className="py-3 px-4">Code / Tier</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Active loans</th>
                  <th className="py-3 px-4 text-right">Fine balance</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F7F8FA] transition-colors">
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => void openDetailModal(m.id)}
                        className="text-left group cursor-pointer"
                      >
                        <div className="font-medium text-[#141A23] group-hover:text-[#1B5E4B]">
                          {m.full_name}
                        </div>
                        <div className="text-xs text-[#6B7280]">{m.email}</div>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs text-[#141A23]">{m.member_code}</div>
                      <div className="text-xs text-[#6B7280]">{m.membership_tier}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          m.status === 'Active' ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {m.active_loans_count ?? 0} / {m.max_loans}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className={m.outstanding_fine > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#6B7280]'}>
                        {formatCurrency(m.outstanding_fine)}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {m.outstanding_fine > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setFineTarget(m);
                              setFinePayment(m.outstanding_fine.toFixed(2));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            Settle
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={m.status !== 'Active'}
                          onClick={() => onOpenIssueForMember(m.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#1B5E4B] hover:bg-[#ECF4F1] disabled:text-[#9CA3AF] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          Issue
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          aria-label={`Edit ${m.full_name}`}
                          className="p-1.5 text-[#6B7280] hover:text-[#141A23] hover:bg-[#EEF1F5] rounded-md transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Member Detail Modal */}
      <Modal
        open={Boolean(detailMember) || detailLoading}
        onClose={() => setDetailMember(null)}
        title={detailMember?.full_name || 'Loading…'}
        subtitle={detailMember ? `${detailMember.member_code} · ${detailMember.membership_tier} · Joined ${formatShortDate(detailMember.joined_date)}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {detailLoading || !detailMember ? (
          <div className="h-40 rounded-lg bg-[#EEF1F5] animate-pulse" />
        ) : (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#E5E7EB] text-xs">
              <div>
                <dt className="text-[#6B7280]">Email</dt>
                <dd className="mt-0.5 text-[#141A23] truncate">{detailMember.email}</dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Phone</dt>
                <dd className="mt-0.5 text-[#141A23] font-mono">{detailMember.phone || '—'}</dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Account status</dt>
                <dd className={`mt-0.5 font-medium ${detailMember.status === 'Active' ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                  {detailMember.status}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Balance due</dt>
                <dd className={`mt-0.5 font-mono font-medium ${detailMember.outstanding_fine > 0 ? 'text-[#B91C1C]' : 'text-[#141A23]'}`}>
                  {formatCurrency(detailMember.outstanding_fine)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={detailMember.status !== 'Active'}
                onClick={() => {
                  const id = detailMember.id;
                  setDetailMember(null);
                  onOpenIssueForMember(id);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
              >
                Issue book
              </button>
              {detailMember.outstanding_fine > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFineTarget(detailMember);
                    setFinePayment(detailMember.outstanding_fine.toFixed(2));
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer"
                >
                  Settle fine ({formatCurrency(detailMember.outstanding_fine)})
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditModal(detailMember)}
                className="px-3 py-2 text-xs font-medium text-[#141A23] border border-[#D1D5DB] hover:bg-[#F7F8FA] rounded-lg transition-colors cursor-pointer"
              >
                Edit account
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(detailMember)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors ml-auto cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#141A23] mb-3">Borrowing history</h3>
              {!detailMember.loans || detailMember.loans.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No loan history recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
                  {detailMember.loans.map((loan) => (
                    <div key={loan.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-[#141A23] truncate">{loan.book_title}</div>
                        <div className="text-[#6B7280] font-mono">Due {formatShortDate(loan.due_date)}</div>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <div
                          className={`font-medium ${
                            loan.status === 'Overdue'
                              ? 'text-[#B91C1C]'
                              : loan.status === 'Returned'
                                ? 'text-[#6B7280]'
                                : 'text-[#166534]'
                          }`}
                        >
                          {loan.status}
                        </div>
                        {loan.effective_fine > 0 && (
                          <div className="text-[#B91C1C]">{formatCurrency(loan.effective_fine)}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Member Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMember ? 'Edit member account' : 'Register library member'}
        subtitle="Set borrowing privileges and contact details."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="member-name" className="block text-xs font-medium text-[#141A23] mb-1">
              Full name *
            </label>
            <input
              id="member-name"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="member-email" className="block text-xs font-medium text-[#141A23] mb-1">
                Email *
              </label>
              <input
                id="member-email"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="member-phone" className="block text-xs font-medium text-[#141A23] mb-1">
                Phone
              </label>
              <input
                id="member-phone"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="member-tier" className="block text-xs font-medium text-[#141A23] mb-1">
                Membership tier
              </label>
              <select
                id="member-tier"
                value={memberTier}
                onChange={(e) => {
                  const next = e.target.value as MembershipTier;
                  setMemberTier(next);
                  if (!editingMember) setMaxLoans(DEFAULT_LIMITS[next]);
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm focus:border-[#1B5E4B] focus:outline-none"
              >
                {MEMBERSHIP_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="member-limit" className="block text-xs font-medium text-[#141A23] mb-1">
                Loan limit
              </label>
              <input
                id="member-limit"
                type="number"
                required
                min={1}
                max={25}
                value={maxLoans}
                onChange={(e) => setMaxLoans(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono tabular-nums focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
          </div>

          {editingMember && (
            <div>
              <label htmlFor="member-status" className="block text-xs font-medium text-[#141A23] mb-1">
                Account status
              </label>
              <select
                id="member-status"
                value={memberStatus}
                onChange={(e) => setMemberStatus(e.target.value as 'Active' | 'Suspended')}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm focus:border-[#1B5E4B] focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#4B5563] hover:bg-[#EEF1F5] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Saving…' : editingMember ? 'Save changes' : 'Register member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Settle Fine Modal */}
      <Modal
        open={Boolean(fineTarget)}
        onClose={() => setFineTarget(null)}
        title="Record fine payment"
        subtitle={fineTarget ? `${fineTarget.full_name} · Current balance ${formatCurrency(fineTarget.outstanding_fine)}` : undefined}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handlePayFine} className="space-y-4">
          <div>
            <label htmlFor="fine-amount" className="block text-xs font-medium text-[#141A23] mb-1">
              Payment amount ($)
            </label>
            <input
              id="fine-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={fineTarget ? fineTarget.outstanding_fine : 1000}
              required
              value={finePayment}
              onChange={(e) => setFinePayment(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono tabular-nums focus:border-[#1B5E4B] focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-[#6B7280]">
              Paying the full balance automatically reactivates suspended accounts.
            </p>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setFineTarget(null)}
              className="px-4 py-2 text-sm font-medium text-[#4B5563] hover:bg-[#EEF1F5] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors cursor-pointer"
            >
              Record payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
