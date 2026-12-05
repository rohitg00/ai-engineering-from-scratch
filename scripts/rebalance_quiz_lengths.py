#!/usr/bin/env python3
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from check_quiz_bias import QUIZ_GLOB, evaluate, is_code_like, question_key, scan, visible_length
from debias_quizzes import has_positional_anchor, iter_questions, serialize

HEDGES = (
    "in practice",
    "typically",
    "under typical conditions",
    "in most cases",
    "generally",
    "usually",
    "often",
    "in general",
    "for the most part",
    "as a rule",
    "in many cases",
    "depending on the setup",
    "it depends",
)
ABSOLUTES = ("always", "never", "only")


def phrases_in(text, phrases):
    lowered = str(text).lower()
    return {p for p in phrases if re.search(r"\b" + re.escape(p) + r"\b", lowered)}


def export_rows(phase=None, pattern=QUIZ_GLOB):
    records, _ = scan(pattern)
    rows = []
    for record in records:
        if record["status"] != "flagged":
            continue
        if phase and record["path"].split("/")[1] != phase:
            continue
        with open(record["path"], encoding="utf-8") as handle:
            question = iter_questions(json.load(handle))[record["index"]]
        rows.append({
            "path": record["path"],
            "index": record["index"],
            "key": record["key"],
            "question": record["text"],
            "options": record["options"],
            "correct": record["correct"],
            "explanation": question.get("explanation", ""),
            "lengths": record["lengths"],
            "anchored": has_positional_anchor(record["options"]),
        })
    return rows


def validate(old, row):
    errors = []
    old_options = old["options"]
    new_options = row.get("options")
    correct = old["correct"]
    if not isinstance(new_options, list) or len(new_options) != len(old_options):
        return [f"needs {len(old_options)} options"]
    if any(not isinstance(option, str) or not option.strip() for option in new_options):
        return ["every option must be a non-empty string"]
    if "correct" in row and row["correct"] != correct:
        errors.append(f"correct index changed from {correct} to {row['correct']}")
    if new_options[correct] != old_options[correct] and visible_length(new_options[correct]) > visible_length(old_options[correct]):
        errors.append("the correct option may only stay the same or get shorter")
    for index, (before, after) in enumerate(zip(old_options, new_options)):
        if is_code_like(before) and before != after:
            errors.append(f"option {index} is code or numeric and must stay unchanged")
    correct_hedges = phrases_in(new_options[correct], HEDGES)
    correct_absolutes = phrases_in(new_options[correct], ABSOLUTES)
    for index, (before, after) in enumerate(zip(old_options, new_options)):
        if index == correct:
            continue
        added_hedges = phrases_in(after, HEDGES) - phrases_in(before, HEDGES) - correct_hedges
        if added_hedges:
            errors.append(f"option {index} adds filler {sorted(added_hedges)} that the correct option lacks")
        added_absolutes = phrases_in(after, ABSOLUTES) - phrases_in(before, ABSOLUTES) - correct_absolutes
        if added_absolutes:
            errors.append(f"option {index} adds absolute {sorted(added_absolutes)} that the correct option lacks")
    explanation = row.get("explanation")
    if explanation is not None and (not isinstance(explanation, str) or not explanation.strip()):
        errors.append("explanation must be a non-empty string when given")
    candidate = dict(old, options=new_options)
    result = evaluate(candidate)
    if result["status"] == "error":
        errors.extend(result["errors"])
    elif result["status"] == "flagged":
        others = [length for i, length in enumerate(result["lengths"]) if i != correct]
        errors.append(f"still length-biased: correct {result['lengths'][correct]} chars, others {others}")
    return errors


def phase_of(path):
    parts = str(path).split("/")
    if len(parts) == 4 and parts[0] == "phases" and parts[3] == "quiz.json" and ".." not in parts:
        return parts[1]
    return None


def apply_rows(rows, phase, write=True):
    by_path = {}
    problems = []
    for number, row in enumerate(rows, 1):
        path = row.get("path")
        if phase_of(path) != phase:
            problems.append(f"line {number}: {path!r} is not a quiz.json in phase {phase}")
            continue
        by_path.setdefault(path, []).append((number, row))
    pending = []
    changed = 0
    for path, items in sorted(by_path.items()):
        if not os.path.isfile(path):
            problems.extend(f"line {n}: no quiz file {path}" for n, _ in items)
            continue
        with open(path, encoding="utf-8") as handle:
            raw = handle.read()
        data = json.loads(raw)
        questions = iter_questions(data)
        for number, row in items:
            index = row.get("index")
            if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(questions):
                problems.append(f"line {number}: {path} has no question {index!r}")
                continue
            old = questions[index]
            if row.get("key") != question_key(path, old.get("question", "")):
                problems.append(f"line {number}: {path} [q{index}] key does not match the question text; export again")
                continue
            errors = validate(old, row)
            if errors:
                problems.extend(f"line {number}: {path} [q{index}] {e}" for e in errors)
                continue
            old["options"] = list(row["options"])
            if row.get("explanation") is not None:
                old["explanation"] = row["explanation"]
            changed += 1
        pending.append((path, serialize(data, '"options": [\n' not in raw)))
    if write and not problems:
        for path, text in pending:
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(text)
    return changed, problems


def read_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                rows.append(json.loads(line))
    return rows


def main(argv=None):
    parser = argparse.ArgumentParser(description="Export length-biased quiz questions and apply reviewed rewrites.")
    sub = parser.add_subparsers(dest="command", required=True)
    export = sub.add_parser("export", help="write flagged questions as JSONL, one file per phase")
    export.add_argument("--out-dir", required=True, help="directory for <phase>.jsonl files; keep it outside the repo")
    export.add_argument("--phase", help="export only this phase, such as 00-setup-and-tooling")
    export.add_argument("--glob", default=QUIZ_GLOB)
    apply = sub.add_parser("apply", help="validate one phase's reviewed JSONL and write it into that phase's quiz.json files")
    apply.add_argument("--phase", required=True)
    apply.add_argument("jsonl")
    apply.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)

    if args.command == "export":
        by_phase = {}
        for row in export_rows(args.phase, args.glob):
            by_phase.setdefault(row["path"].split("/")[1], []).append(row)
        os.makedirs(args.out_dir, exist_ok=True)
        for phase, rows in sorted(by_phase.items()):
            target = os.path.join(args.out_dir, f"{phase}.jsonl")
            with open(target, "w", encoding="utf-8") as handle:
                handle.write("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows))
            print(f"{len(rows):4} {target}")
        return 0

    changed, problems = apply_rows(read_jsonl(args.jsonl), args.phase, write=not args.dry_run)
    for problem in problems:
        print(problem, file=sys.stderr)
    if problems:
        print(f"nothing written: {len(problems)} problem(s) in {args.jsonl}")
        return 1
    verb = "would update" if args.dry_run else "updated"
    print(f"{verb} {changed} question(s) in {args.phase}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
