#!/usr/bin/env python3
import argparse
import collections
import glob
import hashlib
import json
import os
import re
import statistics
import sys
import unicodedata

QUIZ_GLOB = "phases/*/*/quiz.json"
BASELINE_PATH = os.path.join("scripts", "quiz_bias_baseline.json")
MIN_MARGIN_CHARS = 10
MIN_MARGIN_RATIO = 0.20

RULE = (
    "flag when the correct option is strictly the longest by visible length and "
    f"beats the next-longest option by at least max({MIN_MARGIN_CHARS} characters, "
    f"{int(MIN_MARGIN_RATIO * 100)}%); questions whose options are all code, "
    "numbers, or formulas are exempt"
)

BACKTICKS = re.compile(r"`+")
STRONG = re.compile(r"(\*\*|__)(?=\S)(.+?)(?<=\S)\1")
EMPHASIS_STAR = re.compile(r"(?<![\w*])\*(?=[^\s*])([^*]+?)(?<=[^\s*])\*(?![\w*])")
EMPHASIS_UNDERSCORE = re.compile(r"(?<![\w_])_(?=[^\s_])([^_]+?)(?<=[^\s_])_(?![\w_])")
WHITESPACE = re.compile(r"\s+")
WHOLE_CODE_SPAN = re.compile(r"`[^`]+`")
PROSE_WORD = re.compile(r"[A-Za-z][a-z]{2,}[,.;:!?]?")
CODE_OR_MATH = re.compile(r"[0-9=+*/^<>()\[\]{}_`%|\\]|\w\.\w")
INF = float("inf")


def visible_text(option):
    text = unicodedata.normalize("NFC", str(option))
    text = STRONG.sub(r"\2", text)
    text = EMPHASIS_STAR.sub(r"\1", text)
    text = EMPHASIS_UNDERSCORE.sub(r"\1", text)
    text = BACKTICKS.sub("", text)
    return WHITESPACE.sub(" ", text).strip()


def visible_length(option):
    return len(visible_text(option))


def is_code_like(option):
    text = WHITESPACE.sub(" ", str(option)).strip()
    if not text:
        return False
    if WHOLE_CODE_SPAN.fullmatch(text):
        return True
    prose = [word for word in text.split(" ") if PROSE_WORD.fullmatch(word)]
    return len(prose) <= 2 and bool(CODE_OR_MATH.search(text))


def normalize_question_text(text):
    return WHITESPACE.sub(" ", unicodedata.normalize("NFC", str(text))).strip()


def question_hash(text):
    return hashlib.sha256(normalize_question_text(text).encode("utf-8")).hexdigest()[:16]


def question_key(path, text):
    return f"{path.replace(os.sep, '/')}#{question_hash(text)}"


def read_fields(question):
    if not isinstance(question, dict):
        return None, None, None, ["question is not an object"]
    if {"question", "options", "correct"} & question.keys():
        return question.get("question"), question.get("options"), question.get("correct"), []
    correct = question.get("answer")
    if isinstance(correct, str) and len(correct.strip()) == 1 and correct.strip().isalpha():
        correct = ord(correct.strip().upper()) - ord("A")
    return question.get("q"), question.get("choices"), correct, []


def data_errors(text, options, correct):
    errors = []
    if not isinstance(text, str) or not text.strip():
        errors.append("question text is missing or empty")
    if not isinstance(options, list):
        errors.append("options is not a list")
        return errors
    if len(options) < 2:
        errors.append(f"needs at least 2 options, has {len(options)}")
    if any(not isinstance(option, str) for option in options):
        errors.append("every option must be a string")
    seen = {}
    for index, option in enumerate(options):
        value = visible_text(option)
        if not value:
            errors.append(f"option {index} is empty")
            continue
        folded = value.casefold()
        if folded in seen:
            errors.append(f"options {seen[folded]} and {index} are duplicates")
        else:
            seen[folded] = index
    if isinstance(correct, bool) or not isinstance(correct, int):
        errors.append(f"correct={correct!r} is not an integer")
    elif not 0 <= correct < len(options):
        errors.append(f"correct={correct} is out of range for {len(options)} options")
    return errors


def other_lengths(lengths, correct):
    return [length for index, length in enumerate(lengths) if index != correct]


def phase_of_path(path):
    return path.split("/")[1]


def evaluate(question):
    text, options, correct, errors = read_fields(question)
    if not errors:
        errors = data_errors(text, options, correct)
    if errors:
        return {"status": "error", "errors": errors, "text": text}
    lengths = [visible_length(option) for option in options]
    correct_length = lengths[correct]
    others = other_lengths(lengths, correct)
    next_longest = max(others)
    result = {
        "status": "ok",
        "text": text,
        "options": options,
        "correct": correct,
        "lengths": lengths,
        "strictly_longest": correct_length > next_longest,
        "ratio": correct_length / (sum(others) / len(others)),
        "option_count": len(options),
    }
    if all(is_code_like(option) for option in options):
        result["status"] = "exempt"
    elif correct_length - next_longest >= max(MIN_MARGIN_CHARS, MIN_MARGIN_RATIO * next_longest):
        result["status"] = "flagged"
    return result


def questions_in(data):
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and isinstance(data.get("questions"), list):
        return data["questions"]
    return None


def scan_questions(path, questions):
    records = []
    for index, question in enumerate(questions):
        result = evaluate(question)
        result["path"] = path
        result["index"] = index
        result["key"] = question_key(path, result.get("text") or "")
        records.append(result)
    seen = {}
    for record in records:
        if record["status"] == "error" or not record.get("text"):
            continue
        if record["key"] in seen:
            record["status"] = "error"
            record["errors"] = [f"same question text as q{seen[record['key']]}"]
        else:
            seen[record["key"]] = record["index"]
    return records


def scan(pattern=QUIZ_GLOB):
    records = []
    file_errors = []
    for path in sorted(glob.glob(pattern)):
        path = path.replace(os.sep, "/")
        try:
            with open(path, encoding="utf-8") as handle:
                data = json.load(handle)
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            file_errors.append((path, str(exc)))
            continue
        questions = questions_in(data)
        if questions is None:
            file_errors.append((path, "no questions list"))
            continue
        records.extend(scan_questions(path, questions))
    return records, file_errors


def load_baseline(path=BASELINE_PATH):
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as handle:
        data = json.load(handle)
    return {entry["key"]: entry for entry in data.get("questions", [])}


def write_baseline(entries, path=BASELINE_PATH):
    payload = {
        "rule": RULE,
        "note": (
            "Length-biased questions that predate the per-question gate. Entries are only "
            "removed, never added: fix a question, then run "
            "python3 scripts/check_quiz_bias.py --update-baseline."
        ),
        "questions": [entries[key] for key in sorted(entries)],
    }
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")


def baseline_entry(record):
    return {"key": record["key"], "question": normalize_question_text(record["text"])[:80]}


def compare(records, baseline):
    flagged = {r["key"]: r for r in records if r["status"] == "flagged"}
    present = {r["key"] for r in records if r["status"] != "error"}
    new = [flagged[key] for key in sorted(flagged) if key not in baseline]
    fixed = sorted(key for key in baseline if key in present and key not in flagged)
    missing = sorted(key for key in baseline if key not in present)
    return new, fixed, missing


def stats(records):
    measured = [r for r in records if r["status"] != "error"]
    gated = [r for r in measured if r["status"] != "exempt"]
    flagged = [r for r in gated if r["status"] == "flagged"]
    longest = [r for r in measured if r["strictly_longest"]]
    return {
        "questions": len(records),
        "measured": len(measured),
        "gated": len(gated),
        "exempt": len(measured) - len(gated),
        "errors": len(records) - len(measured),
        "flagged": len(flagged),
        "flagged_rate": len(flagged) / len(gated) if gated else 0.0,
        "longest": len(longest),
        "longest_rate": len(longest) / len(measured) if measured else 0.0,
        "chance": statistics.mean(1 / r["option_count"] for r in measured) if measured else 0.0,
        "median_ratio": statistics.median(r["ratio"] for r in measured) if measured else 0.0,
    }


def print_stats(summary):
    print(
        f"{summary['flagged']}/{summary['gated']} gated questions are length-biased "
        f"({summary['flagged_rate']:.1%}); {summary['exempt']} code or numeric questions exempt"
    )
    print(
        f"correct option is strictly the longest in {summary['longest']}/{summary['measured']} "
        f"({summary['longest_rate']:.1%}), chance is {summary['chance']:.1%}; median correct to "
        f"mean-distractor length {summary['median_ratio']:.2f}"
    )


def print_report(records):
    per_phase = collections.defaultdict(lambda: [0, 0])
    for record in records:
        if record["status"] in ("ok", "flagged"):
            counts = per_phase[phase_of_path(record["path"])]
            counts[0] += record["status"] == "flagged"
            counts[1] += 1
    print("\nper phase (flagged/gated):")
    for phase, (flagged, total) in sorted(per_phase.items()):
        print(f"  {phase:44} {flagged:4}/{total:4}  {flagged / total:5.1%}")


def describe(record):
    return f"{record['path']} [q{record['index']}] {normalize_question_text(record['text'])[:70]}"


def main(argv=None):
    parser = argparse.ArgumentParser(description="Gate answer-length bias in lesson quizzes. Rule: " + RULE)
    parser.add_argument("--check", action="store_true", help="fail on new flagged questions, stale baseline entries, or bad data")
    parser.add_argument("--report", action="store_true", help="print per-phase counts")
    parser.add_argument("--list", action="store_true", help="print every flagged question")
    parser.add_argument("--update-baseline", action="store_true", help="remove fixed or deleted questions from the baseline")
    parser.add_argument("--seed-baseline", action="store_true", help="rewrite the baseline with every flagged question")
    parser.add_argument("--baseline", default=BASELINE_PATH)
    parser.add_argument("--glob", default=QUIZ_GLOB)
    args = parser.parse_args(argv)

    records, file_errors = scan(args.glob)
    bad = [r for r in records if r["status"] == "error"]
    for path, message in file_errors:
        print(f"could not read {path}: {message}", file=sys.stderr)
    for record in bad:
        print(f"bad quiz data: {record['path']} [q{record['index']}]: {'; '.join(record['errors'])}", file=sys.stderr)
    data_failed = bool(file_errors or bad)

    print_stats(stats(records))
    if args.report:
        print_report(records)
    if args.list:
        for record in records:
            if record["status"] == "flagged":
                print("  " + describe(record))

    baseline = load_baseline(args.baseline)

    if args.seed_baseline:
        entries = {r["key"]: baseline_entry(r) for r in records if r["status"] == "flagged"}
        write_baseline(entries, args.baseline)
        print(f"baseline seeded with {len(entries)} questions: {args.baseline}")
        return 1 if data_failed else 0

    new, fixed, missing = compare(records, baseline)

    if args.update_baseline:
        drop = set(fixed) | set(missing)
        kept = {key: entry for key, entry in baseline.items() if key not in drop}
        write_baseline(kept, args.baseline)
        print(f"baseline: removed {len(drop)}, kept {len(kept)}")
        if new:
            print(f"{len(new)} flagged question(s) are not in the baseline and were not added:", file=sys.stderr)
            for record in new:
                print("  " + describe(record), file=sys.stderr)
            return 1
        return 1 if data_failed else 0

    print(f"baseline: {len(baseline)} grandfathered question(s) in {args.baseline}")
    if not args.check:
        return 0

    failed = data_failed
    if new:
        failed = True
        print(f"\n{len(new)} new or edited question(s) give the answer away by length:", file=sys.stderr)
        for record in new:
            lengths = record["lengths"]
            others = other_lengths(lengths, record["correct"])
            print(f"  {describe(record)}\n    correct: {lengths[record['correct']]} chars, others: {others}", file=sys.stderr)
        print(
            "Shorten the correct option and give the distractors specific, wrong content of "
            "similar length. Rule: " + RULE,
            file=sys.stderr,
        )
    if fixed or missing:
        failed = True
        print(
            f"\nthe baseline lists {len(fixed)} question(s) that now pass and {len(missing)} that "
            "no longer exist. Run: python3 scripts/check_quiz_bias.py --update-baseline",
            file=sys.stderr,
        )
        for key in fixed:
            print(f"  passes now: {key}", file=sys.stderr)
        for key in missing:
            print(f"  gone:       {key}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
