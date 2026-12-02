"""Round-trips an imported model (docs/37) through Blender's glTF operators, as an artist would.

Usage: blender --background --python tools/blender/model_roundtrip.py -- <input.glb> <output.glb>

The input comes from « Exporter GLB » of « Modèles importés »: the root carries the AGI-R
settings (agirModel) and each moving part its id (agirPart). The script checks they survived the
import, renames the lid pivot (the game must find it by its id), reshapes the lid and exports.
"""
import json
import sys
from pathlib import Path

import bpy


def main():
    source, output = (str(Path(value).resolve()) for value in sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if bpy.ops.import_scene.gltf(filepath=source) != {"FINISHED"}:
        raise RuntimeError("GLB import failed")
    objects = list(bpy.context.scene.objects)
    roots = [obj for obj in objects if "agirModel" in obj]
    if len(roots) != 1:
        raise RuntimeError("AGI-R settings (agirModel) lost on import")
    manifest = json.loads(roots[0]["agirModel"])
    parts = {obj.get("agirPart"): obj for obj in objects if "agirPart" in obj}
    if sorted(parts) != sorted(part["id"] for part in manifest["parts"]):
        raise RuntimeError(f"Part ids lost on import: {sorted(parts)}")
    hinge = parts["couvercle"]
    hinge.name = "Charniere_v2"
    for child in hinge.children:
        child.scale.x *= 0.9
    if bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_extras=True, export_animations=True) != {"FINISHED"}:
        raise RuntimeError("GLB export failed")


if __name__ == "__main__":
    main()
