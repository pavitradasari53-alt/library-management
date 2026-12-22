"""
SQLite data layer, validation, business logic, and seed data for Alderbrook Library.
Uses only Python standard library modules for zero-dependency execution.
"""

from __future__ import annotations

import os
import re
import sqlite3
from datetime import date, datetime, timedelta
from typing import Any

DB_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("LIBRARY_DB_PATH", os.path.join(DB_DIR, "library.db"))

DAILY_FINE_RATE = 0.50
MAX_RENEWALS = 2
DEFAULT_LOAN_DAYS = 14
RENEWAL_DAYS = 7

VALID_TIERS = ("Student", "Faculty", "Community", "Research")
VALID_MEMBER_STATUSES = ("Active", "Suspended")
ISBN_PATTERN = re.compile(r"^[0-9Xx\-]{10,20}$")
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

TIER_MAX_LOANS = {
    "Student": 5,
    "Faculty": 12,
    "Research": 10,
    "Community": 4,
}


class ValidationError(ValueError):
    """Raised when client input violates domain validation rules."""


class NotFoundError(LookupError):
    """Raised when a requested entity does not exist."""


class ConflictError(RuntimeError):
    """Raised when an operation conflicts with current library state."""


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def _iso_now() -> str:
    return datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def _today() -> date:
    return date.today()


def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS books (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                author TEXT NOT NULL,
                isbn TEXT NOT NULL UNIQUE,
                call_number TEXT NOT NULL,
                genre TEXT NOT NULL,
                publisher TEXT NOT NULL DEFAULT '',
                published_year INTEGER NOT NULL,
                shelf_location TEXT NOT NULL DEFAULT '',
                total_copies INTEGER NOT NULL DEFAULT 1 CHECK (total_copies >= 1),
                available_copies INTEGER NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
                cover_image TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS members (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                member_code TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                phone TEXT NOT NULL DEFAULT '',
                membership_tier TEXT NOT NULL CHECK (membership_tier IN ('Student', 'Faculty', 'Community', 'Research')),
                status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
                max_loans INTEGER NOT NULL DEFAULT 5 CHECK (max_loans >= 1),
                outstanding_fine REAL NOT NULL DEFAULT 0.0 CHECK (outstanding_fine >= 0),
                joined_date TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS loans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                book_id INTEGER NOT NULL,
                member_id INTEGER NOT NULL,
                issued_date TEXT NOT NULL,
                due_date TEXT NOT NULL,
                returned_date TEXT,
                renewals_count INTEGER NOT NULL DEFAULT 0 CHECK (renewals_count >= 0),
                fine_amount REAL NOT NULL DEFAULT 0.0 CHECK (fine_amount >= 0),
                fine_paid INTEGER NOT NULL DEFAULT 0 CHECK (fine_paid IN (0, 1)),
                notes TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (book_id) REFERENCES books(id),
                FOREIGN KEY (member_id) REFERENCES members(id)
            );

            CREATE TABLE IF NOT EXISTS activity_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                summary TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_books_genre ON books(genre);
            CREATE INDEX IF NOT EXISTS idx_loans_book ON loans(book_id);
            CREATE INDEX IF NOT EXISTS idx_loans_member ON loans(member_id);
            CREATE INDEX IF NOT EXISTS idx_loans_returned ON loans(returned_date);
            """
        )

        book_count = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
        if book_count == 0:
            _seed_data(conn)


def _seed_data(conn: sqlite3.Connection) -> None:
    today = _today()
    now_str = _iso_now()

    seed_books = [
        (
            "Thermal Silence in Concrete",
            "Elena Lindqvist",
            "978-0-393-08412-9",
            "NA 680 .L56",
            "Architecture",
            "Nordic Architectural Press",
            2023,
            "West Wing · Stack A2",
            4,
            2,
            "/src/assets/images/cover_architecture_1797945835711.jpg",
            "A measured study of daylight, cast concrete vaults, and passive cooling in postwar civic buildings.",
        ),
        (
            "Field Notes on Quiet Flora",
            "Haruto Watanabe",
            "978-0-143-12774-1",
            "PR 6073 .A81",
            "Literature",
            "Canopy House",
            2021,
            "Main Hall · Stack B1",
            5,
            3,
            "/src/assets/images/cover_literature_1797945837236.jpg",
            "Linked essays and seasonal sketches tracing coastal woodlands, herbariums, and memory across Kyoto.",
        ),
        (
            "Celestial Mechanics & Orbits",
            "Dr. Miriam Okafor",
            "978-0-691-19402-8",
            "QB 351 .O43",
            "Science",
            "Princeton Meridian",
            2024,
            "North Wing · Stack S4",
            3,
            2,
            "/src/assets/images/cover_science_1797945837463.jpg",
            "From Keplerian ellipses to three-body resonance, a lucid companion for modern astrophysics students.",
        ),
        (
            "Contours of the Silk Passages",
            "Tariq Al-Mansoor",
            "978-0-520-38122-3",
            "DS 328 .A46",
            "History",
            "Clarendon Archive",
            2020,
            "Upper Gallery · Stack H3",
            3,
            1,
            "/src/assets/images/cover_history_1797945835803.jpg",
            "Cartographic surveys and caravan ledgers documenting trade, irrigation, and highland diplomacy.",
        ),
        (
            "Systems of Swiss Grid Design",
            "Klara Hofstetter",
            "978-3-037-78655-0",
            "Z 246 .H64",
            "Design",
            "Basel Typographia",
            2022,
            "Studio Annex · Stack D1",
            4,
            3,
            "/src/assets/images/cover_design_1797945837259.jpg",
            "Proportional margins, baseline ratios, and typographic restraint drawn from archival exhibition posters.",
        ),
        (
            "The Architecture of Computation",
            "Samuel Adeyemi",
            "978-0-262-04810-1",
            "QA 76.9 .A34",
            "Computer Science",
            "MIT Ledger",
            2024,
            "North Wing · Stack C2",
            4,
            3,
            "",
            "Practical foundations covering memory hierarchies, instruction pipelines, and fault-tolerant storage engines.",
        ),
        (
            "Civic Gardens & Urban Shade",
            "Beatrice Moreau",
            "978-1-568-98941-2",
            "SB 472 .M67",
            "Architecture",
            "Atelier Editions",
            2022,
            "West Wing · Stack A4",
            3,
            3,
            "",
            "Case studies of pocket parks, courtyard drainage, and resilient tree canopies across dense cities.",
        ),
        (
            "Letters from the Northern Harbor",
            "Nadia Kowalski",
            "978-0-811-23198-5",
            "PG 7158 .K69",
            "Literature",
            "Silver Press",
            2019,
            "Main Hall · Stack B3",
            2,
            2,
            "",
            "Collected correspondence written between Gdansk and Bergen from 1954 through 1978.",
        ),
        (
            "Ethics in Public Institutions",
            "Prof. Arthur Pendelton",
            "978-0-198-86204-7",
            "BJ 1451 .P46",
            "Philosophy",
            "Alderbrook Academic",
            2021,
            "Upper Gallery · Stack P1",
            3,
            2,
            "",
            "Deliberative frameworks for transparency, archival stewardship, and municipal governance.",
        ),
        (
            "Atlas of Maritime Currents",
            "Sofia Lindstrom",
            "978-0-226-74911-2",
            "GC 231 .L56",
            "Science",
            "Oceanographic Press",
            2023,
            "North Wing · Stack S2",
            2,
            1,
            "",
            "Illustrated charts explaining thermohaline circulation, coastal upwelling, and seasonal drift.",
        ),
        (
            "Public Ledgers & Regional Trade",
            "Rohan Deshmukh",
            "978-0-674-27851-9",
            "HC 434 .D47",
            "Economics",
            "Harvard Beacon",
            2022,
            "Upper Gallery · Stack E2",
            3,
            3,
            "",
            "Historical analysis of credit guilds, granary pricing, and municipal bonds over two centuries.",
        ),
        (
            "The Craft of Bookbinding",
            "Maren Solberg",
            "978-0-500-51982-4",
            "Z 271 .S65",
            "Design",
            "Folio Works",
            2020,
            "Studio Annex · Stack D3",
            2,
            2,
            "",
            "Step-by-step diagrams for Smyth-sewn signatures, linen caseboards, and archival repair.",
        ),
        (
            "Distributed Consensus Patterns",
            "David Chen",
            "978-1-492-08421-3",
            "QA 76.9 .C44",
            "Computer Science",
            "Systems Monograph",
            2023,
            "North Wing · Stack C1",
            3,
            2,
            "",
            "Clear walkthroughs of Raft, quorum reads, log compaction, and replicated state machines.",
        ),
        (
            "Voices of the Canal District",
            "Hannah Gallagher",
            "978-0-300-26149-3",
            "DA 679 .G35",
            "History",
            "Thames & Field",
            2024,
            "Upper Gallery · Stack H1",
            3,
            3,
            "",
            "Oral histories collected from lock-keepers, boatwrights, and warehouse clerks between 1940 and 1990.",
        ),
    ]

    conn.executemany(
        """
        INSERT INTO books (
            title, author, isbn, call_number, genre, publisher,
            published_year, shelf_location, total_copies, available_copies,
            cover_image, description, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [(*b, now_str) for b in seed_books],
    )

    seed_members = [
        ("ALM-1001", "Ananya Rao", "ananya.rao@alderbrook.edu", "555-0142", "Faculty", "Active", 12, 0.0, (today - timedelta(days=420)).isoformat()),
        ("ALM-1002", "Lucas Meyer", "lucas.meyer@alderbrook.edu", "555-0188", "Student", "Active", 5, 3.50, (today - timedelta(days=260)).isoformat()),
        ("ALM-1003", "Priya Nair", "priya.nair@alderbrook.edu", "555-0164", "Research", "Active", 10, 0.0, (today - timedelta(days=340)).isoformat()),
        ("ALM-1004", "Daniel Brooks", "d.brooks@civicmail.org", "555-0129", "Community", "Active", 4, 2.00, (today - timedelta(days=190)).isoformat()),
        ("ALM-1005", "Mei-Ling Zhou", "ml.zhou@alderbrook.edu", "555-0193", "Student", "Active", 5, 0.0, (today - timedelta(days=150)).isoformat()),
        ("ALM-1006", "Tomasz Nowak", "t.nowak@alderbrook.edu", "555-0171", "Faculty", "Active", 12, 0.0, (today - timedelta(days=510)).isoformat()),
        ("ALM-1007", "Clara Bennett", "clara.bennett@civicmail.org", "555-0117", "Community", "Active", 4, 0.0, (today - timedelta(days=84)).isoformat()),
        ("ALM-1008", "Mateo Silva", "mateo.silva@alderbrook.edu", "555-0155", "Student", "Suspended", 5, 6.00, (today - timedelta(days=310)).isoformat()),
    ]

    conn.executemany(
        """
        INSERT INTO members (
            member_code, full_name, email, phone, membership_tier,
            status, max_loans, outstanding_fine, joined_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_members,
    )

    # Active & historical loans aligned to today's date
    seed_loans = [
        # Overdue loans
        (4, 2, (today - timedelta(days=21)).isoformat(), (today - timedelta(days=7)).isoformat(), None, 0, 3.50, 0, "Extended reading request"),
        (1, 4, (today - timedelta(days=18)).isoformat(), (today - timedelta(days=4)).isoformat(), None, 0, 2.00, 0, ""),
        (2, 8, (today - timedelta(days=26)).isoformat(), (today - timedelta(days=12)).isoformat(), None, 0, 6.00, 0, "Overdue notice emailed"),
        # Due soon (within 3 days)
        (3, 1, (today - timedelta(days=13)).isoformat(), (today + timedelta(days=1)).isoformat(), None, 0, 0.0, 0, "Seminar reference copy"),
        (10, 3, (today - timedelta(days=12)).isoformat(), (today + timedelta(days=2)).isoformat(), None, 1, 0.0, 0, ""),
        # Active on time
        (1, 1, (today - timedelta(days=6)).isoformat(), (today + timedelta(days=8)).isoformat(), None, 0, 0.0, 0, ""),
        (2, 5, (today - timedelta(days=4)).isoformat(), (today + timedelta(days=10)).isoformat(), None, 0, 0.0, 0, ""),
        (4, 6, (today - timedelta(days=5)).isoformat(), (today + timedelta(days=9)).isoformat(), None, 0, 0.0, 0, ""),
        (5, 7, (today - timedelta(days=3)).isoformat(), (today + timedelta(days=11)).isoformat(), None, 0, 0.0, 0, ""),
        (6, 3, (today - timedelta(days=2)).isoformat(), (today + timedelta(days=12)).isoformat(), None, 0, 0.0, 0, ""),
        (9, 6, (today - timedelta(days=7)).isoformat(), (today + timedelta(days=7)).isoformat(), None, 0, 0.0, 0, ""),
        (13, 5, (today - timedelta(days=6)).isoformat(), (today + timedelta(days=8)).isoformat(), None, 0, 0.0, 0, ""),
        # Returned loans for realistic circulation history & reports
        (5, 1, (today - timedelta(days=35)).isoformat(), (today - timedelta(days=21)).isoformat(), (today - timedelta(days=22)).isoformat(), 0, 0.0, 1, ""),
        (6, 2, (today - timedelta(days=44)).isoformat(), (today - timedelta(days=30)).isoformat(), (today - timedelta(days=28)).isoformat(), 0, 1.00, 1, ""),
        (3, 3, (today - timedelta(days=50)).isoformat(), (today - timedelta(days=36)).isoformat(), (today - timedelta(days=37)).isoformat(), 0, 0.0, 1, ""),
        (7, 4, (today - timedelta(days=28)).isoformat(), (today - timedelta(days=14)).isoformat(), (today - timedelta(days=15)).isoformat(), 0, 0.0, 1, ""),
        (12, 7, (today - timedelta(days=60)).isoformat(), (today - timedelta(days=46)).isoformat(), (today - timedelta(days=48)).isoformat(), 0, 0.0, 1, ""),
        (11, 6, (today - timedelta(days=75)).isoformat(), (today - timedelta(days=61)).isoformat(), (today - timedelta(days=62)).isoformat(), 0, 0.0, 1, ""),
        (14, 1, (today - timedelta(days=82)).isoformat(), (today - timedelta(days=68)).isoformat(), (today - timedelta(days=69)).isoformat(), 0, 0.0, 1, ""),
        (8, 5, (today - timedelta(days=19)).isoformat(), (today - timedelta(days=5)).isoformat(), (today - timedelta(days=6)).isoformat(), 0, 0.0, 1, ""),
    ]

    conn.executemany(
        """
        INSERT INTO loans (
            book_id, member_id, issued_date, due_date, returned_date,
            renewals_count, fine_amount, fine_paid, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_loans,
    )

    # Ensure available_copies exactly mirrors total_copies minus active loans
    conn.execute(
        """
        UPDATE books
        SET available_copies = MAX(0, total_copies - (
            SELECT COUNT(*) FROM loans
            WHERE loans.book_id = books.id AND loans.returned_date IS NULL
        ))
        """
    )

    seed_activity = [
        ("issue", "Issued \"Distributed Consensus Patterns\" to Mei-Ling Zhou", (datetime.utcnow() - timedelta(hours=3)).replace(microsecond=0).isoformat() + "Z"),
        ("return", "Returned \"Letters from the Northern Harbor\" from Mei-Ling Zhou", (datetime.utcnow() - timedelta(hours=9)).replace(microsecond=0).isoformat() + "Z"),
        ("issue", "Issued \"The Architecture of Computation\" to Priya Nair", (datetime.utcnow() - timedelta(days=1, hours=2)).replace(microsecond=0).isoformat() + "Z"),
        ("renew", "Renewed \"Atlas of Maritime Currents\" for Priya Nair (+7 days)", (datetime.utcnow() - timedelta(days=1, hours=6)).replace(microsecond=0).isoformat() + "Z"),
        ("issue", "Issued \"Systems of Swiss Grid Design\" to Clara Bennett", (datetime.utcnow() - timedelta(days=2)).replace(microsecond=0).isoformat() + "Z"),
        ("fine_paid", "Settled $1.00 overdue fine for Lucas Meyer", (datetime.utcnow() - timedelta(days=4)).replace(microsecond=0).isoformat() + "Z"),
    ]
    conn.executemany(
        "INSERT INTO activity_log (event_type, summary, created_at) VALUES (?, ?, ?)",
        seed_activity,
    )


def _compute_loan_status(due_date_str: str, returned_date_str: str | None) -> tuple[str, int, float]:
    today = _today()
    due_d = date.fromisoformat(due_date_str)
    if returned_date_str:
        ret_d = date.fromisoformat(returned_date_str)
        days_late = max(0, (ret_d - due_d).days)
        return "Returned", days_late, round(days_late * DAILY_FINE_RATE, 2)
    days_late = max(0, (today - due_d).days)
    if days_late > 0:
        return "Overdue", days_late, round(days_late * DAILY_FINE_RATE, 2)
    if (due_d - today).days <= 3:
        return "Due Soon", 0, 0.0
    return "Active", 0, 0.0


def _enrich_loan_row(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    status, days_overdue, computed_fine = _compute_loan_status(d["due_date"], d["returned_date"])
    d["status"] = status
    d["days_overdue"] = days_overdue
    d["effective_fine"] = round(d["fine_amount"] if d["returned_date"] else max(d["fine_amount"], computed_fine), 2)
    d["days_until_due"] = (date.fromisoformat(d["due_date"]) - _today()).days if not d["returned_date"] else 0
    return d


def _clean_str(value: Any, field: str, max_len: int, required: bool = False) -> str:
    if value is None:
        text = ""
    elif isinstance(value, str):
        text = value.strip()
    else:
        raise ValidationError(f"{field} must be text.")
    if required and not text:
        raise ValidationError(f"{field} is required.")
    if len(text) > max_len:
        raise ValidationError(f"{field} cannot exceed {max_len} characters.")
    return text


def _clean_int(value: Any, field: str, min_val: int, max_val: int) -> int:
    try:
        num = int(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{field} must be a whole number.") from None
    if num < min_val or num > max_val:
        raise ValidationError(f"{field} must be between {min_val} and {max_val}.")
    return num


def _log_activity(conn: sqlite3.Connection, event_type: str, summary: str) -> None:
    conn.execute(
        "INSERT INTO activity_log (event_type, summary, created_at) VALUES (?, ?, ?)",
        (event_type, summary[:240], _iso_now()),
    )


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------

def get_dashboard() -> dict[str, Any]:
    with get_connection() as conn:
        totals = conn.execute(
            """
            SELECT
                COUNT(*) AS total_titles,
                COALESCE(SUM(total_copies), 0) AS total_copies,
                COALESCE(SUM(available_copies), 0) AS available_copies
            FROM books
            """
        ).fetchone()

        members_agg = conn.execute(
            """
            SELECT
                COUNT(*) AS total_members,
                COALESCE(SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END), 0) AS active_members,
                COALESCE(SUM(outstanding_fine), 0.0) AS total_outstanding_fines
            FROM members
            """
        ).fetchone()

        active_loan_rows = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.author AS book_author, b.call_number,
                   m.full_name AS member_name, m.member_code, m.email AS member_email
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.returned_date IS NULL
            ORDER BY l.due_date ASC
            """
        ).fetchall()

        active_loans = [_enrich_loan_row(r) for r in active_loan_rows]
        overdue_loans = [l for l in active_loans if l["status"] == "Overdue"]
        due_soon_loans = [l for l in active_loans if l["status"] == "Due Soon"]

        genre_rows = conn.execute(
            """
            SELECT
                b.genre,
                COUNT(DISTINCT b.id) AS titles,
                COALESCE(SUM(b.total_copies), 0) AS copies,
                COUNT(l.id) AS total_borrows
            FROM books b
            LEFT JOIN loans l ON l.book_id = b.id
            GROUP BY b.genre
            ORDER BY total_borrows DESC, titles DESC
            """
        ).fetchall()

        recent_activity = [
            dict(r)
            for r in conn.execute(
                "SELECT id, event_type, summary, created_at FROM activity_log ORDER BY id DESC LIMIT 8"
            ).fetchall()
        ]

        # 6-month circulation trend calculated directly from loans table
        today = _today()
        monthly_trend = []
        for offset in range(5, -1, -1):
            year = today.year
            month = today.month - offset
            while month <= 0:
                month += 12
                year -= 1
            prefix = f"{year:04d}-{month:02d}"
            label = date(year, month, 1).strftime("%b")
            issued_count = conn.execute(
                "SELECT COUNT(*) FROM loans WHERE substr(issued_date, 1, 7) = ?", (prefix,)
            ).fetchone()[0]
            returned_count = conn.execute(
                "SELECT COUNT(*) FROM loans WHERE returned_date IS NOT NULL AND substr(returned_date, 1, 7) = ?",
                (prefix,),
            ).fetchone()[0]
            monthly_trend.append(
                {
                    "month": label,
                    "issued": issued_count,
                    "returned": returned_count,
                }
            )

        return {
            "kpis": {
                "total_titles": totals["total_titles"],
                "total_copies": totals["total_copies"],
                "available_copies": totals["available_copies"],
                "checked_out_copies": totals["total_copies"] - totals["available_copies"],
                "total_members": members_agg["total_members"],
                "active_members": members_agg["active_members"],
                "active_loans": len(active_loans),
                "overdue_count": len(overdue_loans),
                "due_soon_count": len(due_soon_loans),
                "outstanding_fines": round(float(members_agg["total_outstanding_fines"]), 2),
                "accrued_overdue_fines": round(sum(l["effective_fine"] for l in overdue_loans), 2),
            },
            "overdue_loans": overdue_loans[:6],
            "due_soon_loans": due_soon_loans[:6],
            "genre_breakdown": [dict(r) for r in genre_rows],
            "monthly_trend": monthly_trend,
            "recent_activity": recent_activity,
            "daily_fine_rate": DAILY_FINE_RATE,
        }


# ---------------------------------------------------------------------------
# Books
# ---------------------------------------------------------------------------

def list_books(query: str = "", genre: str = "", availability: str = "", sort: str = "title") -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    q = query.strip()
    if q:
        like = f"%{q}%"
        clauses.append("(title LIKE ? OR author LIKE ? OR isbn LIKE ? OR call_number LIKE ? OR shelf_location LIKE ?)")
        params.extend([like, like, like, like, like])

    if genre and genre.lower() != "all":
        clauses.append("genre = ?")
        params.append(genre.strip())

    if availability == "available":
        clauses.append("available_copies > 0")
    elif availability == "checked_out":
        clauses.append("available_copies = 0")

    order_map = {
        "title": "title COLLATE NOCASE ASC",
        "author": "author COLLATE NOCASE ASC",
        "year_desc": "published_year DESC, title ASC",
        "recent": "id DESC",
        "available": "available_copies DESC, title ASC",
    }
    order_sql = order_map.get(sort, order_map["title"])
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT b.*,
                   (SELECT COUNT(*) FROM loans l WHERE l.book_id = b.id AND l.returned_date IS NULL) AS active_loans_count,
                   (SELECT COUNT(*) FROM loans l WHERE l.book_id = b.id) AS total_borrows_count
            FROM books b
            {where_sql}
            ORDER BY {order_sql}
            """,
            params,
        ).fetchall()
        return [dict(r) for r in rows]


def get_book(book_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not row:
            raise NotFoundError("Book not found.")
        loan_rows = conn.execute(
            """
            SELECT l.*, m.full_name AS member_name, m.member_code, b.title AS book_title, b.author AS book_author, b.call_number
            FROM loans l
            JOIN members m ON m.id = l.member_id
            JOIN books b ON b.id = l.book_id
            WHERE l.book_id = ?
            ORDER BY l.returned_date IS NOT NULL, l.due_date ASC
            LIMIT 20
            """,
            (book_id,),
        ).fetchall()
        result = dict(row)
        result["loans"] = [_enrich_loan_row(r) for r in loan_rows]
        return result


def create_book(payload: dict[str, Any]) -> dict[str, Any]:
    title = _clean_str(payload.get("title"), "Title", 160, required=True)
    author = _clean_str(payload.get("author"), "Author", 120, required=True)
    isbn = _clean_str(payload.get("isbn"), "ISBN", 20, required=True)
    if not ISBN_PATTERN.match(isbn):
        raise ValidationError("ISBN must be 10 to 20 characters using digits, dashes, or X.")
    call_number = _clean_str(payload.get("call_number"), "Call number", 40, required=True)
    genre = _clean_str(payload.get("genre"), "Genre", 50, required=True)
    publisher = _clean_str(payload.get("publisher"), "Publisher", 120)
    published_year = _clean_int(payload.get("published_year"), "Published year", 1450, _today().year + 1)
    shelf_location = _clean_str(payload.get("shelf_location"), "Shelf location", 80)
    total_copies = _clean_int(payload.get("total_copies", 1), "Total copies", 1, 500)
    description = _clean_str(payload.get("description"), "Description", 800)

    cover_image = _clean_str(payload.get("cover_image"), "Cover image", 260)
    if cover_image and not (cover_image.startswith("/src/assets/images/") or cover_image.startswith("https://")):
        raise ValidationError("Cover image must be a valid asset path or HTTPS URL.")

    with get_connection() as conn:
        try:
            cur = conn.execute(
                """
                INSERT INTO books (
                    title, author, isbn, call_number, genre, publisher,
                    published_year, shelf_location, total_copies, available_copies,
                    cover_image, description, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    title,
                    author,
                    isbn,
                    call_number,
                    genre,
                    publisher,
                    published_year,
                    shelf_location,
                    total_copies,
                    total_copies,
                    cover_image,
                    description,
                    _iso_now(),
                ),
            )
            book_id = cur.lastrowid
            _log_activity(conn, "book_added", f'Cataloged "{title}" by {author} ({total_copies} copies)')
        except sqlite3.IntegrityError:
            raise ConflictError(f"A book with ISBN {isbn} already exists in the catalog.") from None
        row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        return dict(row)


def update_book(book_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not existing:
            raise NotFoundError("Book not found.")

        title = _clean_str(payload.get("title", existing["title"]), "Title", 160, required=True)
        author = _clean_str(payload.get("author", existing["author"]), "Author", 120, required=True)
        isbn = _clean_str(payload.get("isbn", existing["isbn"]), "ISBN", 20, required=True)
        if not ISBN_PATTERN.match(isbn):
            raise ValidationError("ISBN must be 10 to 20 characters using digits, dashes, or X.")
        call_number = _clean_str(payload.get("call_number", existing["call_number"]), "Call number", 40, required=True)
        genre = _clean_str(payload.get("genre", existing["genre"]), "Genre", 50, required=True)
        publisher = _clean_str(payload.get("publisher", existing["publisher"]), "Publisher", 120)
        published_year = _clean_int(payload.get("published_year", existing["published_year"]), "Published year", 1450, _today().year + 1)
        shelf_location = _clean_str(payload.get("shelf_location", existing["shelf_location"]), "Shelf location", 80)
        total_copies = _clean_int(payload.get("total_copies", existing["total_copies"]), "Total copies", 1, 500)
        description = _clean_str(payload.get("description", existing["description"]), "Description", 800)

        checked_out = conn.execute(
            "SELECT COUNT(*) FROM loans WHERE book_id = ? AND returned_date IS NULL",
            (book_id,),
        ).fetchone()[0]
        if total_copies < checked_out:
            raise ConflictError(f"Cannot reduce copies below {checked_out} currently checked-out loans.")
        available_copies = total_copies - checked_out

        try:
            conn.execute(
                """
                UPDATE books
                SET title = ?, author = ?, isbn = ?, call_number = ?, genre = ?,
                    publisher = ?, published_year = ?, shelf_location = ?,
                    total_copies = ?, available_copies = ?, description = ?
                WHERE id = ?
                """,
                (
                    title,
                    author,
                    isbn,
                    call_number,
                    genre,
                    publisher,
                    published_year,
                    shelf_location,
                    total_copies,
                    available_copies,
                    description,
                    book_id,
                ),
            )
        except sqlite3.IntegrityError:
            raise ConflictError(f"Another catalog record already uses ISBN {isbn}.") from None

        row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        return dict(row)


def delete_book(book_id: int) -> None:
    with get_connection() as conn:
        existing = conn.execute("SELECT id, title FROM books WHERE id = ?", (book_id,)).fetchone()
        if not existing:
            raise NotFoundError("Book not found.")
        active_loans = conn.execute(
            "SELECT COUNT(*) FROM loans WHERE book_id = ? AND returned_date IS NULL",
            (book_id,),
        ).fetchone()[0]
        if active_loans > 0:
            raise ConflictError(f"Cannot remove \"{existing['title']}\" while {active_loans} copy/copies are checked out.")
        conn.execute("DELETE FROM loans WHERE book_id = ?", (book_id,))
        conn.execute("DELETE FROM books WHERE id = ?", (book_id,))


# ---------------------------------------------------------------------------
# Members
# ---------------------------------------------------------------------------

def list_members(query: str = "", tier: str = "", status: str = "") -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    q = query.strip()
    if q:
        like = f"%{q}%"
        clauses.append("(m.full_name LIKE ? OR m.email LIKE ? OR m.member_code LIKE ? OR m.phone LIKE ?)")
        params.extend([like, like, like, like])

    if tier and tier.lower() != "all":
        clauses.append("m.membership_tier = ?")
        params.append(tier)

    if status and status.lower() != "all":
        clauses.append("m.status = ?")
        params.append(status)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT m.*,
                   (SELECT COUNT(*) FROM loans l WHERE l.member_id = m.id AND l.returned_date IS NULL) AS active_loans_count,
                   (SELECT COUNT(*) FROM loans l WHERE l.member_id = m.id) AS total_loans_count
            FROM members m
            {where_sql}
            ORDER BY m.full_name COLLATE NOCASE ASC
            """,
            params,
        ).fetchall()
        return [dict(r) for r in rows]


def get_member(member_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        if not row:
            raise NotFoundError("Member not found.")
        loan_rows = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.author AS book_author, b.call_number,
                   m.full_name AS member_name, m.member_code
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.member_id = ?
            ORDER BY l.returned_date IS NOT NULL, l.due_date ASC
            """,
            (member_id,),
        ).fetchall()
        result = dict(row)
        result["loans"] = [_enrich_loan_row(r) for r in loan_rows]
        return result


def create_member(payload: dict[str, Any]) -> dict[str, Any]:
    full_name = _clean_str(payload.get("full_name"), "Full name", 120, required=True)
    email = _clean_str(payload.get("email"), "Email", 160, required=True).lower()
    if not EMAIL_PATTERN.match(email):
        raise ValidationError("Enter a valid email address.")
    phone = _clean_str(payload.get("phone"), "Phone", 40)
    tier = _clean_str(payload.get("membership_tier", "Community"), "Membership tier", 20, required=True)
    if tier not in VALID_TIERS:
        raise ValidationError(f"Membership tier must be one of: {', '.join(VALID_TIERS)}.")
    max_loans = _clean_int(payload.get("max_loans", TIER_MAX_LOANS[tier]), "Loan limit", 1, 25)

    with get_connection() as conn:
        last_id = conn.execute("SELECT COALESCE(MAX(id), 0) FROM members").fetchone()[0]
        member_code = f"ALM-{1001 + last_id}"
        try:
            cur = conn.execute(
                """
                INSERT INTO members (
                    member_code, full_name, email, phone, membership_tier,
                    status, max_loans, outstanding_fine, joined_date
                ) VALUES (?, ?, ?, ?, ?, 'Active', ?, 0.0, ?)
                """,
                (member_code, full_name, email, phone, tier, max_loans, _today().isoformat()),
            )
            member_id = cur.lastrowid
            _log_activity(conn, "member_added", f"Registered {full_name} ({tier}, {member_code})")
        except sqlite3.IntegrityError:
            raise ConflictError(f"A member with email {email} is already registered.") from None
        row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        return dict(row)


def update_member(member_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        if not existing:
            raise NotFoundError("Member not found.")

        full_name = _clean_str(payload.get("full_name", existing["full_name"]), "Full name", 120, required=True)
        email = _clean_str(payload.get("email", existing["email"]), "Email", 160, required=True).lower()
        if not EMAIL_PATTERN.match(email):
            raise ValidationError("Enter a valid email address.")
        phone = _clean_str(payload.get("phone", existing["phone"]), "Phone", 40)
        tier = _clean_str(payload.get("membership_tier", existing["membership_tier"]), "Membership tier", 20, required=True)
        if tier not in VALID_TIERS:
            raise ValidationError(f"Membership tier must be one of: {', '.join(VALID_TIERS)}.")
        status = _clean_str(payload.get("status", existing["status"]), "Status", 20, required=True)
        if status not in VALID_MEMBER_STATUSES:
            raise ValidationError(f"Status must be one of: {', '.join(VALID_MEMBER_STATUSES)}.")
        max_loans = _clean_int(payload.get("max_loans", existing["max_loans"]), "Loan limit", 1, 25)

        try:
            conn.execute(
                """
                UPDATE members
                SET full_name = ?, email = ?, phone = ?, membership_tier = ?,
                    status = ?, max_loans = ?
                WHERE id = ?
                """,
                (full_name, email, phone, tier, status, max_loans, member_id),
            )
        except sqlite3.IntegrityError:
            raise ConflictError(f"Another member already uses email {email}.") from None
        row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        return dict(row)


def delete_member(member_id: int) -> None:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        if not existing:
            raise NotFoundError("Member not found.")
        active_loans = conn.execute(
            "SELECT COUNT(*) FROM loans WHERE member_id = ? AND returned_date IS NULL",
            (member_id,),
        ).fetchone()[0]
        if active_loans > 0:
            raise ConflictError(f"Cannot remove {existing['full_name']} while {active_loans} loan(s) remain active.")
        if float(existing["outstanding_fine"]) > 0:
            raise ConflictError(f"Settle ${existing['outstanding_fine']:.2f} in unpaid fines before removing this member.")
        conn.execute("DELETE FROM loans WHERE member_id = ?", (member_id,))
        conn.execute("DELETE FROM members WHERE id = ?", (member_id,))


def pay_member_fine(member_id: int, amount: float | None = None) -> dict[str, Any]:
    with get_connection() as conn:
        member = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        if not member:
            raise NotFoundError("Member not found.")
        current_balance = round(float(member["outstanding_fine"]), 2)
        if current_balance <= 0:
            raise ConflictError("This member has no outstanding fines.")
        if amount is None:
            payment = current_balance
        else:
            try:
                payment = round(float(amount), 2)
            except (TypeError, ValueError):
                raise ValidationError("Payment amount must be a valid number.") from None
            if payment <= 0:
                raise ValidationError("Payment amount must be greater than zero.")
            if payment > current_balance:
                payment = current_balance

        new_balance = round(max(0.0, current_balance - payment), 2)
        conn.execute(
            "UPDATE members SET outstanding_fine = ? WHERE id = ?",
            (new_balance, member_id),
        )
        if new_balance == 0:
            conn.execute(
                "UPDATE loans SET fine_paid = 1 WHERE member_id = ? AND returned_date IS NOT NULL",
                (member_id,),
            )
            if member["status"] == "Suspended":
                conn.execute("UPDATE members SET status = 'Active' WHERE id = ?", (member_id,))

        _log_activity(conn, "fine_paid", f"Settled ${payment:.2f} fine payment for {member['full_name']}")
        row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        return dict(row)


# ---------------------------------------------------------------------------
# Loans / Circulation
# ---------------------------------------------------------------------------

def list_loans(status_filter: str = "all", query: str = "") -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    q = query.strip()
    if q:
        like = f"%{q}%"
        clauses.append("(b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ? OR m.full_name LIKE ? OR m.member_code LIKE ?)")
        params.extend([like, like, like, like, like])

    if status_filter == "returned":
        clauses.append("l.returned_date IS NOT NULL")
    elif status_filter in ("active", "overdue", "due_soon"):
        clauses.append("l.returned_date IS NULL")

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT l.*,
                   b.title AS book_title, b.author AS book_author, b.isbn, b.call_number, b.genre,
                   m.full_name AS member_name, m.member_code, m.email AS member_email, m.membership_tier
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            {where_sql}
            ORDER BY
                CASE WHEN l.returned_date IS NULL THEN 0 ELSE 1 END,
                l.due_date ASC
            """,
            params,
        ).fetchall()

        enriched = [_enrich_loan_row(r) for r in rows]
        if status_filter == "overdue":
            return [l for l in enriched if l["status"] == "Overdue"]
        if status_filter == "due_soon":
            return [l for l in enriched if l["status"] == "Due Soon"]
        return enriched


def issue_loan(payload: dict[str, Any]) -> dict[str, Any]:
    book_id = _clean_int(payload.get("book_id"), "Book", 1, 10_000_000)
    member_id = _clean_int(payload.get("member_id"), "Member", 1, 10_000_000)
    loan_days = _clean_int(payload.get("loan_days", DEFAULT_LOAN_DAYS), "Loan period", 1, 60)
    notes = _clean_str(payload.get("notes"), "Notes", 300)

    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        book = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise NotFoundError("Selected book was not found.")
        if book["available_copies"] <= 0:
            raise ConflictError(f'All copies of "{book["title"]}" are currently checked out.')

        member = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
        if not member:
            raise NotFoundError("Selected member was not found.")
        if member["status"] != "Active":
            raise ConflictError(f"{member['full_name']}'s account is currently suspended.")

        active_count = conn.execute(
            "SELECT COUNT(*) FROM loans WHERE member_id = ? AND returned_date IS NULL",
            (member_id,),
        ).fetchone()[0]
        if active_count >= member["max_loans"]:
            raise ConflictError(f"{member['full_name']} has reached their borrowing limit ({member['max_loans']} books).")

        duplicate = conn.execute(
            "SELECT COUNT(*) FROM loans WHERE book_id = ? AND member_id = ? AND returned_date IS NULL",
            (book_id, member_id),
        ).fetchone()[0]
        if duplicate > 0:
            raise ConflictError(f'{member["full_name"]} already has "{book["title"]}" checked out.')

        issued_date = _today()
        due_date = issued_date + timedelta(days=loan_days)

        cur = conn.execute(
            """
            INSERT INTO loans (book_id, member_id, issued_date, due_date, returned_date, renewals_count, fine_amount, fine_paid, notes)
            VALUES (?, ?, ?, ?, NULL, 0, 0.0, 0, ?)
            """,
            (book_id, member_id, issued_date.isoformat(), due_date.isoformat(), notes),
        )
        loan_id = cur.lastrowid

        conn.execute(
            "UPDATE books SET available_copies = available_copies - 1 WHERE id = ?",
            (book_id,),
        )
        _log_activity(conn, "issue", f'Issued "{book["title"]}" to {member["full_name"]} (due {due_date.isoformat()})')

        row = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.author AS book_author, b.isbn, b.call_number, b.genre,
                   m.full_name AS member_name, m.member_code, m.email AS member_email, m.membership_tier
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.id = ?
            """,
            (loan_id,),
        ).fetchone()
        return _enrich_loan_row(row)


def return_loan(loan_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        loan = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.total_copies, m.full_name AS member_name
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.id = ?
            """,
            (loan_id,),
        ).fetchone()
        if not loan:
            raise NotFoundError("Loan record not found.")
        if loan["returned_date"] is not None:
            raise ConflictError("This book has already been returned.")

        today = _today()
        due_d = date.fromisoformat(loan["due_date"])
        days_late = max(0, (today - due_d).days)
        fine_amount = round(days_late * DAILY_FINE_RATE, 2)
        fine_paid = 1 if fine_amount == 0 else 0

        conn.execute(
            "UPDATE loans SET returned_date = ?, fine_amount = ?, fine_paid = ? WHERE id = ?",
            (today.isoformat(), fine_amount, fine_paid, loan_id),
        )
        conn.execute(
            "UPDATE books SET available_copies = MIN(total_copies, available_copies + 1) WHERE id = ?",
            (loan["book_id"],),
        )

        # Recalculate member fine delta cleanly
        previous_fine = float(loan["fine_amount"] or 0.0)
        if fine_amount > previous_fine:
            conn.execute(
                "UPDATE members SET outstanding_fine = ROUND(outstanding_fine + ?, 2) WHERE id = ?",
                (fine_amount - previous_fine, loan["member_id"]),
            )

        summary = f'Returned "{loan["book_title"]}" from {loan["member_name"]}'
        if fine_amount > 0:
            summary += f" (${fine_amount:.2f} overdue fine assessed)"
        _log_activity(conn, "return", summary)

        row = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.author AS book_author, b.isbn, b.call_number, b.genre,
                   m.full_name AS member_name, m.member_code, m.email AS member_email, m.membership_tier
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.id = ?
            """,
            (loan_id,),
        ).fetchone()
        return _enrich_loan_row(row)


def renew_loan(loan_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        loan = conn.execute(
            """
            SELECT l.*, b.title AS book_title, m.full_name AS member_name, m.status AS member_status
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.id = ?
            """,
            (loan_id,),
        ).fetchone()
        if not loan:
            raise NotFoundError("Loan record not found.")
        if loan["returned_date"] is not None:
            raise ConflictError("Returned loans cannot be renewed.")
        if loan["member_status"] != "Active":
            raise ConflictError(f"{loan['member_name']}'s account is suspended.")
        if loan["renewals_count"] >= MAX_RENEWALS:
            raise ConflictError(f"Maximum renewal limit ({MAX_RENEWALS}) has been reached for this loan.")

        base_date = max(_today(), date.fromisoformat(loan["due_date"]))
        new_due = base_date + timedelta(days=RENEWAL_DAYS)
        conn.execute(
            "UPDATE loans SET due_date = ?, renewals_count = renewals_count + 1 WHERE id = ?",
            (new_due.isoformat(), loan_id),
        )
        _log_activity(conn, "renew", f'Renewed "{loan["book_title"]}" for {loan["member_name"]} (due {new_due.isoformat()})')

        row = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.author AS book_author, b.isbn, b.call_number, b.genre,
                   m.full_name AS member_name, m.member_code, m.email AS member_email, m.membership_tier
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.id = ?
            """,
            (loan_id,),
        ).fetchone()
        return _enrich_loan_row(row)


# ---------------------------------------------------------------------------
# Reports & Exports
# ---------------------------------------------------------------------------

def get_reports() -> dict[str, Any]:
    with get_connection() as conn:
        genre_stats = [
            dict(r)
            for r in conn.execute(
                """
                SELECT
                    b.genre,
                    COUNT(DISTINCT b.id) AS titles,
                    COALESCE(SUM(b.total_copies), 0) AS total_copies,
                    COALESCE(SUM(b.available_copies), 0) AS available_copies,
                    COUNT(l.id) AS loan_count
                FROM books b
                LEFT JOIN loans l ON l.book_id = b.id
                GROUP BY b.genre
                ORDER BY loan_count DESC, total_copies DESC
                """
            ).fetchall()
        ]

        top_books = [
            dict(r)
            for r in conn.execute(
                """
                SELECT b.id, b.title, b.author, b.genre, b.call_number, b.available_copies, b.total_copies,
                       COUNT(l.id) AS borrow_count
                FROM books b
                LEFT JOIN loans l ON l.book_id = b.id
                GROUP BY b.id
                ORDER BY borrow_count DESC, b.title ASC
                LIMIT 6
                """
            ).fetchall()
        ]

        top_members = [
            dict(r)
            for r in conn.execute(
                """
                SELECT m.id, m.member_code, m.full_name, m.membership_tier, m.outstanding_fine,
                       COUNT(l.id) AS total_borrows,
                       SUM(CASE WHEN l.returned_date IS NULL THEN 1 ELSE 0 END) AS active_loans
                FROM members m
                LEFT JOIN loans l ON l.member_id = m.id
                GROUP BY m.id
                ORDER BY total_borrows DESC, m.full_name ASC
                LIMIT 6
                """
            ).fetchall()
        ]

        active_rows = conn.execute(
            """
            SELECT l.*, b.title AS book_title, b.author AS book_author, b.call_number,
                   m.full_name AS member_name, m.member_code
            FROM loans l
            JOIN books b ON b.id = l.book_id
            JOIN members m ON m.id = l.member_id
            WHERE l.returned_date IS NULL
            """
        ).fetchall()
        overdue = [_enrich_loan_row(r) for r in active_rows if _enrich_loan_row(r)["status"] == "Overdue"]

        aging = {
            "1_to_7_days": len([l for l in overdue if 1 <= l["days_overdue"] <= 7]),
            "8_to_14_days": len([l for l in overdue if 8 <= l["days_overdue"] <= 14]),
            "15_plus_days": len([l for l in overdue if l["days_overdue"] >= 15]),
        }

        totals = conn.execute(
            """
            SELECT
                (SELECT COUNT(*) FROM loans) AS total_loans,
                (SELECT COUNT(*) FROM loans WHERE returned_date IS NOT NULL) AS returned_loans,
                (SELECT COALESCE(SUM(fine_amount), 0.0) FROM loans WHERE fine_paid = 1) AS collected_fines,
                (SELECT COALESCE(SUM(outstanding_fine), 0.0) FROM members) AS pending_fines
            """
        ).fetchone()

        return {
            "summary": {
                "total_loans": totals["total_loans"],
                "returned_loans": totals["returned_loans"],
                "collected_fines": round(float(totals["collected_fines"]), 2),
                "pending_fines": round(float(totals["pending_fines"]), 2),
                "overdue_count": len(overdue),
                "daily_fine_rate": DAILY_FINE_RATE,
            },
            "genre_stats": genre_stats,
            "top_books": top_books,
            "top_members": top_members,
            "overdue_aging": aging,
        }


def get_full_backup() -> dict[str, Any]:
    with get_connection() as conn:
        return {
            "exported_at": _iso_now(),
            "source": "Alderbrook Library Python SQLite Backend",
            "books": [dict(r) for r in conn.execute("SELECT * FROM books ORDER BY id ASC").fetchall()],
            "members": [dict(r) for r in conn.execute("SELECT * FROM members ORDER BY id ASC").fetchall()],
            "loans": [dict(r) for r in conn.execute("SELECT * FROM loans ORDER BY id ASC").fetchall()],
            "activity_log": [dict(r) for r in conn.execute("SELECT * FROM activity_log ORDER BY id DESC").fetchall()],
        }
