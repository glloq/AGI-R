"""Round-trip an AGI-R GLB through Blender's built-in glTF operators."""
import sys
from pathlib import Path

import bpy


def main():
    source, output = (str(Path(value).resolve()) for value in sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if bpy.ops.import_scene.gltf(filepath=source) != {"FINISHED"}:
        raise RuntimeError("GLB import failed")

    tagged = [obj for obj in bpy.context.scene.objects if "agirId" in obj]
    ids = {obj["agirId"] for obj in tagged}
    if len(ids) != len(tagged) or not {"gate", "control", "indicator"} <= ids:
        raise RuntimeError("Missing or duplicate AGI-R IDs after import")

    gate = next(obj for obj in tagged if obj["agirId"] == "gate")
    if not gate.children:
        raise RuntimeError("Gate hierarchy was lost")
    gate.children[0].scale.x *= 0.9
    if bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_extras=True) != {"FINISHED"}:
        raise RuntimeError("GLB export failed")


if __name__ == "__main__":
    main()
