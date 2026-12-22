import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LayoutGrid, List, Search, Plus, Edit3, Trash2 } from 'lucide-react';
import { api, formatShortDate } from '../api';
import { BOOK_GENRES, type Book } from '../types';
import { BookCover } from './BookCover';
import { Modal } from './Modal';

interface CatalogViewProps {
  onOpenIssueForBook: (bookId: number) => void;
  onNotify: (tone: 'success' | 'error', text: string) => void;
  refreshSignal: number;
  addBookSignal: number;
}

const EMPTY_FORM = {
  title: '',
  author: '',
  isbn: '',
  call_number: '',
  genre: 'Literature',
  publisher: '',
  published_year: String(new Date().getFullYear()),
  shelf_location: '',
  total_copies: '1',
  description: '',
};

export function CatalogView({
  onOpenIssueForBook,
  onNotify,
  refreshSignal,
  addBookSignal,
}: CatalogViewProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [sort, setSort] = useState('title');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listBooks({ q: query, genre, availability, sort });
      setBooks(res.books);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load catalog.');
    } finally {
      setLoading(false);
    }
  }, [query, genre, availability, sort, onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBooks();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadBooks, refreshSignal]);

  const openAddModal = useCallback(() => {
    setEditingBook(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (addBookSignal > 0) {
      openAddModal();
    }
  }, [addBookSignal, openAddModal]);

  const openEditModal = (book: Book) => {
    setEditingBook(book);
    setForm({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      call_number: book.call_number,
      genre: book.genre,
      publisher: book.publisher,
      published_year: String(book.published_year),
      shelf_location: book.shelf_location,
      total_copies: String(book.total_copies),
      description: book.description,
    });
    setDetailBook(null);
    setFormOpen(true);
  };

  const openDetailModal = async (bookId: number) => {
    setDetailLoading(true);
    try {
      const res = await api.getBook(bookId);
      setDetailBook(res.book);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load book details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveBook = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      isbn: form.isbn.trim(),
      call_number: form.call_number.trim(),
      genre: form.genre,
      publisher: form.publisher.trim(),
      published_year: Number(form.published_year),
      shelf_location: form.shelf_location.trim(),
      total_copies: Number(form.total_copies),
      description: form.description.trim(),
    };
    try {
      if (editingBook) {
        await api.updateBook(editingBook.id, payload);
        onNotify('success', `Updated "${payload.title}".`);
      } else {
        await api.createBook(payload);
        onNotify('success', `Added "${payload.title}" to the catalog.`);
      }
      setFormOpen(false);
      await loadBooks();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save book.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async (book: Book) => {
    try {
      await api.deleteBook(book.id);
      onNotify('success', `Removed "${book.title}" from the catalog.`);
      setDetailBook(null);
      await loadBooks();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not delete book.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, author, ISBN, or call number…"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] placeholder:text-[#9CA3AF] focus:border-[#1B5E4B] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by genre"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] focus:border-[#1B5E4B] focus:outline-none"
          >
            <option value="all">All subjects</option>
            {BOOK_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <div className="flex items-center p-1 rounded-lg bg-[#EEF1F5]">
            {[
              { id: 'all', label: 'All' },
              { id: 'available', label: 'On shelf' },
              { id: 'checked_out', label: 'All out' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAvailability(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  availability === opt.id
                    ? 'bg-white text-[#141A23] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#141A23]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort catalog"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] focus:border-[#1B5E4B] focus:outline-none"
          >
            <option value="title">Title A–Z</option>
            <option value="author">Author A–Z</option>
            <option value="year_desc">Newest first</option>
            <option value="available">Most available</option>
          </select>

          <div className="flex items-center p-1 rounded-lg bg-[#EEF1F5]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-[#141A23] shadow-sm' : 'text-[#6B7280] hover:text-[#141A23]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-[#141A23] shadow-sm' : 'text-[#6B7280] hover:text-[#141A23]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-[#6B7280]">
        <span className="tabular-nums">
          {loading ? 'Loading catalog…' : `${books.length} title${books.length === 1 ? '' : 's'} shown`}
        </span>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E4B] hover:underline whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add catalog record
        </button>
      </div>

      {/* Catalog Content */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-80 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-xl px-6 py-16 text-center">
          <h3 className="font-display text-lg font-semibold text-[#141A23]">No matching titles</h3>
          <p className="mt-1.5 text-sm text-[#6B7280]">
            Adjust your search or filters, or add a new record to the library catalog.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors cursor-pointer"
          >
            Add first book
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {books.map((book) => {
            const onShelf = book.available_copies > 0;
            return (
              <article
                key={book.id}
                className="group bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-col hover:border-[#CBD5E1] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => void openDetailModal(book.id)}
                  className="text-left w-full cursor-pointer focus:outline-none"
                >
                  <BookCover
                    title={book.title}
                    author={book.author}
                    genre={book.genre}
                    callNumber={book.call_number}
                    coverImage={book.cover_image}
                  />
                  <div className="mt-3.5 text-xs text-[#6B7280] flex items-center gap-1.5 truncate">
                    <span>{book.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{book.published_year}</span>
                  </div>
                  <h3 className="mt-1 font-display text-[17px] leading-snug font-semibold text-[#141A23] group-hover:text-[#1B5E4B] transition-colors line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-[#4B5563] truncate">{book.author}</p>
                </button>

                <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#E5E7EB] mt-4">
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      onShelf ? 'text-[#166534]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {onShelf ? `${book.available_copies}/${book.total_copies} available` : 'All copies out'}
                  </span>
                  <button
                    type="button"
                    disabled={!onShelf}
                    onClick={() => onOpenIssueForBook(book.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md text-[#1B5E4B] hover:bg-[#ECF4F1] disabled:text-[#9CA3AF] disabled:hover:bg-transparent transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                  >
                    Issue
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                  <th className="py-3 px-5">Title & Author</th>
                  <th className="py-3 px-4">Call no. / ISBN</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4 text-right">Copies</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {books.map((book) => {
                  const onShelf = book.available_copies > 0;
                  return (
                    <tr key={book.id} className="hover:bg-[#F7F8FA] transition-colors">
                      <td className="py-3 px-5">
                        <button
                          type="button"
                          onClick={() => void openDetailModal(book.id)}
                          className="flex items-center gap-3 text-left cursor-pointer group"
                        >
                          <BookCover
                            title={book.title}
                            author={book.author}
                            genre={book.genre}
                            callNumber={book.call_number}
                            coverImage={book.cover_image}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-[#141A23] group-hover:text-[#1B5E4B] truncate">
                              {book.title}
                            </div>
                            <div className="text-xs text-[#6B7280] truncate">{book.author}</div>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="text-[#141A23]">{book.call_number}</div>
                        <div className="text-[#6B7280]">{book.isbn}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4B5563] whitespace-nowrap">
                        {book.genre} · {book.published_year}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6B7280] whitespace-nowrap">
                        {book.shelf_location || '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap font-mono text-xs tabular-nums">
                        <span className={onShelf ? 'text-[#166534] font-medium' : 'text-[#B91C1C] font-medium'}>
                          {book.available_copies} / {book.total_copies}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!onShelf}
                            onClick={() => onOpenIssueForBook(book.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#1B5E4B] hover:bg-[#ECF4F1] disabled:text-[#9CA3AF] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            Issue
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(book)}
                            aria-label={`Edit ${book.title}`}
                            className="p-1.5 text-[#6B7280] hover:text-[#141A23] hover:bg-[#EEF1F5] rounded-md transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Book Detail Modal */}
      <Modal
        open={Boolean(detailBook) || detailLoading}
        onClose={() => setDetailBook(null)}
        title={detailBook?.title || 'Loading…'}
        subtitle={detailBook ? `${detailBook.author} · ${detailBook.published_year}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {detailLoading || !detailBook ? (
          <div className="h-44 rounded-lg bg-[#EEF1F5] animate-pulse" />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-5">
              <BookCover
                title={detailBook.title}
                author={detailBook.author}
                genre={detailBook.genre}
                callNumber={detailBook.call_number}
                coverImage={detailBook.cover_image}
                size="lg"
              />
              <div className="flex-1 space-y-3 min-w-0">
                <p className="text-sm text-[#4B5563] leading-relaxed">
                  {detailBook.description || 'No synopsis recorded for this catalog entry.'}
                </p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2 border-t border-[#E5E7EB] text-xs">
                  <div>
                    <dt className="text-[#6B7280]">Call number</dt>
                    <dd className="font-mono text-[#141A23] mt-0.5">{detailBook.call_number}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7280]">ISBN</dt>
                    <dd className="font-mono text-[#141A23] mt-0.5">{detailBook.isbn}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7280]">Subject / Publisher</dt>
                    <dd className="text-[#141A23] mt-0.5">
                      {detailBook.genre}
                      {detailBook.publisher ? ` · ${detailBook.publisher}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7280]">Location</dt>
                    <dd className="text-[#141A23] mt-0.5">{detailBook.shelf_location || 'Main Stacks'}</dd>
                  </div>
                </dl>
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={detailBook.available_copies <= 0}
                    onClick={() => {
                      const id = detailBook.id;
                      setDetailBook(null);
                      onOpenIssueForBook(id);
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
                  >
                    Issue copy ({detailBook.available_copies}/{detailBook.total_copies})
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(detailBook)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#141A23] border border-[#D1D5DB] hover:bg-[#F7F8FA] rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteBook(detailBook)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            </div>

            {detailBook.loans && detailBook.loans.length > 0 && (
              <div className="pt-4 border-t border-[#E5E7EB]">
                <h3 className="text-sm font-semibold text-[#141A23] mb-3">Borrowing history</h3>
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
                  {detailBook.loans.map((loan) => (
                    <div key={loan.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-[#141A23]">{loan.member_name}</span>
                        <span className="text-[#6B7280] font-mono"> · {loan.member_code}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="text-[#6B7280]">Due {formatShortDate(loan.due_date)}</span>
                        <span
                          className={`font-medium ${
                            loan.status === 'Overdue'
                              ? 'text-[#B91C1C]'
                              : loan.status === 'Returned'
                                ? 'text-[#6B7280]'
                                : 'text-[#166534]'
                          }`}
                        >
                          {loan.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add / Edit Book Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingBook ? 'Edit catalog record' : 'Add catalog record'}
        subtitle="Maintain accurate bibliographic and shelf copy counts."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveBook} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="book-title" className="block text-xs font-medium text-[#141A23] mb-1">
                Title *
              </label>
              <input
                id="book-title"
                required
                maxLength={160}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="book-author" className="block text-xs font-medium text-[#141A23] mb-1">
                Author *
              </label>
              <input
                id="book-author"
                required
                maxLength={120}
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="book-isbn" className="block text-xs font-medium text-[#141A23] mb-1">
                ISBN *
              </label>
              <input
                id="book-isbn"
                required
                maxLength={20}
                placeholder="978-0-000-00000-0"
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="book-call" className="block text-xs font-medium text-[#141A23] mb-1">
                Call number *
              </label>
              <input
                id="book-call"
                required
                maxLength={40}
                placeholder="QA 76.9 .A34"
                value={form.call_number}
                onChange={(e) => setForm({ ...form, call_number: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="book-genre" className="block text-xs font-medium text-[#141A23] mb-1">
                Subject *
              </label>
              <select
                id="book-genre"
                value={form.genre}
                onChange={(e) => setForm({ ...form, genre: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm focus:border-[#1B5E4B] focus:outline-none"
              >
                {BOOK_GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="book-publisher" className="block text-xs font-medium text-[#141A23] mb-1">
                Publisher
              </label>
              <input
                id="book-publisher"
                maxLength={120}
                value={form.publisher}
                onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-year" className="block text-xs font-medium text-[#141A23] mb-1">
                  Year *
                </label>
                <input
                  id="book-year"
                  type="number"
                  required
                  min={1450}
                  max={new Date().getFullYear() + 1}
                  value={form.published_year}
                  onChange={(e) => setForm({ ...form, published_year: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono tabular-nums focus:border-[#1B5E4B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="book-copies" className="block text-xs font-medium text-[#141A23] mb-1">
                  Copies *
                </label>
                <input
                  id="book-copies"
                  type="number"
                  required
                  min={1}
                  max={500}
                  value={form.total_copies}
                  onChange={(e) => setForm({ ...form, total_copies: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm font-mono tabular-nums focus:border-[#1B5E4B] focus:outline-none"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="book-shelf" className="block text-xs font-medium text-[#141A23] mb-1">
                Shelf location
              </label>
              <input
                id="book-shelf"
                maxLength={80}
                placeholder="Main Hall · Stack B2"
                value={form.shelf_location}
                onChange={(e) => setForm({ ...form, shelf_location: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="book-desc" className="block text-xs font-medium text-[#141A23] mb-1">
                Description
              </label>
              <textarea
                id="book-desc"
                rows={3}
                maxLength={800}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1B5E4B] focus:outline-none resize-none"
              />
            </div>
          </div>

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
              {saving ? 'Saving…' : editingBook ? 'Save changes' : 'Add to catalog'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
