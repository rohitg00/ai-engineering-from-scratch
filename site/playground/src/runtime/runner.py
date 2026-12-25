import ast
import base64
import builtins
import gc
import io
import json
import linecache
import os
import signal
import subprocess
import sys
import threading
import time
import traceback
import types
import warnings

ROOT = "/repo"
BACKEND = "playground_mpl"
INPUT_MESSAGE = "input() is not available in the browser playground. Run this lesson on your computer to type input."
HINTS = {
    "threads": "This program starts a thread. Threads do not work in the browser playground. Run the lesson on your computer.",
    "process": "This program starts another process. Processes do not work in the browser playground. Run the lesson on your computer.",
    "network": "This program uses the network, and the request failed in the browser playground. Run the lesson on your computer.",
    "async": "This program uses asyncio. This browser cannot run asyncio code in the playground. Use a recent version of Chrome or Edge, or run the lesson on your computer.",
}
NETWORK_FILES = ("/socket.py", "/ssl.py", "/urllib/request.py", "/http/client.py", "/urllib3/", "/requests/", "/httpx/", "/httpcore/", "/aiohttp/", "/pyodide/http")
PROCESS_FILES = ("/subprocess.py", "/multiprocessing/", "/concurrent/futures/process.py")
IMAGES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml"}
IMAGE_LIMIT = 5_000_000
AGG_NOISE = r"The [xy] parameter as float was deprecated in Matplotlib"
CANVAS = """from matplotlib.backends.backend_agg import FigureCanvasAgg as FigureCanvas
from {runner} import show
"""

figure_sink = None
_base = {}
_session = {"namespace": None, "directory": ROOT, "inputs": 0, "blocked": set()}


class InputNotAvailable(BaseException):
    pass


InputNotAvailable.__module__ = "builtins"


def _no_input(prompt=""):
    if prompt:
        sys.stdout.write(str(prompt))
    sys.stdout.flush()
    raise InputNotAvailable(INPUT_MESSAGE)


class _NoStdin(io.TextIOBase):
    encoding = "utf-8"
    name = "<stdin>"

    def readable(self):
        return True

    def isatty(self):
        return False

    def fileno(self):
        return 0

    def read(self, size=-1):
        raise InputNotAvailable(INPUT_MESSAGE)

    def readline(self, size=-1):
        raise InputNotAvailable(INPUT_MESSAGE)


_stdin = _NoStdin()


def show(*args, **kwargs):
    _send_figures()


def mark_saved(figure, target):
    if not isinstance(target, (str, os.PathLike)):
        return
    path = os.path.abspath(target)
    if _is_lesson_file(path) and os.path.splitext(path)[1].lower() in IMAGES:
        figure._playground_saved = True


def _patch_savefig(module):
    original = module.Figure.savefig
    if getattr(original, "_playground", False):
        return

    def savefig(self, fname, *args, **kwargs):
        mark_saved(self, fname)
        return original(self, fname, *args, **kwargs)

    savefig._playground = True
    module.Figure.savefig = savefig


class _SavefigHook:
    def find_spec(self, name, path=None, target=None):
        if name != "matplotlib.figure":
            return None
        for finder in sys.meta_path:
            find = getattr(finder, "find_spec", None) if finder is not self else None
            spec = find(name, path, target) if find else None
            if spec is not None and spec.loader is not None:
                break
        else:
            return None
        load = spec.loader.exec_module

        def exec_module(module):
            load(module)
            _patch_savefig(module)

        spec.loader.exec_module = exec_module
        return spec


def _send_image(mime, data, name):
    _flush()
    if figure_sink is not None:
        figure_sink(mime, f"data:{mime};base64," + base64.b64encode(data).decode("ascii"), name)


def _send_figures():
    pyplot = sys.modules.get("matplotlib.pyplot")
    if pyplot is None:
        return
    for number in pyplot.get_fignums():
        figure = pyplot.figure(number)
        if getattr(figure, "_playground_saved", False):
            continue
        buffer = io.BytesIO()
        figure.savefig(buffer, format="png")
        _send_image("image/png", buffer.getvalue(), f"Figure {number}")
    pyplot.close("all")


def _send_saved_images(directory, since):
    if not _is_lesson_file(directory):
        return
    for folder in (directory, os.path.join(os.path.dirname(directory), "outputs")):
        for root, _, names in os.walk(folder):
            for name in sorted(names):
                path = os.path.join(root, name)
                mime = IMAGES.get(os.path.splitext(name)[1].lower())
                if mime and os.path.getmtime(path) >= since and os.path.getsize(path) <= IMAGE_LIMIT:
                    with open(path, "rb") as handle:
                        _send_image(mime, handle.read(), os.path.relpath(path, directory))


def _flush():
    for stream in (sys.stdout, sys.stderr, _base["stdout"], _base["stderr"]):
        try:
            stream.flush()
        except Exception:
            pass


def _no_system(command):
    _session["blocked"].add("process")
    return -1


def _guard(owner, name, reason):
    original = getattr(owner, name)

    def guarded(*args, **kwargs):
        try:
            return original(*args, **kwargs)
        except (OSError, RuntimeError, NotImplementedError):
            _session["blocked"].add(reason)
            raise

    setattr(owner, name, guarded)


def _install():
    builtins.input = _no_input
    sys.stdin = _stdin
    os.system = _no_system


def _snapshot():
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, BACKEND + ".py"), "w") as handle:
        handle.write(CANVAS.format(runner=__name__))
    os.environ["MPLBACKEND"] = "module://" + BACKEND
    if "matplotlib.figure" in sys.modules:
        _patch_savefig(sys.modules["matplotlib.figure"])
    else:
        sys.meta_path.insert(0, _SavefigHook())
    warnings.filterwarnings("ignore", message=AGG_NOISE)
    _base.update(
        cwd=os.getcwd(),
        path=list(sys.path),
        argv=list(sys.argv),
        environ=dict(os.environ),
        stdout=sys.stdout,
        stderr=sys.stderr,
        main=sys.modules["__main__"],
        recursion=sys.getrecursionlimit(),
        filters=list(warnings.filters),
        sigint=signal.getsignal(signal.SIGINT),
    )
    _guard(subprocess.Popen, "__init__", "process")
    _guard(threading.Thread, "start", "threads")
    _install()


def _is_lesson_file(filename):
    return bool(filename) and filename.startswith(ROOT + "/")


def _reset_logging():
    logging = sys.modules.get("logging")
    if logging is None:
        return
    logging.disable(logging.NOTSET)
    loggers = [logging.root] + [item for item in logging.Logger.manager.loggerDict.values() if isinstance(item, logging.Logger)]
    for logger in loggers:
        for handler in list(logger.handlers):
            if not isinstance(handler, logging.NullHandler):
                logger.removeHandler(handler)
        logger.setLevel(logging.NOTSET)
        logger.propagate = True
        logger.disabled = False
    logging.root.setLevel(logging.WARNING)


def _reset():
    pyplot = sys.modules.get("matplotlib.pyplot")
    if pyplot is not None:
        pyplot.close("all")
    _session.update(namespace=None, directory=ROOT, inputs=0)
    for name, module in list(sys.modules.items()):
        if _is_lesson_file(getattr(module, "__file__", None)):
            del sys.modules[name]
    sys.modules["__main__"] = _base["main"]
    os.chdir(_base["cwd"])
    sys.path = list(_base["path"])
    sys.argv = list(_base["argv"])
    os.environ.clear()
    os.environ.update(_base["environ"])
    sys.stdout = _base["stdout"]
    sys.stderr = _base["stderr"]
    sys.setrecursionlimit(_base["recursion"])
    warnings.resetwarnings()
    warnings.filters[:] = _base["filters"]
    signal.signal(signal.SIGINT, _base["sigint"])
    _reset_logging()
    _install()
    linecache.clearcache()
    gc.collect()


def _enter(directory, entry):
    module = types.ModuleType("__main__")
    module.__builtins__ = builtins
    if entry:
        module.__file__ = os.path.join(directory, entry)
        module.__cached__ = None
        os.chdir(directory)
        sys.path.insert(0, directory)
        sys.argv = [entry]
    sys.modules["__main__"] = module
    _session.update(namespace=module.__dict__, directory=directory)
    return module.__dict__


def _ours(filename):
    return _is_lesson_file(filename) or filename.startswith("<python-input-")


def _relative(filename, directory):
    if filename.startswith(directory + "/"):
        return filename[len(directory) + 1:]
    if _is_lesson_file(filename):
        return filename[len(ROOT) + 1:]
    return filename


def _trim(summary, seen):
    if id(summary) in seen:
        return
    seen.add(id(summary))
    summary.stack = traceback.StackSummary.from_list([frame for frame in summary.stack if _ours(frame.filename)])
    for other in (summary.__cause__, summary.__context__, *(getattr(summary, "exceptions", None) or ())):
        if other is not None:
            _trim(other, seen)


def _chain(error):
    seen = set()
    while error is not None and id(error) not in seen:
        seen.add(id(error))
        yield error
        error = error.__cause__ or error.__context__


def _reason(error):
    for item in _chain(error):
        if isinstance(item, InputNotAvailable):
            return "input"
        message = str(item)
        files = [frame.filename for frame in traceback.extract_tb(item.__traceback__)]
        if isinstance(item, RuntimeError) and "start new thread" in message:
            return "threads"
        if "stack switch" in message:
            return "async"
        if "does not support processes" in message or any(part in name for name in files for part in PROCESS_FILES):
            return "process"
        if "TLS not supported" in message or any(part in name for name in files for part in NETWORK_FILES):
            return "network"
    return None


def _describe(error, directory):
    summary = traceback.TracebackException.from_exception(error)
    _trim(summary, set())
    text = "".join(summary.format())
    text = text.replace('File "' + directory + "/", 'File "').replace('File "' + ROOT + "/", 'File "')
    file = ""
    line = 0
    if isinstance(error, SyntaxError) and error.filename and _ours(error.filename):
        file = error.filename
        line = error.lineno or 0
    else:
        frames = [frame for frame in traceback.extract_tb(error.__traceback__) if _ours(frame.filename)]
        if frames:
            file = frames[-1].filename
            line = frames[-1].lineno or 0
    reason = _reason(error)
    hint = HINTS.get(reason)
    if hint:
        text += hint + "\n"
    message = error.msg if isinstance(error, SyntaxError) else str(error)
    return {
        "type": type(error).__name__,
        "message": message,
        "file": _relative(file, directory) if file else "",
        "line": line,
        "traceback": text,
        "reason": reason,
        "hint": hint,
    }


def _exit(error):
    code = error.code
    if code is None:
        exit_code = 0
    elif isinstance(code, int):
        exit_code = code & 0xFF
    else:
        print(code, file=sys.stderr)
        exit_code = 1
    return {"status": "ok", "exitCode": exit_code, "error": None}


def _blocked(result):
    blocked = sorted(_session["blocked"])
    if not blocked:
        return
    result["blocked"] = blocked
    error = result["error"]
    if error and not error["reason"]:
        error.update(reason=blocked[0], hint=HINTS[blocked[0]])
        error["traceback"] += HINTS[blocked[0]] + "\n"
    elif not error and result["exitCode"]:
        print(HINTS[blocked[0]], file=sys.stderr)


def _execute(code, namespace, directory):
    _session["blocked"] = set()
    started = time.time()
    try:
        exec(code(), namespace)
        result = {"status": "ok", "exitCode": 0, "error": None}
    except SystemExit as error:
        result = _exit(error)
    except BaseException as error:
        result = {"status": "error", "exitCode": 1, "error": _describe(error, directory)}
    _blocked(result)
    _flush()
    try:
        _send_figures()
        _send_saved_images(directory, started)
    except Exception as error:
        print(f"The figures could not be drawn: {error}", file=sys.stderr)
        _flush()
    return json.dumps(result)


def run(directory, entry):
    _reset()
    namespace = _enter(directory, entry)
    path = namespace["__file__"]

    def code():
        with open(path, "rb") as handle:
            return compile(handle.read(), path, "exec", dont_inherit=True)

    return _execute(code, namespace, directory)


def evaluate(source):
    if _session["namespace"] is None:
        _reset()
        _enter(ROOT, "")
    number = _session["inputs"]
    _session["inputs"] = number + 1
    filename = f"<python-input-{number}>"
    linecache.cache[filename] = (len(source), None, source.splitlines(True), filename)

    def code():
        tree = ast.parse(source, filename, "exec")
        return compile(ast.Interactive(body=tree.body), filename, "single", dont_inherit=True)

    return _execute(code, _session["namespace"], _session["directory"])


_snapshot()
