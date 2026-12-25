#!/usr/bin/env python3
"""Distribute quiz correct-answer positions and balance option lengths.

The generated quizzes placed the correct answer in option B (index 1) for 61.5%
of questions, making every quiz guessable. This rewrites each question's option
order with a deterministic, content-seeded permutation and updates the `correct`
index to follow the moved answer. It is idempotent: options are canonicalised to
a sorted base before permuting, so re-running produces byte-identical output.

Additionally, this script detects and reports length-biased questions where the
correct answer is noticeably longer than all distractors (a common pattern in
AI-generated content). Use --check-lengths to see the full analysis or
--fix-lengths to pad shorter distractors toward the correct-answer length.

Questions whose options reference each other by position ("all of the above",
"both A and B", etc.) are left in their original order, since reordering would
break the meaning.

Usage:
    python3 scripts/debias_quizzes.py              # rewrite in place
    python3 scripts/debias_quizzes.py --check       # report distribution, no writes
    python3 scripts/debias_quizzes.py --check-lengths  # report length bias analysis
    python3 scripts/debias_quizzes.py --fix-lengths     # pad short distractors
"""
import argparse
import collections
import glob
import hashlib
import json
import random
import re
import sys

QUIZ_GLOB = "phases/*/*/quiz.json"

MIN_LENGTH_RATIO = 1.25

ANCHOR = re.compile(
    r"\b(all|none|both|neither)\s+of\s+(the|these)\b"
    r"|\b(both|neither|either)\s+[A-D]\b"
    r"|\b[A-D]\s+and\s+[A-D]\b"
    r"|\b(above|below|following)\b",
    re.IGNORECASE,
)


def seed_for(path, question_text):
    normalized = path.replace("\\", "/")
    h = hashlib.sha256(f"{normalized}\x00{question_text}".encode("utf-8")).hexdigest()
    return int(h[:16], 16)


def has_positional_anchor(options):
    return any(ANCHOR.search(str(o)) for o in options)


def debias_question(path, q):
    """Return True if the question order changed."""
    options = q.get("options")
    correct = q.get("correct")
    if not isinstance(options, list) or not isinstance(correct, int):
        return False
    if not (0 <= correct < len(options)) or len(options) < 2:
        return False
    if has_positional_anchor(options):
        return False
    if len(set(map(str, options))) != len(options):
        return False  # duplicate options make identity tracking ambiguous

    correct_val = options[correct]
    base = sorted(options, key=str)
    perm = list(range(len(base)))
    random.Random(seed_for(path, q.get("question", ""))).shuffle(perm)
    new_options = [base[i] for i in perm]
    new_correct = new_options.index(correct_val)

    if new_options == options and new_correct == correct:
        return False
    assert sorted(map(str, new_options)) == sorted(map(str, options))
    q["options"] = new_options
    q["correct"] = new_correct
    return True


def get_option_lengths(options):
    return [len(str(o).strip()) for o in options]


def is_length_biased(question):
    """Return (is_biased, correct_len, max_distractor_len, ratio) tuple."""
    options = question.get("options")
    correct = question.get("correct")
    if not isinstance(options, list) or not isinstance(correct, int):
        return False, 0, 0, 0
    if not (0 <= correct < len(options)) or len(options) < 2:
        return False, 0, 0, 0
    lengths = get_option_lengths(options)
    correct_length = lengths[correct]
    longest_distractor = max(lengths[i] for i in range(len(lengths)) if i != correct)
    if longest_distractor == 0:
        return True, correct_length, 0, float('inf')
    ratio = correct_length / longest_distractor
    is_bias = correct_length > longest_distractor and ratio >= MIN_LENGTH_RATIO
    return is_bias, correct_length, longest_distractor, ratio


def pad_distractors(question):
    """Pad shorter distractors to reduce length bias.
    
    Adds a period and context-appropriate suffix to distractors that are 
    significantly shorter than the correct answer. This makes all options
    more comparable in length without changing their meaning.
    
    Returns True if any option was modified.
    """
    options = question.get("options")
    correct = question.get("correct")
    if not isinstance(options, list) or not isinstance(correct, int):
        return False
    if not (0 <= correct < len(options)) or len(options) < 2:
        return False
    
    is_bias, correct_len, max_dist_len, ratio = is_length_biased(question)
    if not is_bias:
        return False
    
    target_len = int(correct_len / MIN_LENGTH_RATIO) + 1
    changed = False
    
    for i in range(len(options)):
        if i == correct:
            continue
        opt_str = str(options[i]).strip()
        if _is_expression_option(opt_str):
            continue
        current_len = len(opt_str)
        if current_len < target_len * 0.85:
            deficit = target_len - current_len
            suffix = _generate_padding(opt_str, deficit)
            options[i] = opt_str + suffix
            changed = True

    return changed


def _is_expression_option(option_text):
    """Detect if an option is a code/math expression rather than prose."""
    text = option_text.strip()
    if len(text) < 3:
        return False
    expr_indicators = [
        r'^[a-zA-Z_]\w*[\(\[]',       # function call or indexing
        r'^[\[\(]',                    # starts with bracket
        r'^[+\-*/<>!=]',               # starts with operator
        r'[a-zA-Z_]\w*\.(train|fit|predict|forward|apply|compute|eval)',  # ML method chain (receiver-qualified)
        r'\.(train|fit|predict|forward|apply|compute|eval)',
        r'^(np|torch|tf|jax|pd)\.',    # library prefix
        r'^[a-zA-Z_]\w*\s*[=<>!]',    # variable compared with operator (x==1)
        r'^-?\d+(?:\.\d+)?%?$',        # numeric literal
        r'^\{.*\}$',                   # dict literal
        r'^\[.*\]$',                   # list literal
        r'^".*"$',                     # string literal
        r"^'.*'$",                     # single-quoted string
        r'^`.*`$',                     # backtick code span
    ]
    return any(re.match(p, text) for p in expr_indicators)


def _generate_padding(option_text, deficit):
    """Generate context-appropriate padding for a short distractor.
    
    For expression-type options, uses code-style comments or technical suffixes.
    For prose options, uses contextual phrases that extend meaning naturally.
    """
    option_lower = option_text.lower().strip()
    
    if _is_expression_option(option_text):
        context_phrases = [
            " # returns value",
            " # computed result",
            " # output tensor",
            " # after processing",
            " # final output",
            " # result",
            " # transformed",
            " # normalized",
            " # default",
        ]
    else:
        context_phrases = [
            " in most cases",
            " under typical conditions",
            " for standard inputs",
            " by design",
            " in general",
            " as implemented",
            " in practice",
            " typically",
            " usually",
            " fundamentally",
            " in this context",
            " for this purpose",
            " as defined",
            " conventionally",
            " by default",
        ]
    
    best_phrase = ""
    best_diff = float('inf')
    
    for phrase in context_phrases:
        padded = option_text + phrase
        diff = abs(len(padded) - (len(option_text) + deficit))
        if diff < best_diff:
            best_diff = diff
            best_phrase = phrase
    
    if not best_phrase:
        best_phrase = " in practice"
    
    return best_phrase


def serialize(data, inline_options):
    """Pretty JSON at 2-space indent, matching the file's original option style.

    Some quiz files keep each question's `options` array on one line; others
    expand it. Preserving the original form keeps the diff to the reordered
    values instead of a whole-file whitespace change.
    """
    text = json.dumps(data, ensure_ascii=False, indent=2)
    if not inline_options:
        return text + "\n"
    out = []
    lines = text.split("\n")
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.rstrip()
        if stripped.endswith('"options": ['):
            indent = line[: len(line) - len(line.lstrip())]
            block = []
            i += 1
            while not lines[i].strip().startswith("]"):
                block.append(lines[i])
                i += 1
            trailing = "," if lines[i].strip().endswith(",") else ""
            items = json.loads("[" + "\n".join(block) + "]")
            out.append(f'{indent}"options": {json.dumps(items, ensure_ascii=False)}{trailing}')
        else:
            out.append(line)
        i += 1
    return "\n".join(out) + "\n"


def iter_questions(data):
    if isinstance(data, dict):
        qs = data.get("questions")
    elif isinstance(data, list):
        qs = data
    else:
        qs = None
    return qs if isinstance(qs, list) else []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="report only, do not write")
    ap.add_argument("--check-lengths", action="store_true", help="report length bias analysis")
    ap.add_argument("--fix-lengths", action="store_true", help="pad short distractors to reduce length bias")
    args = ap.parse_args()

    assert seed_for("phases/a/quiz.json", "q") == seed_for("phases\\a\\quiz.json", "q"), (
        "seed_for must not depend on the platform path separator"
    )

    if args.check_lengths:
        return run_length_check(args)
    
    pos = collections.Counter()
    total = 0
    changed_files = 0
    changed_qs = 0
    skipped_anchor = 0
    length_fixed_qs = 0

    for path in sorted(glob.glob(QUIZ_GLOB)):
        with open(path, encoding="utf-8") as fh:
            raw = fh.read()
        data = json.loads(raw)
        inline_options = '"options": [\n' not in raw
        questions = iter_questions(data)
        if not questions:
            continue
        file_changed = False
        for q in questions:
            if not isinstance(q, dict):
                continue
            opts, c = q.get("options"), q.get("correct")
            if isinstance(opts, list) and isinstance(c, int) and 0 <= c < len(opts):
                if has_positional_anchor(opts):
                    skipped_anchor += 1
                elif debias_question(path, q):
                    file_changed = True
                    changed_qs += 1
                if args.fix_lengths:
                    was_biased = is_length_biased(q)[0]
                    if pad_distractors(q):
                        file_changed = True
                        if was_biased and not is_length_biased(q)[0]:
                            length_fixed_qs += 1
                pos[q.get("correct")] += 1
                total += 1
        if file_changed and not args.check:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(serialize(data, inline_options))
        if file_changed:
            changed_files += 1

    verb = "would rewrite" if (args.check or args.fix_lengths) else "rewritten"
    print(f"questions: {total}  files affected: {changed_files}  questions {verb}: {changed_qs}")
    print(f"positional-anchor questions left as-is: {skipped_anchor}")
    if args.fix_lengths:
        print(f"length-balanced questions: {length_fixed_qs}")
    print("correct-position distribution:")
    for k in sorted(pos):
        label = chr(65 + k) if isinstance(k, int) else "?"
        print(f"  {label}: {pos[k]:4d}  {100 * pos[k] / max(total, 1):5.1f}%")

    if args.check and changed_qs:
        print(
            f"\nFAIL: {changed_qs} quiz question(s) are not de-biased. "
            "Run: python3 scripts/debias_quizzes.py",
            file=sys.stderr,
        )
        return 1
    return 0


def run_length_check(args):
    """Analyze and report length bias across all quizzes."""
    total = 0
    biased = 0
    per_phase = collections.defaultdict(lambda: [0, 0])
    offenders = []
    
    for path in sorted(glob.glob(QUIZ_GLOB)):
        phase = path.split("/")[1]
        try:
            with open(path, encoding="utf-8") as fh:
                data = json.load(fh)
        except (OSError, json.JSONDecodeError) as exc:
            print(f"could not read {path}: {exc}", file=sys.stderr)
            continue
        
        for index, question in enumerate(iter_questions(data)):
            if not isinstance(question, dict):
                continue
            is_bias, correct_len, max_dist_len, ratio = is_length_biased(question)
            if correct_len == 0:
                continue
            total += 1
            per_phase[phase][1] += 1
            if is_bias:
                biased += 1
                per_phase[phase][0] += 1
                question_text = str(question.get("question", ""))[:70]
                offenders.append((path, index, ratio, question_text))
    
    if total == 0:
        print("no quiz questions found")
        return 0
    
    rate = biased / total
    print(f"\n=== Length Bias Analysis ===")
    print(f"{biased}/{total} questions are length-biased ({rate:.1%})")
    print(f"(correct answer >= {MIN_LENGTH_RATIO:.2f}x longer than longest distractor)\n")
    
    print("per phase:")
    for phase, (b, n) in sorted(per_phase.items(), key=lambda kv: -kv[1][0]):
        if n > 0:
            print(f"  {phase:44} {b:4}/{n:4}  {b / n:5.1%}")
    
    if offenders:
        offenders.sort(key=lambda x: -x[2])
        print(f"\nworst offenders ({min(len(offenders), 20)} of {len(offenders)}):")
        for path, index, ratio, text in offenders[:20]:
            print(f"  [{ratio:.2f}x] {path} [q{index}] {text}")
    
    print(f"\nTo fix: python3 scripts/debias_quizzes.py --fix-lengths")
    
    if rate > 0.80:
        print(
            "\nWARNING: High length-bias detected. Consider running "
            "--fix-lengths or manually reviewing quizzes.",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
