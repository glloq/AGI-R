"""AGI-R — Blender add-on for imported models (docs/37).

Install: Edit › Preferences › Add-ons › Install from Disk… and pick this file. The panel « AGI-R »
appears in the 3D view sidebar (N). It writes the same custom properties the game reads
(glTF extras) and checks the budgets before export; the GLB is then imported in AGI-R Lab with
« Charger › Modèles importés › Importer un modèle 3D… ». The game never runs anything from the
file: the add-on only helps to name things and to export with the right options.

- Rôle of the active object: visible, collision (COL_), pivot (turns), slide, ignored.
- Axis and travel of a pivot (degrees) or slide (metres), in glTF axes (Y up).
- « Vérifier » reports what AGI-R would refuse: triangles, meshes, size, clips.
- « Exporter pour AGI-R » writes a .glb with custom properties and animations.
"""
import math

import bpy
import mathutils
from bpy.props import EnumProperty, FloatProperty, StringProperty

bl_info = {
    "name": "AGI-R — modèles importés",
    "author": "AGI-R",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "Vue 3D › Barre latérale › AGI-R",
    "description": "Rôles, pivots et export GLB vérifié pour AGI-R Lab",
    "category": "Import-Export",
}

# Same budgets as src/content/model-manifest.ts (MODEL_LIMITS).
LIMITS = {"triangles": 8000, "meshes": 24, "max_size": 10.0, "clips": 8, "clip_seconds": 30.0}
ROLES = [
    ("mesh", "Visible", "Géométrie dessinée"),
    ("collider", "Collision (COL_)", "Boîte de collision invisible en jeu"),
    ("pivot", "Pivot (tourne)", "Pièce qui tourne autour de son origine"),
    ("slide", "Glissière", "Pièce qui glisse le long d'un axe"),
    ("ignored", "Ignoré", "Laissé de côté par AGI-R"),
]
PREFIX = {"collider": "COL_", "pivot": "PIVOT_", "slide": "SLIDE_", "ignored": "INT_"}
AXES = [("x", "X", "Gauche-droite"), ("y", "Y (haut, glTF)", "Verticale du jeu (Z de Blender)"), ("z", "Z (avant, glTF)", "Avant-arrière du jeu (−Y de Blender)")]


def role_of(obj):
    role = obj.get("agirRole")
    if role in {"mesh", "collider", "pivot", "slide"}:
        return role
    for key, prefix in (("collider", "COL_"), ("pivot", "PIVOT_"), ("slide", "SLIDE_")):
        if obj.name.upper().startswith(prefix):
            return key
    if obj.name.upper().split("_")[0] in {"INT", "SOCKET", "ANCHOR"} or obj.name.upper().startswith(("LOD1_", "LOD2_", "LOD3_")):
        return "ignored"
    return "mesh"


def apply_role(obj, role, axis, travel):
    """Writes the role as custom properties (and the name prefix of the convention)."""
    base = obj.name
    for prefix in ("COL_", "PIVOT_", "SLIDE_", "INT_"):
        if base.upper().startswith(prefix):
            base = base[len(prefix):]
    obj.name = PREFIX.get(role, "") + base
    for key in ("agirRole", "agirAxis", "agirTravel"):
        if key in obj:
            del obj[key]
    if role in {"collider", "pivot", "slide"}:
        obj["agirRole"] = role
    if role in {"pivot", "slide"}:
        obj["agirAxis"] = axis
        obj["agirTravel"] = float(travel)
    if role == "collider":
        obj.display_type = "WIRE"


def check_scene(scene):
    """What AGI-R would refuse or warn about, as (level, text) pairs. Mirrors analyseModel."""
    issues = []
    triangles = 0
    meshes = 0
    visible = [obj for obj in scene.objects if role_of(obj) not in {"collider", "ignored"}]
    depsgraph = bpy.context.evaluated_depsgraph_get()
    low = [math.inf] * 3
    high = [-math.inf] * 3
    for obj in visible:
        if obj.type != "MESH":
            continue
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        triangles += len(mesh.loop_triangles)
        meshes += max(1, len(obj.material_slots))
        for corner in obj.bound_box:
            world = obj.matrix_world @ mathutils.Vector(corner)
            for k in range(3):
                low[k] = min(low[k], world[k])
                high[k] = max(high[k], world[k])
        evaluated.to_mesh_clear()
    if triangles == 0:
        issues.append(("ERROR", "Aucune géométrie visible."))
    if triangles > LIMITS["triangles"]:
        issues.append(("ERROR", f"{triangles} triangles : {LIMITS['triangles']} au plus."))
    if meshes > LIMITS["meshes"]:
        issues.append(("ERROR", f"{meshes} maillages ou matériaux : {LIMITS['meshes']} au plus."))
    if triangles and max(high[k] - low[k] for k in range(3)) > LIMITS["max_size"]:
        issues.append(("ERROR", f"Plus de {LIMITS['max_size']} m de côté (1 unité = 1 m)."))
    actions = [action for action in bpy.data.actions if action.users]
    if len(actions) > LIMITS["clips"]:
        issues.append(("ERROR", f"{len(actions)} clips : {LIMITS['clips']} au plus."))
    fps = scene.render.fps / scene.render.fps_base
    for action in actions:
        start, end = action.frame_range
        if (end - start) / fps > LIMITS["clip_seconds"]:
            issues.append(("ERROR", f"Clip « {action.name} » de plus de {LIMITS['clip_seconds']} s."))
    ignored = [obj.name for obj in scene.objects if role_of(obj) == "ignored"]
    if ignored:
        issues.append(("WARNING", f"Laissés de côté par AGI-R : {', '.join(ignored)}."))
    for obj in scene.objects:
        if role_of(obj) in {"pivot", "slide"} and obj.get("agirAxis") is None:
            issues.append(("WARNING", f"{obj.name} : axe non précisé (X par défaut dans le jeu)."))
    return issues, triangles, meshes


def export_glb(filepath):
    return bpy.ops.export_scene.gltf(
        filepath=filepath, export_format="GLB", export_extras=True, export_animations=True,
        export_animation_mode="ACTIONS", export_yup=True,
    )


class AGIR_OT_set_role(bpy.types.Operator):
    bl_idname = "agir.set_role"
    bl_label = "Appliquer le rôle"
    bl_description = "Écrit le rôle, l'axe et la course dans les propriétés personnalisées de l'objet actif"
    bl_options = {"REGISTER", "UNDO"}

    role: EnumProperty(name="Rôle", items=ROLES, default="mesh")
    axis: EnumProperty(name="Axe", items=AXES, default="x")
    travel: FloatProperty(name="Course", description="Degrés (pivot) ou mètres (glissière)", default=90.0)

    def execute(self, context):
        obj = context.active_object
        if obj is None:
            self.report({"ERROR"}, "Aucun objet actif.")
            return {"CANCELLED"}
        apply_role(obj, self.role, self.axis, self.travel)
        return {"FINISHED"}


class AGIR_OT_check(bpy.types.Operator):
    bl_idname = "agir.check"
    bl_label = "Vérifier pour AGI-R"
    bl_description = "Signale ce que l'importateur d'AGI-R refuserait"

    def execute(self, context):
        issues, triangles, meshes = check_scene(context.scene)
        for level, text in issues:
            self.report({level}, text)
        errors = [text for level, text in issues if level == "ERROR"]
        context.scene["agirCheck"] = "; ".join(errors) if errors else f"OK · {triangles} triangles · {meshes} maillages"
        self.report({"INFO"}, context.scene["agirCheck"])
        return {"CANCELLED"} if errors else {"FINISHED"}


class AGIR_OT_export(bpy.types.Operator):
    bl_idname = "agir.export"
    bl_label = "Exporter pour AGI-R"
    bl_description = "Vérifie puis exporte en .glb avec propriétés personnalisées et animations"

    filepath: StringProperty(subtype="FILE_PATH")

    def invoke(self, context, event):
        context.window_manager.fileselect_add(self)
        return {"RUNNING_MODAL"}

    def execute(self, context):
        issues, _, _ = check_scene(context.scene)
        errors = [text for level, text in issues if level == "ERROR"]
        if errors:
            for text in errors:
                self.report({"ERROR"}, text)
            return {"CANCELLED"}
        path = self.filepath if self.filepath.lower().endswith(".glb") else self.filepath + ".glb"
        return export_glb(path)


class AGIR_PT_panel(bpy.types.Panel):
    bl_label = "AGI-R"
    bl_idname = "AGIR_PT_panel"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "AGI-R"

    def draw(self, context):
        layout = self.layout
        obj = context.active_object
        if obj is not None:
            labels = {key: label for key, label, _ in ROLES}
            layout.label(text=f"{obj.name} · {labels[role_of(obj)]}")
            for role, label, _ in ROLES:
                operator = layout.operator("agir.set_role", text=label)
                operator.role = role
                operator.axis = obj.get("agirAxis", "x")
                operator.travel = obj.get("agirTravel", 90.0 if role == "pivot" else 0.2)
            if role_of(obj) in {"pivot", "slide"}:
                layout.prop(obj, '["agirAxis"]', text="Axe (x, y, z)")
                layout.prop(obj, '["agirTravel"]', text="Course")
        layout.separator()
        layout.operator("agir.check")
        if "agirCheck" in context.scene:
            layout.label(text=str(context.scene["agirCheck"]))
        layout.operator("agir.export")


CLASSES = (AGIR_OT_set_role, AGIR_OT_check, AGIR_OT_export, AGIR_PT_panel)


def register():
    for cls in CLASSES:
        bpy.utils.register_class(cls)


def unregister():
    for cls in reversed(CLASSES):
        bpy.utils.unregister_class(cls)


if __name__ == "__main__":
    register()
