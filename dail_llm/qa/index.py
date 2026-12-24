"""SQLite FTS5 index for attributed Dáil speech passages."""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Protocol

from .corpus import Passage, parse_debate, query_terms, topic_terms

# Raise this when the search table changes, so two formats never share one file.
INDEX_VERSION = 2
# Interjections and one-line replies outrank real speeches under BM25, whose length
# settings are fixed in FTS5. They stay in passages but are left out of search.
MIN_SEARCHABLE_CHARS = 200


def match_query(terms: list[str], match_all: bool = False) -> str:
    """Match any term by default, or every topical term in one passage."""
    if match_all:
        terms = topic_terms(terms)
    return (" AND " if match_all else " OR ").join(f'"{term}"' for term in terms)


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    if db.execute("SELECT 1 FROM sqlite_master WHERE name='passages'").fetchone():
        if db.execute("PRAGMA user_version").fetchone()[0] != INDEX_VERSION:
            db.close()
            raise RuntimeError(f"{path} uses an older index format. Build a new file with "
                               "--index, then put it in place of this one.")
    db.execute("PRAGMA journal_mode=WAL")
    db.execute(f"PRAGMA user_version={INDEX_VERSION}")
    db.executescript("""
        CREATE TABLE IF NOT EXISTS sources (
            date TEXT PRIMARY KEY, sha256 TEXT NOT NULL, passage_count INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS passages (
            passage_id TEXT PRIMARY KEY, date TEXT NOT NULL, speaker TEXT NOT NULL,
            title TEXT NOT NULL, text TEXT NOT NULL, source_url TEXT NOT NULL,
            language TEXT, party TEXT
        );
        CREATE INDEX IF NOT EXISTS passages_date ON passages(date);
        CREATE VIRTUAL TABLE IF NOT EXISTS passage_fts USING fts5(
            passage_id UNINDEXED, text, title, speaker, tokenize='unicode61 remove_diacritics 2'
        );
    """)
    return db


def connect_readonly(path: Path) -> sqlite3.Connection:
    """Open an existing index for serving; never create or alter its schema."""
    db = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    return db


def index_corpus(raw_dir: Path, db_path: Path, year: int | None = None) -> dict:
    db = connect(db_path)
    changed = 0
    try:
        pattern = f"{year}-*.xml" if year else "*.xml"
        for source in sorted(raw_dir.glob(pattern)):
            day = source.stem
            xml = source.read_bytes()
            checksum = hashlib.sha256(xml).hexdigest()
            old = db.execute("SELECT sha256 FROM sources WHERE date=?", (day,)).fetchone()
            if old and old["sha256"] == checksum:
                continue
            passages = parse_debate(xml, day)
            with db:
                db.execute("DELETE FROM passage_fts WHERE rowid IN "
                           "(SELECT rowid FROM passages WHERE date=?)", (day,))
                db.execute("DELETE FROM passages WHERE date=?", (day,))
                db.executemany("""
                    INSERT INTO passages VALUES (:passage_id,:date,:speaker,:title,:text,
                                                :source_url,:language,:party)
                """, [p.as_dict() for p in passages])
                # Search joins the two tables on rowid, so they must stay equal.
                db.execute("INSERT INTO passage_fts(rowid,passage_id,text,title,speaker) "
                           "SELECT rowid,passage_id,text,title,speaker FROM passages "
                           "WHERE date=? AND length(text)>=?", (day, MIN_SEARCHABLE_CHARS))
                db.execute("INSERT OR REPLACE INTO sources VALUES (?,?,?)",
                           (day, checksum, len(passages)))
            changed += 1
        row = db.execute("SELECT COUNT(*) days, SUM(passage_count) passages, "
                         "MIN(date) first_date, MAX(date) last_date FROM sources").fetchone()
        return {"changed_days": changed, **dict(row)}
    finally:
        db.close()


class SQLiteRetriever:
    def __init__(self, path: Path):
        self.path = path

    def coverage(self) -> dict:
        if not self.path.exists():
            return {"first_date": None, "last_date": None, "days": 0, "passages": 0}
        db = connect_readonly(self.path)
        try:
            row = db.execute("SELECT MIN(date) first_date, MAX(date) last_date, "
                             "COUNT(*) days, COALESCE(SUM(passage_count),0) passages "
                             "FROM sources").fetchone()
            years = db.execute("SELECT CAST(substr(date,1,4) AS INTEGER) year, COUNT(*) days, "
                               "SUM(passage_count) passages FROM sources "
                               "GROUP BY year ORDER BY year").fetchall()
            searchable = db.execute("SELECT COUNT(*) FROM passage_fts_docsize").fetchone()[0]
            return {**dict(row), "searchable": searchable, "by_year": [dict(y) for y in years]}
        finally:
            db.close()

    def search(self, query: str, start: str | None = None, end: str | None = None,
               limit: int = 5, match_all: bool = False) -> list[Passage]:
        terms = query_terms(query)
        if not terms or not self.path.exists():
            return []
        # Rank inside the FTS index and load only the winning passages. Joining first
        # reads every matching speech from disk, which took seconds for common words.
        # The unary plus keeps the date list a filter, not one FTS lookup per rowid.
        in_dates = ("AND +rowid IN (SELECT rowid FROM passages WHERE date BETWEEN ? AND ?)"
                    if start or end else "")
        dates = (start or "", end or "9999-12-31") if in_dates else ()
        sql = f"""
            WITH hits AS (
                SELECT rowid AS id, bm25(passage_fts, 0, 1, 2, 0.5) AS score
                FROM passage_fts WHERE passage_fts MATCH ? {in_dates}
                ORDER BY score LIMIT ?
            )
            SELECT p.* FROM hits JOIN passages p ON p.rowid=hits.id ORDER BY hits.score
        """
        db = connect_readonly(self.path)
        try:
            rows = db.execute(sql, (match_query(terms, match_all), *dates, limit))
            return [Passage(**dict(row)) for row in rows]
        finally:
            db.close()


class Retriever(Protocol):
    def coverage(self) -> dict: ...

    def search(self, query: str, start: str | None = None, end: str | None = None,
               limit: int = 5, match_all: bool = False) -> list[Passage]: ...


class D1Retriever:
    """Search free-tier year shards through Cloudflare's documented D1 REST API."""

    def __init__(self, databases: dict[int, str], coverage: dict):
        self.databases = databases
        self._coverage = coverage
        self.account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
        self.token = os.environ["CLOUDFLARE_D1_READ_TOKEN"]

    def coverage(self) -> dict:
        return self._coverage

    def _query(self, database_id: str, sql: str, params: list) -> list[dict]:
        url = ("https://api.cloudflare.com/client/v4/accounts/"
               f"{self.account}/d1/database/{database_id}/query")
        request = urllib.request.Request(url, data=json.dumps({"sql": sql, "params": params})
                                         .encode("utf-8"), headers={
            "Authorization": f"Bearer {self.token}", "Content-Type": "application/json",
        })
        with urllib.request.urlopen(request, timeout=12) as response:
            try:
                payload = json.load(response)
            except ValueError as exc:
                raise RuntimeError("D1 returned a malformed response") from exc
        if not payload.get("success") or not payload.get("result", [{}])[0].get("success"):
            raise RuntimeError("D1 search failed")
        return payload["result"][0]["results"]

    def search(self, query: str, start: str | None = None, end: str | None = None,
               limit: int = 5, match_all: bool = False) -> list[Passage]:
        terms = query_terms(query)
        if not terms:
            return []
        years = [year for year in self.databases
                 if (not start or year >= int(start[:4])) and
                 (not end or year <= int(end[:4]))]
        # Adjacent years can share one free-tier D1 database. Query each
        # database once, then apply the exact date filter in SQL.
        database_ids = list(dict.fromkeys(self.databases[year] for year in sorted(years)))
        sql = ("SELECT p.*, bm25(passage_fts, 0, 1, 2, 0.5) score "
               "FROM passage_fts f JOIN passages p ON p.passage_id=f.passage_id "
               "WHERE passage_fts MATCH ? AND (? IS NULL OR p.date>=?) "
               "AND (? IS NULL OR p.date<=?) ORDER BY score LIMIT ?")
        params = [match_query(terms, match_all), start, start, end, end, limit]
        with ThreadPoolExecutor(max_workers=4) as pool:
            batches = list(pool.map(lambda database_id: self._query(database_id, sql, params),
                                    database_ids))
        rows = sorted((row for batch in batches for row in batch),
                      key=lambda row: row["score"])
        return [Passage(**{key: row[key] for key in Passage.__dataclass_fields__})
                for row in rows[:limit]]


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", type=Path, default=Path("data/oireachtas/raw"))
    parser.add_argument("--index", type=Path, default=Path("data/oireachtas/passages.sqlite"))
    parser.add_argument("--year", type=int)
    args = parser.parse_args()
    print(json.dumps(index_corpus(args.raw, args.index, args.year), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
