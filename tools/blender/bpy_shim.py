"""Runs a Blender script with the `bpy` module (pip install bpy) as `blender` would.

Accepts the arguments the tests pass to Blender: --background, --python-exit-code N,
--python <script>, then `--` and the script's own arguments. Point AGI_R_BLENDER at a small
executable that runs this file with the Python that has bpy installed.
"""
import runpy
import sys


def main():
    args = sys.argv[1:]
    script = args[args.index("--python") + 1]
    rest = args[args.index("--"):] if "--" in args else []
    sys.argv = ["blender", *rest]
    try:
        runpy.run_path(script, run_name="__main__")
    except Exception as error:  # Blender exits with --python-exit-code on a failed script.
        print(f"Script failed: {error}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
