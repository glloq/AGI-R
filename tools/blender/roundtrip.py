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
    if not tagged or len(ids) != len(tagged):
        raise RuntimeError("Missing or duplicate AGI-R IDs after import")
    # The reference room of the 2D plan keeps its known roots.
    if "gate" in ids and not {"control", "indicator"} <= ids:
        raise RuntimeError("Missing AGI-R IDs of the reference room")

    # Remodel one mesh: the gate of the reference room, otherwise the first root with a child.
    edited = next((obj for obj in tagged if obj["agirId"] == "gate"), None) or next((obj for obj in tagged if obj.children), None)
    if edited is None or not edited.children:
        raise RuntimeError("Entity hierarchy was lost")
    edited.children[0].scale.x *= 0.9
    if bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_extras=True) != {"FINISHED"}:
        raise RuntimeError("GLB export failed")


if __name__ == "__main__":
    main()
