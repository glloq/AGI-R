"""Round-trip an AGI-R texture pack through Blender's built-in glTF operators.

Usage: blender --background --python tools/blender/texture_roundtrip.py -- agi-r-textures-v1.glb edited.glb
Checks the stable texture ids (custom property `agirTexture`), repaints the first picture like an
artist would (inverted colours), and re-exports with custom properties so Studio can import it.
"""
import sys
from pathlib import Path

import bpy


def main():
    source, output = (str(Path(value).resolve()) for value in sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if bpy.ops.import_scene.gltf(filepath=source) != {"FINISHED"}:
        raise RuntimeError("GLB import failed")

    planes = [obj for obj in bpy.context.scene.objects if "agirTexture" in obj]
    ids = {obj["agirTexture"] for obj in planes}
    if not planes or len(ids) != len(planes):
        raise RuntimeError("Missing or duplicate texture ids after import")

    plane = planes[0]
    images = [node.image for slot in plane.material_slots if slot.material and slot.material.node_tree
              for node in slot.material.node_tree.nodes if node.type == "TEX_IMAGE" and node.image]
    if not images:
        raise RuntimeError("Texture plane has no image")
    image = images[0]
    pixels = list(image.pixels)
    for index in range(0, len(pixels), 4):
        for channel in range(3):
            pixels[index + channel] = 1.0 - pixels[index + channel]
    image.pixels = pixels
    image.update()
    image.pack()

    if bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_extras=True) != {"FINISHED"}:
        raise RuntimeError("GLB export failed")


if __name__ == "__main__":
    main()
