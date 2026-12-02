"""Builds the imported-model fixtures (docs/36) with Blender's own glTF exporter.

Usage: blender --background --python tools/blender/make_model_fixtures.py -- <output dir>

- borne.glb: a simple decor (two meshes, no convention): lot P3a.
- coffre.glb: a chest with a lid (PIVOT_Couvercle, hinge at the back), a drawer (SLIDE_Tiroir),
  a collision box (COL_Corps), an unsupported INT_ node and a clip « Tourne » that spins a fan
  (lots P3b and P3c). 1 unit = 1 metre, Blender Z-up converted by the exporter.
"""
import math
import sys
from pathlib import Path

import bpy


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def box(name, size, location, parent=None, color=(0.6, 0.6, 0.6, 1)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.name = f"{name}_mesh"
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    material = bpy.data.materials.new(f"{name}_mat")
    material.diffuse_color = color
    material.use_nodes = True
    material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = color
    obj.data.materials.append(material)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def empty(name, location, parent=None):
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=location)
    obj = bpy.context.active_object
    obj.name = name
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def export(path):
    result = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_extras=True, export_animations=True,
        export_animation_mode="ACTIONS", export_apply=False,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Export failed: {path}")


def borne(out):
    reset()
    base = box("Socle", (0.3, 0.3, 0.1), (0, 0, 0.05), color=(0.2, 0.25, 0.3, 1))
    box("Colonne", (0.12, 0.12, 0.8), (0, 0, 0.5), parent=base, color=(0.85, 0.55, 0.1, 1))
    export(out / "borne.glb")


def coffre(out):
    reset()
    root = empty("Coffre", (0, 0, 0))
    box("Corps", (0.6, 0.4, 0.3), (0, 0, 0.15), parent=root, color=(0.55, 0.35, 0.18, 1))
    # The lid turns around its hinge: the empty sits on the back top edge (Blender +Y is the back).
    hinge = empty("PIVOT_Couvercle", (0, 0.2, 0.3), parent=root)
    hinge["agirAxis"] = "x"
    hinge["agirTravel"] = -100.0
    box("Couvercle", (0.6, 0.4, 0.06), (0, 0, 0.33), parent=hinge, color=(0.45, 0.28, 0.14, 1))
    # The drawer slides out of the front (Blender −Y, glTF +Z).
    drawer = box("SLIDE_Tiroir", (0.4, 0.3, 0.08), (0, -0.06, 0.08), parent=root, color=(0.7, 0.7, 0.72, 1))
    drawer["agirAxis"] = "z"
    drawer["agirTravel"] = 0.25
    collider = box("COL_Corps", (0.6, 0.4, 0.3), (0, 0, 0.15), parent=root)
    collider.display_type = "WIRE"
    box("INT_Poignee", (0.1, 0.02, 0.03), (0, -0.21, 0.08), parent=root)
    # A small fan on the side, spun by the clip « Tourne » (one turn per second).
    fan = box("Ventilateur", (0.02, 0.16, 0.03), (0.31, 0, 0.15), parent=root, color=(0.3, 0.8, 0.9, 1))
    fan.rotation_mode = "XYZ"
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 25
    bpy.context.scene.render.fps = 24
    fan.rotation_euler = (0, 0, 0)
    fan.keyframe_insert(data_path="rotation_euler", frame=1)
    fan.rotation_euler = (2 * math.pi, 0, 0)
    fan.keyframe_insert(data_path="rotation_euler", frame=25)
    fan.animation_data.action.name = "Tourne"
    export(out / "coffre.glb")


def main():
    out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    borne(out)
    coffre(out)


if __name__ == "__main__":
    main()
