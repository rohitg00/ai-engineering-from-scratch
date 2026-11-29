import json
import os
import runpy
import sys
import traceback


def _lesson_frames(error, directory):
    frames = []
    for frame in traceback.extract_tb(error.__traceback__):
        if frame.filename.startswith(directory):
            frames.append(frame)
    return frames


def _describe(error, directory):
    frames = _lesson_frames(error, directory)
    file = ""
    line = 0
    if isinstance(error, SyntaxError) and error.filename and error.filename.startswith(directory):
        file = os.path.relpath(error.filename, directory)
        line = error.lineno or 0
    elif frames:
        file = os.path.relpath(frames[-1].filename, directory)
        line = frames[-1].lineno or 0
    lines = ["Traceback (most recent call last):\n"]
    for frame in frames:
        shown = os.path.relpath(frame.filename, directory)
        lines.append(f'  File "{shown}", line {frame.lineno}, in {frame.name}\n')
        if frame.line:
            lines.append(f"    {frame.line.strip()}\n")
    lines.extend(traceback.format_exception_only(type(error), error))
    return {
        "type": type(error).__name__,
        "message": str(error),
        "file": file,
        "line": line,
        "traceback": "".join(lines),
    }


def run(directory, entry):
    old_cwd = os.getcwd()
    old_path = list(sys.path)
    old_argv = list(sys.argv)
    before = set(sys.modules)
    result = {"status": "ok", "exitCode": 0, "error": None}
    os.chdir(directory)
    sys.path.insert(0, directory)
    sys.argv = [entry]
    try:
        runpy.run_path(os.path.join(directory, entry), run_name="__main__")
    except SystemExit as error:
        code = error.code
        if code not in (None, 0):
            result["exitCode"] = code if isinstance(code, int) else 1
            if not isinstance(code, int):
                print(code, file=sys.stderr)
    except BaseException as error:
        info = _describe(error, directory)
        print(info["traceback"], file=sys.stderr, end="")
        result = {"status": "error", "exitCode": 1, "error": info}
    finally:
        try:
            sys.stdout.flush()
            sys.stderr.flush()
        except Exception:
            pass
        os.chdir(old_cwd)
        sys.path[:] = old_path
        sys.argv[:] = old_argv
        for name in set(sys.modules) - before:
            module = sys.modules.get(name)
            origin = getattr(module, "__file__", None) or ""
            if origin.startswith(directory):
                del sys.modules[name]
    return json.dumps(result)
