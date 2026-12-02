"""Headless check of the AGI-R add-on (docs/37): roles, budget check and export.

Usage: blender --background --python tools/blender/test_addon.py -- <output.glb>
"""
import runpy
import sys
from pathlib import Path

import bpy


def main():
    output = str(Path(sys.argv[sys.argv.index("--") + 1]).resolve())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon = runpy.run_path(str(Path(__file__).with_name("agir_addon.py")))
    addon["register"]()
    try:
        bpy.ops.mesh.primitive_cube_add(size=0.4, location=(0, 0, 0.2))
        bpy.context.active_object.name = "Caisse"
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.42))
        lid = bpy.context.active_object
        lid.name = "Couvercle"
        lid.scale = (0.4, 0.4, 0.04)
        bpy.ops.mesh.primitive_cube_add(size=0.4, location=(0, 0, 0.2))
        bpy.context.active_object.name = "Boite"
        bpy.ops.mesh.primitive_cube_add(size=0.05, location=(0, -0.22, 0.2))
        bpy.context.active_object.name = "Poignee"
        scene = bpy.context.scene
        for name, role, axis, travel in (("Couvercle", "pivot", "x", -90.0), ("Boite", "collider", "x", 0.0), ("Poignee", "ignored", "x", 0.0)):
            bpy.context.view_layer.objects.active = scene.objects[name]
            if bpy.ops.agir.set_role(role=role, axis=axis, travel=travel) != {"FINISHED"}:
                raise RuntimeError(f"set_role failed on {name}")
        names = sorted(obj.name for obj in scene.objects)
        if names != ["COL_Boite", "Caisse", "INT_Poignee", "PIVOT_Couvercle"]:
            raise RuntimeError(f"Unexpected names {names}")
        pivot = scene.objects["PIVOT_Couvercle"]
        if pivot["agirRole"] != "pivot" or pivot["agirAxis"] != "x" or pivot["agirTravel"] != -90.0:
            raise RuntimeError("Pivot properties missing")
        if bpy.ops.agir.check() != {"FINISHED"} or not str(scene["agirCheck"]).startswith("OK"):
            raise RuntimeError(f"Check refused a valid model: {scene.get('agirCheck')}")
        if bpy.ops.agir.export(filepath=output) != {"FINISHED"}:
            raise RuntimeError("Export failed")
        # Over budget: refused by the check and by the export (an ERROR report raises in background mode).
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, location=(1, 0, 0.5))
        for name, run in (("check", lambda: bpy.ops.agir.check()), ("export", lambda: bpy.ops.agir.export(filepath=output + ".refus.glb"))):
            try:
                refused = run() == {"CANCELLED"}
            except RuntimeError as error:
                refused = "triangles" in str(error)
            if not refused:
                raise RuntimeError(f"{name} accepted a model over budget")
        if Path(output + ".refus.glb").exists():
            raise RuntimeError("A refused model was written")
    finally:
        addon["unregister"]()


if __name__ == "__main__":
    main()
