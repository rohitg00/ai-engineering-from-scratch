# Lab for certifications/aws/lessons/184-sql-and-query-efficiency/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain3.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

import sqlite3
from contextlib import closing


def decide(hires, adjustments, day):
    with closing(sqlite3.connect(":memory:")) as db:
        db.executescript("""
            CREATE TABLE hires (id TEXT PRIMARY KEY, day TEXT, cents INTEGER);
            CREATE TABLE adjustments (hire_id TEXT, cents INTEGER);
        """)
        db.executemany("INSERT INTO hires VALUES (?, ?, ?)", hires)
        db.executemany("INSERT INTO adjustments VALUES (?, ?)", adjustments)
        naive = db.execute("""
            SELECT COALESCE(SUM(h.cents), 0)
            FROM hires h LEFT JOIN adjustments a ON h.id = a.hire_id
            WHERE h.day = ?
        """, (day,)).fetchone()[0]
        verified = db.execute("""
            WITH per_hire AS (
                SELECT hire_id, SUM(cents) AS cents FROM adjustments GROUP BY hire_id
            )
            SELECT COALESCE(SUM(h.cents), 0), COALESCE(SUM(a.cents), 0)
            FROM hires h LEFT JOIN per_hire a ON h.id = a.hire_id
            WHERE h.day = ?
        """, (day,)).fetchone()
    return [naive, *verified]


CASES = (
    ("Two adjustments for one hire", [[["a","mon",100]],[["a",-5],["a",-10]],"mon"]),
    ("No adjustments", [[["a","mon",100]],[],"mon"]),
    ("Nonselected day", [[["a","mon",100]],[["a",-5]],"tue"]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
