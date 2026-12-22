"""
Standalone Python HTTP REST API server for Alderbrook Library.
Run directly: python3 backend/server.py
Or spawned internally by server.ts on localhost for the full-stack web workspace.
"""

from __future__ import annotations

import csv
import io
import json
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import parse_qs, urlparse

# Ensure sibling import works when invoked from any working directory
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

import database as db  # noqa: E402

HOST = os.environ.get("PYTHON_API_HOST", "127.0.0.1")
PORT = int(os.environ.get("PYTHON_API_PORT", "5055"))
MAX_BODY_BYTES = 1_048_576


def _to_csv(headers: list[str], rows: list[list[Any]]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    writer.writerows(rows)
    return buf.getvalue().encode("utf-8")


class LibraryRequestHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:
        # Keep stdout clean in managed dev servers; only log real errors via stderr
        return

    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _send_download(self, filename: str, content_type: str, data: bytes) -> None:
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _read_json_body(self) -> dict[str, Any]:
        raw_len = self.headers.get("Content-Length", "0")
        try:
            length = int(raw_len)
        except ValueError:
            raise db.ValidationError("Invalid Content-Length header.") from None
        if length < 0 or length > MAX_BODY_BYTES:
            raise db.ValidationError("Request payload exceeds maximum allowed size.")
        if length == 0:
            return {}
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise db.ValidationError("Request body must be valid JSON.") from None
        if not isinstance(parsed, dict):
            raise db.ValidationError("JSON body must be an object.")
        return parsed

    def _dispatch(self, method: str) -> None:
        parsed_url = urlparse(self.path)
        path = parsed_url.path.rstrip("/") or "/"
        qs = parse_qs(parsed_url.query)

        def param(name: str, default: str = "") -> str:
            vals = qs.get(name)
            return vals[0] if vals else default

        try:
            if method == "GET" and path == "/api/health":
                self._send_json(200, {"status": "ok", "engine": "python-sqlite"})
                return

            if method == "GET" and path == "/api/dashboard":
                self._send_json(200, db.get_dashboard())
                return

            if method == "GET" and path == "/api/reports":
                self._send_json(200, db.get_reports())
                return

            # Books
            if method == "GET" and path == "/api/books":
                books = db.list_books(
                    query=param("q"),
                    genre=param("genre"),
                    availability=param("availability"),
                    sort=param("sort", "title"),
                )
                self._send_json(200, {"books": books})
                return

            if method == "POST" and path == "/api/books":
                created = db.create_book(self._read_json_body())
                self._send_json(201, {"book": created})
                return

            m = re.fullmatch(r"/api/books/(\d+)", path)
            if m:
                book_id = int(m.group(1))
                if method == "GET":
                    self._send_json(200, {"book": db.get_book(book_id)})
                    return
                if method == "PUT":
                    updated = db.update_book(book_id, self._read_json_body())
                    self._send_json(200, {"book": updated})
                    return
                if method == "DELETE":
                    db.delete_book(book_id)
                    self._send_json(200, {"deleted": True})
                    return

            # Members
            if method == "GET" and path == "/api/members":
                members = db.list_members(
                    query=param("q"),
                    tier=param("tier"),
                    status=param("status"),
                )
                self._send_json(200, {"members": members})
                return

            if method == "POST" and path == "/api/members":
                created = db.create_member(self._read_json_body())
                self._send_json(201, {"member": created})
                return

            m = re.fullmatch(r"/api/members/(\d+)/pay-fine", path)
            if m and method == "POST":
                member_id = int(m.group(1))
                body = self._read_json_body()
                updated = db.pay_member_fine(member_id, body.get("amount"))
                self._send_json(200, {"member": updated})
                return

            m = re.fullmatch(r"/api/members/(\d+)", path)
            if m:
                member_id = int(m.group(1))
                if method == "GET":
                    self._send_json(200, {"member": db.get_member(member_id)})
                    return
                if method == "PUT":
                    updated = db.update_member(member_id, self._read_json_body())
                    self._send_json(200, {"member": updated})
                    return
                if method == "DELETE":
                    db.delete_member(member_id)
                    self._send_json(200, {"deleted": True})
                    return

            # Loans
            if method == "GET" and path == "/api/loans":
                loans = db.list_loans(status_filter=param("status", "all"), query=param("q"))
                self._send_json(200, {"loans": loans, "daily_fine_rate": db.DAILY_FINE_RATE})
                return

            if method == "POST" and path == "/api/loans/issue":
                loan = db.issue_loan(self._read_json_body())
                self._send_json(201, {"loan": loan})
                return

            m = re.fullmatch(r"/api/loans/(\d+)/return", path)
            if m and method == "POST":
                loan = db.return_loan(int(m.group(1)))
                self._send_json(200, {"loan": loan})
                return

            m = re.fullmatch(r"/api/loans/(\d+)/renew", path)
            if m and method == "POST":
                loan = db.renew_loan(int(m.group(1)))
                self._send_json(200, {"loan": loan})
                return

            # CSV & JSON Exports (generated directly by Python csv module)
            if method == "GET" and path == "/api/exports/books.csv":
                books = db.list_books()
                data = _to_csv(
                    ["ID", "Title", "Author", "ISBN", "Call Number", "Genre", "Publisher", "Year", "Shelf", "Total Copies", "Available Copies"],
                    [
                        [b["id"], b["title"], b["author"], b["isbn"], b["call_number"], b["genre"], b["publisher"], b["published_year"], b["shelf_location"], b["total_copies"], b["available_copies"]]
                        for b in books
                    ],
                )
                self._send_download("alderbrook-books-catalog.csv", "text/csv; charset=utf-8", data)
                return

            if method == "GET" and path == "/api/exports/members.csv":
                members = db.list_members()
                data = _to_csv(
                    ["Code", "Full Name", "Email", "Phone", "Tier", "Status", "Loan Limit", "Active Loans", "Outstanding Fine", "Joined Date"],
                    [
                        [m["member_code"], m["full_name"], m["email"], m["phone"], m["membership_tier"], m["status"], m["max_loans"], m["active_loans_count"], f"{m['outstanding_fine']:.2f}", m["joined_date"]]
                        for m in members
                    ],
                )
                self._send_download("alderbrook-members.csv", "text/csv; charset=utf-8", data)
                return

            if method == "GET" and path == "/api/exports/loans.csv":
                loans = db.list_loans("all")
                data = _to_csv(
                    ["Loan ID", "Book Title", "Call Number", "Member Name", "Member Code", "Issued Date", "Due Date", "Returned Date", "Status", "Renewals", "Fine Amount"],
                    [
                        [l["id"], l["book_title"], l["call_number"], l["member_name"], l["member_code"], l["issued_date"], l["due_date"], l["returned_date"] or "", l["status"], l["renewals_count"], f"{l['effective_fine']:.2f}"]
                        for l in loans
                    ],
                )
                self._send_download("alderbrook-circulation-log.csv", "text/csv; charset=utf-8", data)
                return

            if method == "GET" and path == "/api/exports/overdue.csv":
                overdue = db.list_loans("overdue")
                data = _to_csv(
                    ["Loan ID", "Book Title", "Call Number", "Member Name", "Member Email", "Due Date", "Days Overdue", "Accrued Fine"],
                    [
                        [l["id"], l["book_title"], l["call_number"], l["member_name"], l["member_email"], l["due_date"], l["days_overdue"], f"{l['effective_fine']:.2f}"]
                        for l in overdue
                    ],
                )
                self._send_download("alderbrook-overdue-report.csv", "text/csv; charset=utf-8", data)
                return

            if method == "GET" and path == "/api/exports/backup.json":
                backup = json.dumps(db.get_full_backup(), indent=2).encode("utf-8")
                self._send_download("alderbrook-library-backup.json", "application/json; charset=utf-8", backup)
                return

            self._send_json(404, {"error": f"Route not found: {method} {path}"})
        except db.ValidationError as exc:
            self._send_json(400, {"error": str(exc)})
        except db.NotFoundError as exc:
            self._send_json(404, {"error": str(exc)})
        except db.ConflictError as exc:
            self._send_json(409, {"error": str(exc)})
        except Exception as exc:  # noqa: BLE001
            print(f"[python-api] unhandled error on {method} {path}: {exc}", file=sys.stderr, flush=True)
            self._send_json(500, {"error": "An internal library database error occurred."})

    def do_GET(self) -> None:
        self._dispatch("GET")

    def do_HEAD(self) -> None:
        self._dispatch("GET")

    def do_POST(self) -> None:
        self._dispatch("POST")

    def do_PUT(self) -> None:
        self._dispatch("PUT")

    def do_DELETE(self) -> None:
        self._dispatch("DELETE")


def main() -> None:
    db.init_db()
    server = ThreadingHTTPServer((HOST, PORT), LibraryRequestHandler)
    print(f"Alderbrook Python API listening on http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
