"""Round-trip the AGI-R low-poly kit pack through Blender's built-in glTF operators.

Usage: blender --background --python tools/blender/kit_roundtrip.py -- agi-r-kit-v1.glb edited.glb
Checks the stable asset ids and indicator marks, edits one asset like an artist would, and
re-exports with custom properties (glTF extras) so Studio can import the pack again.
"""
import sys
from pathlib import Path

import bpy


def main():
    source, output = (str(Path(value).resolve()) for value in sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if bpy.ops.import_scene.gltf(filepath=source) != {"FINISHED"}:
        raise RuntimeError("GLB import failed")

    roots = [obj for obj in bpy.context.scene.objects if "agirAsset" in obj]
    assets = {obj["agirAsset"] for obj in roots}
    if len(assets) != len(roots) or not {"barrel", "signal-lamp", "crank", "server-rack"} <= assets:
        raise RuntimeError("Missing or duplicate kit asset ids after import")

    lamp = next(obj for obj in roots if obj["agirAsset"] == "signal-lamp")
    if not any("agirIndicator" in child for child in lamp.children_recursive):
        raise RuntimeError("Indicator mark lost on the signal lamp")

    # Artist edit: slim the barrel. It stays inside its reference box, so Studio accepts it.
    barrel = next(obj for obj in roots if obj["agirAsset"] == "barrel")
    meshes = [child for child in barrel.children_recursive if child.type == "MESH"]
    if not meshes:
        raise RuntimeError("Barrel has no mesh")
    for mesh in meshes:
        mesh.scale.x *= 0.85

    if bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_extras=True) != {"FINISHED"}:
        raise RuntimeError("GLB export failed")


if __name__ == "__main__":
    main()
