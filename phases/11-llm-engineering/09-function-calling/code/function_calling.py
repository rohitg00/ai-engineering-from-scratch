"""Function calling from scratch: a tool registry, the model-to-tool dispatch
loop, and guarded tool implementations. See docs/en.md for the walkthrough."""

import ast
from collections import ChainMap
import json
import math
import operator
import re
import time


TOOL_REGISTRY = {}


def register_tool(name, description, parameters, function):
    TOOL_REGISTRY[name] = {
        "definition": {
            "type": "function",
            "function": {
                "name": name,
                "description": description,
                "parameters": parameters,
            },
        },
        "function": function,
    }


def calculator(expression, precision=2):
    allowed = set("0123456789+-*/.() ")
    if not all(c in allowed for c in expression):
        return {"error": True, "message": f"Invalid characters in expression: {expression}"}
    try:
        result = eval(expression, {"__builtins__": {}}, {"math": math})
        return {"result": round(float(result), precision), "expression": expression}
    except Exception as e:
        return {"error": True, "message": str(e)}


WEATHER_DB = {
    "tokyo": {"temp_c": 18, "condition": "cloudy", "humidity": 72, "wind_kph": 14},
    "new york": {"temp_c": 22, "condition": "sunny", "humidity": 45, "wind_kph": 8},
    "london": {"temp_c": 12, "condition": "rainy", "humidity": 88, "wind_kph": 22},
    "san francisco": {"temp_c": 16, "condition": "foggy", "humidity": 80, "wind_kph": 18},
    "sydney": {"temp_c": 25, "condition": "sunny", "humidity": 55, "wind_kph": 10},
}


def get_weather(city, units="celsius"):
    key = city.lower().strip()
    if key not in WEATHER_DB:
        suggestions = [c for c in WEATHER_DB if c.startswith(key[:3])]
        return {
            "error": True,
            "message": f"City '{city}' not found.",
            "suggestions": suggestions,
            "code": "CITY_NOT_FOUND",
        }
    data = WEATHER_DB[key].copy()
    if units == "fahrenheit":
        data["temp_f"] = round(data["temp_c"] * 9 / 5 + 32, 1)
        del data["temp_c"]
    data["city"] = city
    return data


SEARCH_DB = {
    "python function calling": [
        {"title": "OpenAI Function Calling Guide", "url": "https://platform.openai.com/docs/guides/function-calling", "snippet": "Learn how to connect LLMs to external tools."},
        {"title": "Anthropic Tool Use", "url": "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview", "snippet": "Claude can interact with external tools and APIs."},
    ],
    "MCP protocol": [
        {"title": "Model Context Protocol", "url": "https://modelcontextprotocol.io", "snippet": "An open standard for connecting AI models to data sources."},
    ],
    "weather API": [
        {"title": "OpenWeatherMap API", "url": "https://openweathermap.org/api", "snippet": "Free weather API with current, forecast, and historical data."},
    ],
}


def web_search(query, max_results=3):
    key = query.lower().strip()
    for db_key, results in SEARCH_DB.items():
        if db_key in key or key in db_key:
            return {"query": query, "results": results[:max_results], "total": len(results)}
    return {"query": query, "results": [], "total": 0}


FILE_SYSTEM = {
    "data/config.json": '{"model": "gpt-4o", "temperature": 0.7, "max_tokens": 4096}',
    "data/users.csv": "name,email,role\nAlice,alice@example.com,admin\nBob,bob@example.com,user",
    "README.md": "# My Project\nA tool-use agent built from scratch.",
}


def read_file(path):
    if ".." in path or path.startswith("/"):
        return {"error": True, "message": "Path traversal not allowed.", "code": "FORBIDDEN"}
    if path not in FILE_SYSTEM:
        available = list(FILE_SYSTEM.keys())
        return {"error": True, "message": f"File '{path}' not found.", "available_files": available, "code": "NOT_FOUND"}
    content = FILE_SYSTEM[path]
    return {"path": path, "content": content, "size_bytes": len(content), "lines": content.count("\n") + 1}


_MAX_STEPS = 10_000
_MAX_COLLECTION_SIZE = 100_000
_MAX_INT_POWER_BITS = 1_000
_MAX_FACTORIAL = 1_000
_UNSAFE_NAMES = {
    "exec", "eval", "compile", "__import__", "open",
    "globals", "locals", "vars", "getattr", "setattr", "delattr",
}


class _SecurityViolation(Exception):
    pass


class _BreakSignal(Exception):
    pass


class _ContinueSignal(Exception):
    pass


def _safe_range(*args):
    r = range(*args)
    if len(r) > _MAX_COLLECTION_SIZE:
        raise ValueError(f"range length exceeds limit ({_MAX_COLLECTION_SIZE})")
    return r


def _safe_factorial(n):
    if isinstance(n, bool) or not isinstance(n, int):
        raise TypeError("factorial() only accepts integers")
    if n < 0 or n > _MAX_FACTORIAL:
        raise ValueError(f"factorial() argument must be between 0 and {_MAX_FACTORIAL}")
    return math.factorial(n)


def _safe_pow(left, right):
    if isinstance(left, int) and isinstance(right, int) and right >= 0:
        if right > 0 and abs(left) > 1 and right * abs(left).bit_length() > _MAX_INT_POWER_BITS:
            raise ValueError("exponent result exceeds safety limit")
    elif isinstance(right, (int, float)) and abs(right) > _MAX_INT_POWER_BITS:
        raise ValueError("exponent exceeds safety limit")
    return left ** right


def _safe_mult(left, right):
    if isinstance(left, (str, bytes, list, tuple)) and isinstance(right, int):
        if right > 0 and len(left) * right > _MAX_COLLECTION_SIZE:
            raise ValueError(f"sequence repetition exceeds limit ({_MAX_COLLECTION_SIZE})")
    elif isinstance(right, (str, bytes, list, tuple)) and isinstance(left, int):
        if left > 0 and len(right) * left > _MAX_COLLECTION_SIZE:
            raise ValueError(f"sequence repetition exceeds limit ({_MAX_COLLECTION_SIZE})")
    return left * right


def _safe_add(left, right):
    if isinstance(left, (str, bytes, list, tuple)) and isinstance(right, type(left)):
        if len(left) + len(right) > _MAX_COLLECTION_SIZE:
            raise ValueError(f"sequence length exceeds limit ({_MAX_COLLECTION_SIZE})")
    return left + right


def _safe_lshift(left, right):
    if isinstance(left, int) and isinstance(right, int):
        if right > _MAX_INT_POWER_BITS or (left != 0 and abs(left).bit_length() + right > _MAX_INT_POWER_BITS):
            raise ValueError("shift result exceeds safety limit")
    return left << right


def _safe_bitor(left, right):
    if isinstance(left, dict) and isinstance(right, dict):
        extra = sum(1 for k in right if k not in left)
        if len(left) + extra > _MAX_COLLECTION_SIZE:
            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
    elif isinstance(left, (set, frozenset)) and isinstance(right, (set, frozenset)):
        extra = sum(1 for item in right if item not in left)
        if len(left) + extra > _MAX_COLLECTION_SIZE:
            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
    return left | right


def _safe_bitxor(left, right):
    if isinstance(left, (set, frozenset)) and isinstance(right, (set, frozenset)):
        new_count = len(left)
        for item in right:
            new_count += -1 if item in left else 1
        if new_count > _MAX_COLLECTION_SIZE:
            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
    return left ^ right


_BIN_OPS = {
    ast.Add: _safe_add,
    ast.Sub: operator.sub,
    ast.Mult: _safe_mult,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: _safe_pow,
    ast.BitAnd: operator.and_,
    ast.BitOr: _safe_bitor,
    ast.BitXor: _safe_bitxor,
    ast.LShift: _safe_lshift,
    ast.RShift: operator.rshift,
}
_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
    ast.Not: operator.not_,
    ast.Invert: operator.invert,
}
_CMP_OPS = {
    ast.Eq: operator.eq,
    ast.NotEq: operator.ne,
    ast.Lt: operator.lt,
    ast.LtE: operator.le,
    ast.Gt: operator.gt,
    ast.GtE: operator.ge,
    ast.In: lambda a, b: a in b,
    ast.NotIn: lambda a, b: a not in b,
    ast.Is: operator.is_,
    ast.IsNot: operator.is_not,
}
_SAFE_MATH = {
    "pi": math.pi, "e": math.e, "tau": math.tau, "inf": math.inf, "nan": math.nan,
    "sqrt": math.sqrt, "ceil": math.ceil, "floor": math.floor, "trunc": math.trunc,
    "fabs": math.fabs, "sin": math.sin, "cos": math.cos, "tan": math.tan,
    "asin": math.asin, "acos": math.acos, "atan": math.atan, "atan2": math.atan2,
    "sinh": math.sinh, "cosh": math.cosh, "tanh": math.tanh, "exp": math.exp,
    "log": math.log, "log2": math.log2, "log10": math.log10, "pow": math.pow,
    "hypot": math.hypot, "degrees": math.degrees, "radians": math.radians,
    "gcd": math.gcd, "lcm": math.lcm, "isnan": math.isnan, "isinf": math.isinf,
    "isfinite": math.isfinite, "isclose": math.isclose, "factorial": _safe_factorial,
}
def _bounded_format(value, limit=_MAX_COLLECTION_SIZE, leaf_fmt=repr, top_level=True):
    chunks = []
    size = 0
    active = set()

    def emit(text):
        nonlocal size
        size += len(text)
        if size > limit:
            raise ValueError(f"formatted output exceeds limit ({limit})")
        chunks.append(text)

    def walk(obj, is_top):
        obj_id = id(obj)
        if isinstance(obj, list):
            if obj_id in active:
                emit("[...]")
                return
            active.add(obj_id)
            emit("[")
            for idx, item in enumerate(obj):
                if idx:
                    emit(", ")
                walk(item, False)
            emit("]")
            active.remove(obj_id)
            return
        if isinstance(obj, tuple):
            if obj_id in active:
                emit("(...)")
                return
            active.add(obj_id)
            emit("(")
            for idx, item in enumerate(obj):
                if idx:
                    emit(", ")
                walk(item, False)
            if len(obj) == 1:
                emit(",")
            emit(")")
            active.remove(obj_id)
            return
        if isinstance(obj, dict):
            if obj_id in active:
                emit("{...}")
                return
            active.add(obj_id)
            emit("{")
            for idx, (k, v) in enumerate(obj.items()):
                if idx:
                    emit(", ")
                walk(k, False)
                emit(": ")
                walk(v, False)
            emit("}")
            active.remove(obj_id)
            return
        if isinstance(obj, set):
            if not obj:
                emit("set()")
                return
            if obj_id in active:
                emit("{...}")
                return
            active.add(obj_id)
            emit("{")
            for idx, item in enumerate(obj):
                if idx:
                    emit(", ")
                walk(item, False)
            emit("}")
            active.remove(obj_id)
            return
        if isinstance(obj, frozenset):
            if not obj:
                emit("frozenset()")
                return
            if obj_id in active:
                emit("frozenset({...})")
                return
            active.add(obj_id)
            emit("frozenset({")
            for idx, item in enumerate(obj):
                if idx:
                    emit(", ")
                walk(item, False)
            emit("})")
            active.remove(obj_id)
            return
        emit(str(obj) if is_top and leaf_fmt is str else leaf_fmt(obj))

    walk(value, top_level)
    return "".join(chunks)


def _safe_str(value="", *args, **kwargs):
    if args or kwargs:
        return str(value, *args, **kwargs)
    return _bounded_format(value, _MAX_COLLECTION_SIZE, repr, True) if isinstance(value, (list, tuple, dict, set, frozenset)) else str(value)


def _preview_str(value):
    try:
        if isinstance(value, (list, tuple, dict, set, frozenset)):
            return _bounded_format(value, _MAX_COLLECTION_SIZE, repr, True)
        text = str(value)
        if len(text) > _MAX_COLLECTION_SIZE:
            return text[:_MAX_COLLECTION_SIZE] + "... (truncated)"
        return text
    except ValueError:
        return f"<truncated: exceeded {_MAX_COLLECTION_SIZE} chars>"


def _safe_print(*args, sep=" ", end="\n", file=None, flush=False):
    if file is not None:
        raise _SecurityViolation("Forbidden operation: print file argument is not allowed")
    sep = " " if sep is None else sep
    end = "\n" if end is None else end
    if not isinstance(sep, str) or not isinstance(end, str):
        raise TypeError("sep and end must be strings")
    parts = [_safe_str(arg) for arg in args]
    total = sum(len(p) for p in parts) + max(0, len(parts) - 1) * len(sep) + len(end)
    if total > _MAX_COLLECTION_SIZE:
        raise ValueError(f"printed output exceeds limit ({_MAX_COLLECTION_SIZE})")
    print(*parts, sep=sep, end=end, flush=flush)


_SAFE_BUILTINS = {
    "print": _safe_print, "range": _safe_range, "len": len, "str": _safe_str,
    "int": int, "float": float, "list": list, "dict": dict,
    "sum": sum, "min": min, "max": max, "abs": abs, "round": round,
    "sorted": sorted, "enumerate": enumerate, "zip": zip,
    "map": map, "filter": filter, "math": math,
}
_ALLOWED_CALLABLE_IDS = {
    id(v) for v in (*_SAFE_BUILTINS.values(), *_SAFE_MATH.values()) if callable(v)
}


def _check_identifier(name):
    if name in _UNSAFE_NAMES:
        raise _SecurityViolation(f"Forbidden operation: {name} is not allowed")
    if name.startswith("__") and name.endswith("__"):
        raise _SecurityViolation("Forbidden operation: dunder name access is not allowed")


def _run_restricted_code(tree, max_steps=_MAX_STEPS):
    env = {}
    root_scope = ChainMap(env)
    steps = 0

    def tick():
        nonlocal steps
        steps += 1
        if steps > max_steps:
            raise ValueError(f"Execution exceeded step limit ({max_steps})")

    def eval_expr(node, scope=root_scope):
        tick()
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.Name):
            _check_identifier(node.id)
            if node.id in scope:
                return scope[node.id]
            if node.id in _SAFE_BUILTINS:
                return _SAFE_BUILTINS[node.id]
            raise NameError(f"name '{node.id}' is not defined")
        if isinstance(node, ast.List):
            if len(node.elts) > _MAX_COLLECTION_SIZE:
                raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
            return [eval_expr(el, scope) for el in node.elts]
        if isinstance(node, ast.Tuple):
            if len(node.elts) > _MAX_COLLECTION_SIZE:
                raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
            return tuple(eval_expr(el, scope) for el in node.elts)
        if isinstance(node, ast.Set):
            if len(node.elts) > _MAX_COLLECTION_SIZE:
                raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
            return {eval_expr(el, scope) for el in node.elts}
        if isinstance(node, ast.Dict):
            out = {}
            for k, v in zip(node.keys, node.values):
                if k is None:
                    mapping = eval_expr(v, scope)
                    if not isinstance(mapping, dict):
                        raise TypeError("dict unpacking requires a mapping")
                    extra = sum(1 for mk in mapping if mk not in out)
                    if len(out) + extra > _MAX_COLLECTION_SIZE:
                        raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
                    out.update(mapping)
                else:
                    key = eval_expr(k, scope)
                    out[key] = eval_expr(v, scope)
                if len(out) > _MAX_COLLECTION_SIZE:
                    raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
            return out
        if isinstance(node, ast.BinOp):
            op = _BIN_OPS.get(type(node.op))
            if op is None:
                raise _SecurityViolation(f"Forbidden operation: {type(node.op).__name__} is not allowed")
            return op(eval_expr(node.left, scope), eval_expr(node.right, scope))
        if isinstance(node, ast.UnaryOp):
            op = _UNARY_OPS.get(type(node.op))
            if op is None:
                raise _SecurityViolation(f"Forbidden operation: {type(node.op).__name__} is not allowed")
            return op(eval_expr(node.operand, scope))
        if isinstance(node, ast.BoolOp):
            if isinstance(node.op, ast.And):
                val = True
                for item in node.values:
                    val = eval_expr(item, scope)
                    if not val:
                        return val
                return val
            if isinstance(node.op, ast.Or):
                val = False
                for item in node.values:
                    val = eval_expr(item, scope)
                    if val:
                        return val
                return val
            raise _SecurityViolation(f"Forbidden operation: {type(node.op).__name__} is not allowed")
        if isinstance(node, ast.Compare):
            left = eval_expr(node.left, scope)
            for op_node, comparator in zip(node.ops, node.comparators):
                op = _CMP_OPS.get(type(op_node))
                if op is None:
                    raise _SecurityViolation(f"Forbidden operation: {type(op_node).__name__} is not allowed")
                right = eval_expr(comparator, scope)
                if not op(left, right):
                    return False
                left = right
            return True
        if isinstance(node, ast.IfExp):
            return eval_expr(node.body, scope) if eval_expr(node.test, scope) else eval_expr(node.orelse, scope)
        if isinstance(node, ast.Subscript):
            container = eval_expr(node.value, scope)
            index = eval_slice(node.slice, scope)
            return container[index]
        if isinstance(node, ast.JoinedStr):
            parts = []
            total = 0
            for val_node in node.values:
                piece = str(eval_expr(val_node, scope))
                total += len(piece)
                if total > _MAX_COLLECTION_SIZE:
                    raise ValueError(f"formatted string exceeds limit ({_MAX_COLLECTION_SIZE})")
                parts.append(piece)
            return "".join(parts)
        if isinstance(node, ast.FormattedValue):
            val = eval_expr(node.value, scope)
            if node.conversion == 115:
                val = _safe_str(val)
            elif node.conversion == 114:
                val = _bounded_format(val, _MAX_COLLECTION_SIZE, repr, False)
            elif node.conversion == 97:
                val = _bounded_format(val, _MAX_COLLECTION_SIZE, ascii, False)
            elif isinstance(val, (list, tuple, dict, set, frozenset)):
                val = _bounded_format(val, _MAX_COLLECTION_SIZE, repr, True)
            if node.format_spec is not None:
                spec = eval_expr(node.format_spec, scope)
                if not isinstance(spec, str) or len(spec) > 16:
                    raise ValueError("format specifier exceeds safety limit")
                digits = "".join(ch for ch in spec if "0" <= ch <= "9")
                if digits and int(digits) > 1_000:
                    raise ValueError("format width exceeds safety limit")
                return format(val, spec)
            return _safe_str(val)
        if isinstance(node, ast.Attribute):
            if node.attr.startswith("__") and node.attr.endswith("__"):
                raise _SecurityViolation("Forbidden operation: dunder attribute access is not allowed")
            target = eval_expr(node.value, scope)
            if target is not math or node.attr not in _SAFE_MATH:
                raise _SecurityViolation(f"Forbidden operation: attribute '{node.attr}' is not allowed")
            return _SAFE_MATH[node.attr]
        if isinstance(node, ast.Call):
            fn = eval_expr(node.func, scope)
            if id(fn) not in _ALLOWED_CALLABLE_IDS:
                raise _SecurityViolation("Forbidden operation: callable is not allowed")
            args = []
            for arg in node.args:
                if isinstance(arg, ast.Starred):
                    for item in eval_expr(arg.value, scope):
                        if len(args) >= _MAX_COLLECTION_SIZE:
                            raise ValueError(f"call arguments exceed limit ({_MAX_COLLECTION_SIZE})")
                        args.append(item)
                else:
                    if len(args) >= _MAX_COLLECTION_SIZE:
                        raise ValueError(f"call arguments exceed limit ({_MAX_COLLECTION_SIZE})")
                    args.append(eval_expr(arg, scope))
            kwargs = {}
            for kw in node.keywords:
                if kw.arg is None:
                    mapping = eval_expr(kw.value, scope)
                    if not isinstance(mapping, dict):
                        raise TypeError("keyword unpacking requires a mapping")
                    extra = sum(1 for mk in mapping if mk not in kwargs)
                    if len(kwargs) + extra > _MAX_COLLECTION_SIZE:
                        raise ValueError(f"call keyword arguments exceed limit ({_MAX_COLLECTION_SIZE})")
                    kwargs.update(mapping)
                else:
                    if kw.arg not in kwargs and len(kwargs) >= _MAX_COLLECTION_SIZE:
                        raise ValueError(f"call keyword arguments exceed limit ({_MAX_COLLECTION_SIZE})")
                    kwargs[kw.arg] = eval_expr(kw.value, scope)
            return fn(*args, **kwargs)
        if isinstance(node, ast.ListComp):
            validate_comp(node.generators)
            comp_scope = scope.new_child()
            first_iter = eval_expr(node.generators[0].iter, scope)
            items = []
            for _ in iter_comp(node.generators, 0, comp_scope, first_iter):
                append_bounded(items, eval_expr(node.elt, comp_scope))
            return items
        if isinstance(node, ast.GeneratorExp):
            validate_comp(node.generators)
            comp_scope = scope.new_child()
            first_iter = iter(eval_expr(node.generators[0].iter, scope))

            def make_gen():
                for _ in iter_comp(node.generators, 0, comp_scope, first_iter):
                    yield eval_expr(node.elt, comp_scope)

            return make_gen()
        if isinstance(node, ast.SetComp):
            validate_comp(node.generators)
            comp_scope = scope.new_child()
            first_iter = eval_expr(node.generators[0].iter, scope)
            items = set()
            for _ in iter_comp(node.generators, 0, comp_scope, first_iter):
                add_bounded(items, eval_expr(node.elt, comp_scope))
            return items
        if isinstance(node, ast.DictComp):
            validate_comp(node.generators)
            comp_scope = scope.new_child()
            first_iter = eval_expr(node.generators[0].iter, scope)
            items = {}
            for _ in iter_comp(node.generators, 0, comp_scope, first_iter):
                key = eval_expr(node.key, comp_scope)
                val = eval_expr(node.value, comp_scope)
                set_bounded(items, key, val)
            return items
        raise _SecurityViolation(f"Forbidden operation: {type(node).__name__} is not allowed")

    def validate_comp(generators):
        for gen in generators:
            if gen.is_async:
                raise _SecurityViolation("Forbidden operation: async comprehension is not allowed")

    def iter_comp(generators, idx, scope, pre_evaluated=None):
        if idx == len(generators):
            yield None
            return
        gen = generators[idx]
        iterable = pre_evaluated if idx == 0 else eval_expr(gen.iter, scope)
        for item in iterable:
            tick()
            assign_target(gen.target, item, scope)
            if all(eval_expr(cond, scope) for cond in gen.ifs):
                yield from iter_comp(generators, idx + 1, scope)

    def append_bounded(items, value):
        if len(items) >= _MAX_COLLECTION_SIZE:
            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
        items.append(value)

    def add_bounded(items, value):
        if len(items) >= _MAX_COLLECTION_SIZE:
            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
        items.add(value)

    def set_bounded(items, key, value):
        if key not in items and len(items) >= _MAX_COLLECTION_SIZE:
            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
        items[key] = value

    def apply_aug_op(op_type, current, delta):
        if isinstance(current, list):
            if op_type is ast.Add:
                additions = []
                for item in delta:
                    tick()
                    if len(current) + len(additions) >= _MAX_COLLECTION_SIZE:
                        raise ValueError(f"sequence length exceeds limit ({_MAX_COLLECTION_SIZE})")
                    additions.append(item)
                current.extend(additions)
                return current
            if op_type is ast.Mult and isinstance(delta, int):
                if delta > 0 and len(current) * delta > _MAX_COLLECTION_SIZE:
                    raise ValueError(f"sequence repetition exceeds limit ({_MAX_COLLECTION_SIZE})")
                current *= delta
                return current
        if isinstance(current, set):
            if op_type is ast.BitOr:
                if not isinstance(delta, (set, frozenset)):
                    raise TypeError("unsupported operand type(s) for |=: 'set' and non-set")
                extra = 0
                for item in delta:
                    if item not in current:
                        extra += 1
                        if len(current) + extra > _MAX_COLLECTION_SIZE:
                            raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
                current |= delta
                return current
            if op_type is ast.BitAnd:
                current &= delta
                return current
            if op_type is ast.Sub:
                current -= delta
                return current
            if op_type is ast.BitXor:
                if isinstance(delta, (set, frozenset)):
                    new_count = len(current)
                    for item in delta:
                        new_count += -1 if item in current else 1
                    if new_count > _MAX_COLLECTION_SIZE:
                        raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
                current ^= delta
                return current
        if isinstance(current, dict) and op_type is ast.BitOr:
            if isinstance(delta, dict):
                extra = sum(1 for k in delta if k not in current)
                if len(current) + extra > _MAX_COLLECTION_SIZE:
                    raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
                current |= delta
                return current
            for pair in delta:
                tick()
                key, val = pair
                if key not in current and len(current) >= _MAX_COLLECTION_SIZE:
                    raise ValueError(f"collection size exceeds limit ({_MAX_COLLECTION_SIZE})")
                current[key] = val
            return current
        op = _BIN_OPS.get(op_type)
        if op is None:
            raise _SecurityViolation(f"Forbidden operation: {op_type.__name__} is not allowed")
        return op(current, delta)

    def eval_slice(node, scope=root_scope):
        if isinstance(node, ast.Slice):
            lower = eval_expr(node.lower, scope) if node.lower is not None else None
            upper = eval_expr(node.upper, scope) if node.upper is not None else None
            step = eval_expr(node.step, scope) if node.step is not None else None
            return slice(lower, upper, step)
        return eval_expr(node, scope)

    def assign_target(target, value, scope=root_scope):
        if isinstance(target, ast.Name):
            _check_identifier(target.id)
            scope[target.id] = value
            return
        if isinstance(target, (ast.Tuple, ast.List)):
            expected = len(target.elts)
            it = iter(value)
            values = []
            for _ in range(expected):
                try:
                    values.append(next(it))
                except StopIteration:
                    raise ValueError(f"not enough values to unpack (expected {expected}, got {len(values)})") from None
            try:
                next(it)
            except StopIteration:
                pass
            else:
                raise ValueError(f"too many values to unpack (expected {expected})")
            for sub_target, sub_value in zip(target.elts, values):
                assign_target(sub_target, sub_value, scope)
            return
        if isinstance(target, ast.Subscript):
            container = eval_expr(target.value, scope)
            if not isinstance(container, (list, dict)):
                raise _SecurityViolation("Forbidden operation: subscript assignment on this type is not allowed")
            index = eval_slice(target.slice, scope)
            if isinstance(container, list) and isinstance(index, slice):
                replaced = len(range(*index.indices(len(container))))
                items = []
                limit = _MAX_COLLECTION_SIZE if index.step not in (None, 1) else _MAX_COLLECTION_SIZE - (len(container) - replaced)
                for item in value:
                    tick()
                    if len(items) >= limit:
                        raise ValueError(f"sequence length exceeds limit ({_MAX_COLLECTION_SIZE})")
                    items.append(item)
                container[index] = items
                return
            container[index] = value
            return
        raise _SecurityViolation(f"Forbidden operation: assignment to {type(target).__name__} is not allowed")

    def exec_stmt(node):
        tick()
        if isinstance(node, ast.Assign):
            value = eval_expr(node.value, root_scope)
            for target in node.targets:
                assign_target(target, value, root_scope)
            return
        if isinstance(node, ast.AugAssign):
            op_type = type(node.op)
            if op_type not in _BIN_OPS:
                raise _SecurityViolation(f"Forbidden operation: {op_type.__name__} is not allowed")
            if isinstance(node.target, ast.Name):
                _check_identifier(node.target.id)
                if node.target.id not in env:
                    raise NameError(f"name '{node.target.id}' is not defined")
                current = env[node.target.id]
                delta = eval_expr(node.value, root_scope)
                env[node.target.id] = apply_aug_op(op_type, current, delta)
                return
            if isinstance(node.target, ast.Subscript):
                container = eval_expr(node.target.value, root_scope)
                if not isinstance(container, (list, dict)):
                    raise _SecurityViolation("Forbidden operation: subscript assignment on this type is not allowed")
                index = eval_slice(node.target.slice, root_scope)
                current = container[index]
                delta = eval_expr(node.value, root_scope)
                container[index] = apply_aug_op(op_type, current, delta)
                return
            raise _SecurityViolation(f"Forbidden operation: augmented assignment to {type(node.target).__name__} is not allowed")
        if isinstance(node, ast.Expr):
            eval_expr(node.value, root_scope)
            return
        if isinstance(node, ast.If):
            branch = node.body if eval_expr(node.test, root_scope) else node.orelse
            for stmt in branch:
                exec_stmt(stmt)
            return
        if isinstance(node, ast.For):
            iterable = eval_expr(node.iter, root_scope)
            broke = False
            for item in iterable:
                tick()
                assign_target(node.target, item, root_scope)
                try:
                    for stmt in node.body:
                        exec_stmt(stmt)
                except _ContinueSignal:
                    continue
                except _BreakSignal:
                    broke = True
                    break
            if not broke:
                for stmt in node.orelse:
                    exec_stmt(stmt)
            return
        if isinstance(node, ast.While):
            broke = False
            while eval_expr(node.test, root_scope):
                tick()
                try:
                    for stmt in node.body:
                        exec_stmt(stmt)
                except _ContinueSignal:
                    continue
                except _BreakSignal:
                    broke = True
                    break
            if not broke:
                for stmt in node.orelse:
                    exec_stmt(stmt)
            return
        if isinstance(node, ast.Break):
            raise _BreakSignal()
        if isinstance(node, ast.Continue):
            raise _ContinueSignal()
        if isinstance(node, ast.Pass):
            return
        raise _SecurityViolation(f"Forbidden operation: {type(node).__name__} is not allowed")

    for stmt in tree.body:
        exec_stmt(stmt)
    return env

def run_code(code, language="python"):
    if language != "python":
        return {"error": True, "message": f"Language '{language}' not supported. Only 'python' is available."}
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"error": True, "message": f"SyntaxError: {e}", "code": "SYNTAX_ERROR"}
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return {"error": True, "message": "Forbidden operation: import is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Attribute) and node.attr.startswith("__") and node.attr.endswith("__"):
            return {"error": True, "message": "Forbidden operation: dunder attribute access is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Name) and node.id in _UNSAFE_NAMES:
            return {"error": True, "message": f"Forbidden operation: {node.id} is not allowed", "code": "SECURITY_VIOLATION"}
    try:
        local_vars = _run_restricted_code(tree)
        result = local_vars.get("result", None)
        return {
            "success": True,
            "result": result,
            "variables": {k: _preview_str(v) for k, v in local_vars.items() if not k.startswith("_")},
        }
    except _SecurityViolation as e:
        return {"error": True, "message": str(e), "code": "SECURITY_VIOLATION"}
    except Exception as e:
        return {"error": True, "message": f"{type(e).__name__}: {e}"}


def register_all_tools():
    register_tool(
        "calculator",
        "Evaluate a mathematical expression. Supports +, -, *, /, parentheses, and decimals. Returns the numeric result.",
        {
            "type": "object",
            "properties": {
                "expression": {"type": "string", "description": "Math expression, e.g. '(10 + 5) * 3'"},
                "precision": {"type": "integer", "description": "Decimal places in result", "default": 2},
            },
            "required": ["expression"],
        },
        calculator,
    )
    register_tool(
        "get_weather",
        "Get current weather for a city. Returns temperature, condition, humidity, and wind speed.",
        {
            "type": "object",
            "properties": {
                "city": {"type": "string", "description": "City name, e.g. 'Tokyo' or 'San Francisco'"},
                "units": {"type": "string", "enum": ["celsius", "fahrenheit"], "description": "Temperature units, defaults to celsius"},
            },
            "required": ["city"],
        },
        get_weather,
    )
    register_tool(
        "web_search",
        "Search the web for information. Returns a list of results with title, URL, and snippet.",
        {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Search query"},
                "max_results": {"type": "integer", "description": "Maximum results to return", "default": 3},
            },
            "required": ["query"],
        },
        web_search,
    )
    register_tool(
        "read_file",
        "Read the contents of a file. Returns the file content, size, and line count.",
        {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "Relative file path, e.g. 'data/config.json'"},
            },
            "required": ["path"],
        },
        read_file,
    )
    register_tool(
        "run_code",
        "Run a small Python snippet behind a static-analysis guard and a restricted interpreter. This is a teaching filter, not real isolation. Set a 'result' variable to return output.",
        {
            "type": "object",
            "properties": {
                "code": {"type": "string", "description": "Python code to execute"},
                "language": {"type": "string", "enum": ["python"], "description": "Programming language"},
            },
            "required": ["code"],
        },
        run_code,
    )


def simulate_model_decision(user_message, tools, conversation_history):
    msg = user_message.lower()

    if any(word in msg for word in ["weather", "temperature", "forecast"]):
        cities = []
        for city in WEATHER_DB:
            if city in msg:
                cities.append(city)
        if not cities:
            for word in msg.split():
                if word.capitalize() in [c.title() for c in WEATHER_DB]:
                    cities.append(word)
        if not cities:
            cities = ["tokyo"]
        calls = []
        for city in cities:
            calls.append({"name": "get_weather", "arguments": {"city": city.title()}})
        return calls

    if any(word in msg for word in ["calculate", "compute", "math", "what is", "how much"]):
        for run in re.findall(r"[0-9.+\-*/()\s]{3,}", msg):
            expr = run.strip()
            if not any(c.isdigit() for c in expr):
                continue
            if not any(c in expr for c in "+-*/"):
                continue
            if "error" not in calculator(expr):
                return [{"name": "calculator", "arguments": {"expression": expr}}]
        for token in msg.split():
            if any(c in token for c in "+-*/"):
                return [{"name": "calculator", "arguments": {"expression": token}}]
        return [{"name": "calculator", "arguments": {"expression": "0"}}]

    if any(word in msg for word in ["search", "find", "look up", "google"]):
        query = msg.replace("search for", "").replace("look up", "").replace("find", "").strip()
        return [{"name": "web_search", "arguments": {"query": query}}]

    if any(word in msg for word in ["read", "file", "open", "cat", "show"]):
        for path in FILE_SYSTEM:
            if path.split("/")[-1].split(".")[0] in msg:
                return [{"name": "read_file", "arguments": {"path": path}}]
        return [{"name": "read_file", "arguments": {"path": "README.md"}}]

    if any(word in msg for word in ["run", "execute", "code", "python"]):
        return [{"name": "run_code", "arguments": {"code": "result = 'Hello from the sandbox!'", "language": "python"}}]

    return []


def execute_tool_call(tool_call):
    name = tool_call["name"]
    args = tool_call["arguments"]

    if name not in TOOL_REGISTRY:
        return {"tool": name, "result": {"error": True, "message": f"Unknown tool: {name}", "code": "UNKNOWN_TOOL"}, "execution_time_ms": 0}

    tool = TOOL_REGISTRY[name]
    func = tool["function"]
    start = time.time()

    try:
        result = func(**args)
    except TypeError as e:
        result = {"error": True, "message": f"Invalid arguments: {e}"}

    elapsed_ms = round((time.time() - start) * 1000, 2)
    return {"tool": name, "result": result, "execution_time_ms": elapsed_ms}


def validate_tool_arguments(tool_name, arguments):
    if tool_name not in TOOL_REGISTRY:
        return [f"Unknown tool: {tool_name}"]

    schema = TOOL_REGISTRY[tool_name]["definition"]["function"]["parameters"]
    errors = []

    if not isinstance(arguments, dict):
        return [f"Arguments must be an object, got {type(arguments).__name__}"]

    for required_field in schema.get("required", []):
        if required_field not in arguments:
            errors.append(f"Missing required argument: {required_field}")

    properties = schema.get("properties", {})
    for arg_name, arg_value in arguments.items():
        if arg_name not in properties:
            errors.append(f"Unknown argument: {arg_name}")
            continue

        prop_schema = properties[arg_name]
        expected_type = prop_schema.get("type")

        type_checks = {
            "string": str,
            "integer": int,
            "number": (int, float),
            "boolean": bool,
            "array": list,
            "object": dict,
        }
        if expected_type in type_checks:
            if not isinstance(arg_value, type_checks[expected_type]):
                errors.append(f"Argument '{arg_name}': expected {expected_type}, got {type(arg_value).__name__}")

        if "enum" in prop_schema and arg_value not in prop_schema["enum"]:
            errors.append(f"Argument '{arg_name}': '{arg_value}' not in {prop_schema['enum']}")

    return errors


def run_function_calling_loop(user_message, max_iterations=5):
    conversation = [{"role": "user", "content": user_message}]
    tool_definitions = [t["definition"] for t in TOOL_REGISTRY.values()]
    all_tool_results = []

    for iteration in range(max_iterations):
        tool_calls = simulate_model_decision(user_message, tool_definitions, conversation)

        if not tool_calls:
            break

        results = []
        for call in tool_calls:
            result = execute_tool_call(call)
            results.append(result)

        conversation.append({"role": "assistant", "content": None, "tool_calls": tool_calls})

        for result in results:
            conversation.append({
                "role": "tool",
                "content": json.dumps(result["result"]),
                "tool_name": result["tool"],
            })

        all_tool_results.extend(results)
        break

    return {
        "conversation": conversation,
        "tool_results": all_tool_results,
        "iterations": iteration + 1 if tool_calls else 0,
    }


def run_demo():
    register_all_tools()

    print("=" * 60)
    print("  Function Calling & Tool Use Demo")
    print("=" * 60)

    print("\n--- Registered Tools ---")
    for name, tool in TOOL_REGISTRY.items():
        desc = tool["definition"]["function"]["description"][:60]
        params = list(tool["definition"]["function"]["parameters"].get("properties", {}).keys())
        print(f"  {name}: {desc}...")
        print(f"    params: {params}")

    print(f"\n--- Argument Validation ---")
    validation_tests = [
        ("get_weather", {"city": "Tokyo"}, "Valid call"),
        ("get_weather", {}, "Missing required arg"),
        ("get_weather", {"city": "Tokyo", "units": "kelvin"}, "Invalid enum value"),
        ("calculator", {"expression": 123}, "Wrong type (int for string)"),
        ("unknown_tool", {"x": 1}, "Unknown tool"),
    ]
    for tool_name, args, label in validation_tests:
        errors = validate_tool_arguments(tool_name, args)
        status = "VALID" if not errors else f"ERRORS: {errors}"
        print(f"  {label}: {status}")

    print(f"\n--- Tool Execution ---")
    direct_tests = [
        {"name": "calculator", "arguments": {"expression": "(10 + 5) * 3 / 2"}},
        {"name": "get_weather", "arguments": {"city": "Tokyo"}},
        {"name": "get_weather", "arguments": {"city": "Mars"}},
        {"name": "web_search", "arguments": {"query": "python function calling"}},
        {"name": "read_file", "arguments": {"path": "data/config.json"}},
        {"name": "read_file", "arguments": {"path": "../etc/passwd"}},
        {"name": "run_code", "arguments": {"code": "result = sum(range(1, 101))"}},
        {"name": "run_code", "arguments": {"code": "import os; os.system('rm -rf /')"}},
    ]
    for call in direct_tests:
        result = execute_tool_call(call)
        print(f"\n  {call['name']}({json.dumps(call['arguments'])})")
        print(f"    -> {json.dumps(result['result'], indent=None)[:100]}")
        print(f"    time: {result['execution_time_ms']}ms")

    print(f"\n--- Full Function Calling Loop ---")
    test_queries = [
        "What's the weather in Tokyo?",
        "Calculate (100 + 250) * 0.15",
        "Search for MCP protocol",
        "Read the config file",
        "Run some Python code",
        "Tell me a joke",
    ]
    for query in test_queries:
        print(f"\n  User: {query}")
        result = run_function_calling_loop(query)
        if result["tool_results"]:
            for tr in result["tool_results"]:
                print(f"    Tool: {tr['tool']} ({tr['execution_time_ms']}ms)")
                print(f"    Result: {json.dumps(tr['result'], indent=None)[:90]}")
        else:
            print(f"    [No tool called -- direct response]")
        print(f"    Iterations: {result['iterations']}")

    print(f"\n--- Parallel Tool Calls ---")
    multi_city_query = "What's the weather in tokyo and london?"
    print(f"  User: {multi_city_query}")
    result = run_function_calling_loop(multi_city_query)
    print(f"  Tool calls made: {len(result['tool_results'])}")
    for tr in result["tool_results"]:
        city = tr["result"].get("city", "unknown")
        temp = tr["result"].get("temp_c", "N/A")
        print(f"    {city}: {temp}C, {tr['result'].get('condition', 'N/A')}")

    print(f"\n--- Security Checks ---")
    security_tests = [
        ("read_file", {"path": "../../etc/passwd"}),
        ("run_code", {"code": "import subprocess; subprocess.run(['ls'])"}),
        ("calculator", {"expression": "__import__('os').system('ls')"}),
    ]
    for tool_name, args in security_tests:
        result = execute_tool_call({"name": tool_name, "arguments": args})
        blocked = result["result"].get("error", False)
        print(f"  {tool_name}({list(args.values())[0][:40]}): {'BLOCKED' if blocked else 'ALLOWED'}")


if __name__ == "__main__":
    run_demo()
