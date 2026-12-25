#!/usr/bin/env python3
"""Issue forms, the issue chooser config, pull request templates and the links that open them."""

from __future__ import annotations

import json
import re
import subprocess
import sys
import unittest
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
GITHUB_DIR = ROOT / ".github"
FORMS_DIR = GITHUB_DIR / "ISSUE_TEMPLATE"
PR_DEFAULT = GITHUB_DIR / "PULL_REQUEST_TEMPLATE.md"
PR_DIR = GITHUB_DIR / "PULL_REQUEST_TEMPLATE"
PR_TEMPLATES = ("lesson.md", "data-submission.md", "site.md", "translation.md")
PR_MAX_LINES = 30
REPO_BLOB = "https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/"
TEMPLATE_LINK = re.compile(r"issues/new\?template=([^\s\"'<>)&#]+)((?:&(?:amp;)?[^\s\"'<>)#]*)?)")
BLOB_LINK = re.compile(re.escape(REPO_BLOB) + r"([^\s\"'<>)#?]+)")
LINK_SUFFIXES = {".html", ".js", ".mjs", ".md", ".yml", ".yaml", ".json", ".py"}

FORM_KEYS = {"name", "description", "title", "labels", "assignees", "projects", "type", "body"}
FORM_REQUIRED = ("name", "description", "body")
ELEMENT_KEYS = {"type", "id", "attributes", "validations"}
ID = re.compile(r"^[A-Za-z0-9_-]+$")
ATTRIBUTES = {
    "markdown": {"value"},
    "textarea": {"label", "description", "placeholder", "value", "render"},
    "input": {"label", "description", "placeholder", "value"},
    "dropdown": {"label", "description", "multiple", "options", "default"},
    "checkboxes": {"label", "description", "options"},
    "upload": {"label", "description"},
}
VALIDATIONS = {
    "markdown": set(),
    "textarea": {"required", "min_length"},
    "input": {"required", "min_length"},
    "dropdown": {"required"},
    "checkboxes": {"required"},
    "upload": {"required", "accept"},
}
CHECKBOX_OPTION_KEYS = {"label", "required"}
CONFIG_KEYS = {"blank_issues_enabled", "contact_links"}
CONTACT_KEYS = {"name", "url", "about"}
WAIVABLE = {"labels", "required_checkbox", "searched_checkbox"}
WAIVERS = {
    "free-credits.yml": {"labels", "searched_checkbox"},
    "free-credits-report.yml": {"labels", "required_checkbox", "searched_checkbox"},
}
SEARCHED = re.compile(r"\bsearched\b", re.I)


class YamlError(ValueError):
    pass


def _quote_end(text: str, start: int) -> int:
    quote = text[start]
    index = start + 1
    while index < len(text):
        char = text[index]
        if quote == '"' and char == "\\":
            index += 2
            continue
        if char == quote:
            if quote == "'" and text[index + 1 : index + 2] == "'":
                index += 2
                continue
            return index + 1
        index += 1
    return -1


def _strip_comment(text: str) -> str:
    index = 0
    while index < len(text):
        char = text[index]
        if char in "\"'" and (index == 0 or text[index - 1] in " [,"):
            end = _quote_end(text, index)
            if end < 0:
                return text
            index = end
            continue
        if char == "#" and (index == 0 or text[index - 1] == " "):
            return text[:index].rstrip()
        index += 1
    return text


def _split_flow(inner: str, where: str) -> list[str]:
    parts, start, index = [], 0, 0
    while index < len(inner):
        char = inner[index]
        if char in "\"'":
            end = _quote_end(inner, index)
            if end < 0:
                raise YamlError(f"{where}: unclosed quote in a flow list")
            index = end
            continue
        if char == ",":
            parts.append(inner[start:index].strip())
            start = index + 1
        index += 1
    if inner[start:].strip():
        parts.append(inner[start:].strip())
    return parts


def scalar(text: str, where: str):
    text = text.strip()
    if text.startswith('"'):
        if not text.endswith('"') or len(text) < 2:
            raise YamlError(f"{where}: unclosed double quote")
        try:
            return json.loads(text)
        except json.JSONDecodeError as error:
            raise YamlError(f"{where}: bad double-quoted string: {error}") from error
    if text.startswith("'"):
        if not text.endswith("'") or len(text) < 2:
            raise YamlError(f"{where}: unclosed single quote")
        inner = text[1:-1]
        if "'" in inner.replace("''", ""):
            raise YamlError(f"{where}: an apostrophe inside single quotes must be doubled")
        return inner.replace("''", "'")
    if text.startswith("["):
        if not text.endswith("]"):
            raise YamlError(f"{where}: a flow list must end with ]")
        return [scalar(part, where) for part in _split_flow(text[1:-1], where)]
    if text and text[0] in "{&*!%@`|>":
        raise YamlError(f"{where}: quote the value {text!r}")
    if re.search(r":(\s|$)", text):
        raise YamlError(f"{where}: quote the value {text!r}, it holds ': '")
    if text in ("true", "True"):
        return True
    if text in ("false", "False"):
        return False
    if text in ("", "~", "null"):
        return None
    if re.fullmatch(r"-?\d+", text):
        return int(text)
    return text


class Lines:
    def __init__(self, text: str, name: str):
        self.name = name
        self.raw = text.replace("\r\n", "\n").split("\n")
        self.index = 0
        self._skip()

    def _skip(self):
        while self.index < len(self.raw) and (not self.raw[self.index].strip() or self.raw[self.index].lstrip().startswith("#")):
            self.index += 1

    def done(self) -> bool:
        return self.index >= len(self.raw)

    def peek(self) -> tuple[int, str]:
        line = self.raw[self.index]
        if "\t" in line[: len(line) - len(line.lstrip())]:
            raise YamlError(f"{self.where()}: indent with spaces, not tabs")
        return len(line) - len(line.lstrip(" ")), line.strip()

    def where(self) -> str:
        return f"{self.name}:{self.index + 1}"

    def advance(self):
        self.index += 1
        self._skip()

    def block_scalar(self, parent: int, style: str) -> str:
        if style not in ("|", "|-"):
            raise YamlError(f"{self.where()}: only | and |- block scalars are supported")
        self.index += 1
        collected: list[str] = []
        indent = None
        while self.index < len(self.raw):
            line = self.raw[self.index]
            if line.strip():
                width = len(line) - len(line.lstrip(" "))
                if width <= parent:
                    break
                if indent is None:
                    indent = width
                if width < indent:
                    raise YamlError(f"{self.where()}: block scalar line is indented less than its first line")
                collected.append(line[indent:])
            else:
                collected.append("")
            self.index += 1
        while collected and not collected[-1]:
            collected.pop()
        self._skip()
        text = "\n".join(collected)
        return text if style == "|-" else text + "\n"


def parse_yaml(text: str, name: str = "<yaml>"):
    lines = Lines(text, name)
    if lines.done():
        return None
    indent, _ = lines.peek()
    value = _block(lines, indent)
    if not lines.done():
        raise YamlError(f"{lines.where()}: unexpected indentation")
    return value


def _is_item(text: str) -> bool:
    return text == "-" or text.startswith("- ")


def _block(lines: Lines, indent: int):
    _, text = lines.peek()
    return _list(lines, indent) if _is_item(text) else _map(lines, indent)


def _value(lines: Lines, key_indent: int, rest: str, where: str):
    rest = _strip_comment(rest).strip()
    if rest in ("|", "|-", ">", ">-"):
        return lines.block_scalar(key_indent, rest)
    lines.advance()
    if rest:
        return scalar(rest, where)
    if lines.done():
        return None
    indent, text = lines.peek()
    if indent > key_indent or (indent == key_indent and _is_item(text)):
        return _block(lines, indent)
    return None


def _map(lines: Lines, indent: int) -> dict:
    out: dict = {}
    while not lines.done():
        current, text = lines.peek()
        if current != indent or _is_item(text):
            break
        match = re.match(r"^([A-Za-z_][\w-]*):(?:\s+(.*))?$", text)
        if not match:
            raise YamlError(f"{lines.where()}: expected 'key: value', got {text!r}")
        key = match.group(1)
        if key in out:
            raise YamlError(f"{lines.where()}: duplicate key {key}")
        out[key] = _value(lines, indent, match.group(2) or "", lines.where())
    return out


def _list(lines: Lines, indent: int) -> list:
    out: list = []
    while not lines.done():
        current, text = lines.peek()
        if current != indent or not _is_item(text):
            break
        rest = text[1:].strip()
        if re.match(r"^[A-Za-z_][\w-]*:(\s|$)", rest):
            offset = current + 2
            lines.raw[lines.index] = " " * offset + rest
            out.append(_map(lines, offset))
        elif rest:
            where = lines.where()
            lines.advance()
            out.append(scalar(_strip_comment(rest), where))
        else:
            lines.advance()
            child, _ = lines.peek()
            out.append(_block(lines, child))
    return out


def form_files() -> list[Path]:
    return sorted(path for path in FORMS_DIR.iterdir() if path.suffix in (".yml", ".yaml") and path.stem != "config")


def pr_template_files() -> list[Path]:
    return [PR_DEFAULT] + [PR_DIR / name for name in PR_TEMPLATES]


def load(path: Path):
    return parse_yaml(path.read_text(encoding="utf-8"), str(path.relative_to(ROOT)))


def nonempty_string(value) -> bool:
    return isinstance(value, str) and bool(value.strip())


def element_problems(element, where: str) -> list[str]:
    if not isinstance(element, dict):
        return [f"{where}: an element must be a map"]
    problems = [f"{where}: unknown key {key}" for key in sorted(set(element) - ELEMENT_KEYS)]
    kind = element.get("type")
    if kind not in ATTRIBUTES:
        return problems + [f"{where}: type must be one of {', '.join(sorted(ATTRIBUTES))}, got {kind!r}"]
    attributes = element.get("attributes")
    if not isinstance(attributes, dict):
        return problems + [f"{where}: attributes must be a map"]
    problems += [f"{where}: {kind} has no attribute {key}" for key in sorted(set(attributes) - ATTRIBUTES[kind])]
    validations = element.get("validations") or {}
    if not isinstance(validations, dict):
        problems.append(f"{where}: validations must be a map")
        validations = {}
    problems += [f"{where}: {kind} has no validation {key}" for key in sorted(set(validations) - VALIDATIONS[kind])]
    if "required" in validations and not isinstance(validations["required"], bool):
        problems.append(f"{where}: validations.required must be true or false")
    if "min_length" in validations and not (isinstance(validations["min_length"], int) and validations["min_length"] >= 0):
        problems.append(f"{where}: validations.min_length must be a non-negative integer")
    if kind == "markdown":
        if "id" in element:
            problems.append(f"{where}: a markdown element takes no id")
        if not nonempty_string(attributes.get("value")):
            problems.append(f"{where}: markdown needs attributes.value")
        return problems
    if "id" in element and not (isinstance(element["id"], str) and ID.match(element["id"])):
        problems.append(f"{where}: id may hold only letters, digits, - and _")
    if not nonempty_string(attributes.get("label")):
        problems.append(f"{where}: {kind} needs attributes.label")
    for key in ("description", "placeholder", "value", "render"):
        if key in attributes and not isinstance(attributes[key], str):
            problems.append(f"{where}: attributes.{key} must be a string")
    if kind == "dropdown":
        problems += dropdown_problems(attributes, where)
    if kind == "checkboxes":
        problems += checkbox_problems(attributes, where)
    return problems


def dropdown_problems(attributes: dict, where: str) -> list[str]:
    options = attributes.get("options")
    if not isinstance(options, list) or not options:
        return [f"{where}: dropdown options must be a non-empty list"]
    problems = []
    if not all(nonempty_string(option) for option in options):
        problems.append(f"{where}: every dropdown option must be a non-empty string")
    elif len(set(options)) != len(options):
        problems.append(f"{where}: dropdown options must be distinct")
    if "multiple" in attributes and not isinstance(attributes["multiple"], bool):
        problems.append(f"{where}: multiple must be true or false")
    if "default" in attributes:
        default = attributes["default"]
        if not (isinstance(default, int) and not isinstance(default, bool) and 0 <= default < len(options)):
            problems.append(f"{where}: default must index an option")
        if any(str(option).strip().lower() in ("none", "n/a") for option in options):
            problems.append(f"{where}: a dropdown with a default cannot offer None or n/a")
    return problems


def checkbox_problems(attributes: dict, where: str) -> list[str]:
    options = attributes.get("options")
    if not isinstance(options, list) or not options:
        return [f"{where}: checkbox options must be a non-empty list"]
    problems = []
    for index, option in enumerate(options):
        spot = f"{where}.options[{index}]"
        if not isinstance(option, dict):
            problems.append(f"{spot}: must be a map with a label")
            continue
        problems += [f"{spot}: unknown key {key}" for key in sorted(set(option) - CHECKBOX_OPTION_KEYS)]
        if not nonempty_string(option.get("label")):
            problems.append(f"{spot}: needs a label")
        if "required" in option and not isinstance(option["required"], bool):
            problems.append(f"{spot}: required must be true or false")
    return problems


def form_problems(form, name: str) -> list[str]:
    if not isinstance(form, dict):
        return [f"{name}: the form must be a map"]
    problems = [f"{name}: missing top-level key {key}" for key in FORM_REQUIRED if key not in form]
    problems += [f"{name}: unknown top-level key {key}" for key in sorted(set(form) - FORM_KEYS)]
    for key in ("name", "description", "title"):
        if key in form and not nonempty_string(form[key]):
            problems.append(f"{name}: {key} must be a non-empty string")
    labels = form.get("labels", [])
    if not (isinstance(labels, str) or (isinstance(labels, list) and all(nonempty_string(label) for label in labels))):
        problems.append(f"{name}: labels must be a list of names")
    body = form.get("body")
    if not isinstance(body, list) or not body:
        return problems + [f"{name}: body must be a non-empty list"]
    ids, field_labels = set(), set()
    for index, element in enumerate(body):
        where = f"{name}: body[{index}]"
        problems += element_problems(element, where)
        if not isinstance(element, dict):
            continue
        if "id" in element:
            if element["id"] in ids:
                problems.append(f"{where}: duplicate id {element['id']}")
            ids.add(element["id"])
        attributes = element.get("attributes")
        label = attributes.get("label") if isinstance(attributes, dict) else None
        if element.get("type") != "markdown" and isinstance(label, str):
            if label in field_labels:
                problems.append(f"{where}: duplicate label {label!r}")
            field_labels.add(label)
    if all(isinstance(element, dict) and element.get("type") == "markdown" for element in body):
        problems.append(f"{name}: body needs at least one field that is not markdown")
    return problems


def tracked_text_files() -> list[Path]:
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, check=True, capture_output=True).stdout.decode()
    return [ROOT / path for path in out.split("\0") if path and Path(path).suffix in LINK_SUFFIXES and (ROOT / path).is_file()]


def template_links() -> list[tuple[str, str, str]]:
    found = []
    for path in tracked_text_files():
        text = path.read_text(encoding="utf-8", errors="replace")
        if "issues/new?template=" not in text:
            continue
        for match in TEMPLATE_LINK.finditer(text):
            found.append((str(path.relative_to(ROOT)), match.group(1), match.group(2)))
    return found


class YamlSubset(unittest.TestCase):
    def test_maps_lists_and_block_scalars(self):
        text = 'a: 1\nb: "x: y"\nc: [one, "two"]\nd:\n  - k: v\n    n: true\n  - plain\ne: |\n  line one\n\n  line two\nf: z # note\n'
        self.assertEqual(parse_yaml(text), {"a": 1, "b": "x: y", "c": ["one", "two"], "d": [{"k": "v", "n": True}, "plain"], "e": "line one\n\nline two\n", "f": "z"})

    def test_quotes_and_comments_match_a_yaml_parser(self):
        text = "a: 'it''s # here'\nb: 'it''s' # note\nc: \"say \\\"hi\\\" # x\"\ndescription: Report # note\ne: ['x''y', \"z\"]\nf: ''\ng: '#'\n"
        self.assertEqual(parse_yaml(text), {"a": "it's # here", "b": "it's", "c": 'say "hi" # x', "description": "Report", "e": ["x'y", "z"], "f": "", "g": "#"})

    def test_rejects_an_undoubled_apostrophe(self):
        for text in ("a: 'it's'\n", "a: 'x' 'y'\n"):
            with self.assertRaises(YamlError, msg=text):
                parse_yaml(text)

    def test_list_at_key_indent(self):
        self.assertEqual(parse_yaml("body:\n- type: input\n  id: x\n"), {"body": [{"type": "input", "id": "x"}]})

    def test_rejects_what_it_cannot_read(self):
        for text in ("a: b: c\n", "a: 1\na: 2\n", "a:\n  - x\n   y: 2\n", 'a: "open\n', "a: >\n  folded\n"):
            with self.assertRaises(YamlError, msg=text):
                parse_yaml(text)


class SchemaRules(unittest.TestCase):
    def test_valid_form_passes(self):
        form = {"name": "X", "description": "Y", "body": [{"type": "markdown", "attributes": {"value": "hi"}}, {"type": "input", "id": "a", "attributes": {"label": "A"}, "validations": {"required": True}}]}
        self.assertEqual(form_problems(form, "x"), [])

    def test_broken_forms_fail(self):
        cases = [
            {"name": "X", "body": [{"type": "input", "attributes": {"label": "A"}}]},
            {"name": "X", "description": "Y", "body": [{"type": "markdown", "attributes": {"value": "only"}}]},
            {"name": "X", "description": "Y", "body": [{"type": "select", "attributes": {"label": "A"}}]},
            {"name": "X", "description": "Y", "body": [{"type": "input", "id": "a b", "attributes": {"label": "A"}}]},
            {"name": "X", "description": "Y", "body": [{"type": "input", "id": "a", "attributes": {"label": "A"}}, {"type": "textarea", "id": "a", "attributes": {"label": "B"}}]},
            {"name": "X", "description": "Y", "body": [{"type": "dropdown", "attributes": {"label": "A", "options": ["x", "x"]}}]},
            {"name": "X", "description": "Y", "body": [{"type": "dropdown", "attributes": {"label": "A", "options": ["x", "None"], "default": 0}}]},
            {"name": "X", "description": "Y", "body": [{"type": "checkboxes", "attributes": {"label": "A", "options": [{"text": "x"}]}}]},
            {"name": "X", "description": "Y", "body": [{"type": "input", "attributes": {"label": "A"}, "validations": {"accept": ".png"}}]},
            {"name": "X", "description": "Y", "body": [{"type": "markdown", "id": "m", "attributes": {"value": "x"}}, {"type": "input", "attributes": {"label": "A"}}]},
        ]
        for form in cases:
            self.assertTrue(form_problems(form, "x"), form)


class IssueForms(unittest.TestCase):
    def setUp(self):
        self.forms = {path.name: load(path) for path in form_files()}

    def test_forms_exist_and_follow_the_schema(self):
        self.assertGreaterEqual(len(self.forms), 13)
        problems = [problem for name, form in self.forms.items() for problem in form_problems(form, name)]
        self.assertEqual(problems, [])

    def test_no_legacy_markdown_templates(self):
        self.assertEqual(sorted(path.name for path in FORMS_DIR.glob("*.md")), [])

    def test_names_are_unique(self):
        names = [form["name"] for form in self.forms.values()]
        self.assertEqual(len(names), len(set(names)))

    def test_every_form_has_a_title_labels_and_required_checkboxes(self):
        for name, form in self.forms.items():
            waived = WAIVERS.get(name, set())
            required = [option["label"] for element in form["body"] if element["type"] == "checkboxes" for option in element["attributes"]["options"] if option.get("required")]
            self.assertTrue(nonempty_string(form.get("title")), name)
            if "labels" not in waived:
                self.assertTrue(form.get("labels"), name)
            if "required_checkbox" not in waived:
                self.assertTrue(required, name)
            if "searched_checkbox" not in waived:
                self.assertTrue(any(SEARCHED.search(label) for label in required), f"{name}: needs a required 'I searched' checkbox")

    def test_required_text_fields_start_empty(self):
        prefilled = [f"{name}: {element.get('id')}" for name, form in self.forms.items() for element in form["body"] if element["type"] in ("input", "textarea") and (element.get("validations") or {}).get("required") and element["attributes"].get("value")]
        self.assertEqual(prefilled, [])

    def test_waivers_name_known_rules(self):
        self.assertEqual(set().union(*WAIVERS.values()) - WAIVABLE, set())

    def test_landscape_categories_match_the_data(self):
        categories = [entry["name"] for entry in json.loads((ROOT / "landscape" / "categories.json").read_text(encoding="utf-8"))]
        element = next(item for item in self.forms["landscape_tool.yml"]["body"] if item.get("id") == "category")
        self.assertEqual(element["attributes"]["options"], categories)

    def test_glossary_categories_match_the_terms(self):
        text = (ROOT / "glossary" / "terms.md").read_text(encoding="utf-8")
        used = set(re.findall(r"^- \*\*Category:\*\* (.+?)\s*$", text, re.M))
        element = next(item for item in self.forms["glossary_term.yml"]["body"] if item.get("id") == "category")
        self.assertEqual(set(element["attributes"]["options"]), used)


class ChooserConfig(unittest.TestCase):
    def test_config_keys_and_contact_links(self):
        config = load(FORMS_DIR / "config.yml")
        self.assertEqual(set(config) - CONFIG_KEYS, set())
        self.assertIsInstance(config["blank_issues_enabled"], bool)
        links = config["contact_links"]
        self.assertTrue(links)
        for link in links:
            self.assertEqual(set(link), CONTACT_KEYS, link)
            self.assertTrue(link["url"].startswith("https://"), link)
            self.assertTrue(nonempty_string(link["name"]) and nonempty_string(link["about"]), link)
        self.assertEqual(len({link["name"] for link in links}), len(links))


class PullRequestTemplates(unittest.TestCase):
    def test_templates_exist_and_stay_short(self):
        for path in pr_template_files():
            self.assertTrue(path.is_file(), path)
            self.assertLessEqual(len(path.read_text(encoding="utf-8").splitlines()), PR_MAX_LINES, path)

    def test_default_names_every_focused_template(self):
        text = PR_DEFAULT.read_text(encoding="utf-8")
        for name in PR_TEMPLATES:
            self.assertIn(name, text)


class Links(unittest.TestCase):
    def test_every_template_link_opens_an_existing_form(self):
        links = template_links()
        self.assertTrue(links)
        missing = [f"{where}: {name}" for where, name, _ in links if not (FORMS_DIR / unquote(name)).is_file()]
        self.assertEqual(missing, [])

    def test_prefilled_titles_are_not_empty(self):
        for where, name, rest in template_links():
            query = parse_qs(rest.replace("&amp;", "&").lstrip("&"), keep_blank_values=True)
            if "title" in query:
                self.assertTrue(query["title"][0].strip(), f"{where}: {name}")

    def test_repository_links_in_templates_resolve(self):
        sources = form_files() + [FORMS_DIR / "config.yml"] + pr_template_files()
        broken = []
        for path in sources:
            for target in BLOB_LINK.findall(path.read_text(encoding="utf-8")):
                if not (ROOT / urlsplit(target).path).exists():
                    broken.append(f"{path.relative_to(ROOT)}: {target}")
        self.assertEqual(broken, [])


if __name__ == "__main__":
    sys.exit(0 if unittest.main(exit=False, verbosity=1).result.wasSuccessful() else 1)
