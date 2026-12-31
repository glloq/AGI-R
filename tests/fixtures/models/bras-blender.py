# Fabrique bras-blender.glb : pip install bpy, puis python bras-blender.py bras-blender.glb (docs/225).
# Un bras à deux os (poids mêlés au coude), une pince posée sur l'os du bout, une image et un relief, deux animations.
import bpy, sys, math
out=sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=24
def img(name,w,h,f,data=False):
    i=bpy.data.images.new(name,w,h,is_data=data); px=[]
    for y in range(h):
        for x in range(w): px+=f(x/w,y/h)
    i.pixels=px; i.pack(); return i
stripes=img('bandes',128,128,lambda u,v:[.95,.7,.05,1] if (v*4)%1<.5 else [.12,.12,.13,1])
# rivets en relief, vert vers le haut (OpenGL), comme Blender les cuit
def rivet(u,v):
    x,y=(u*4)%1*2-1,(v*4)%1*2-1; r=math.hypot(x,y)
    if r>.6: return [.5,.5,1,1]
    nx,ny=x/.75,y/.75; return [nx/2+.5,ny/2+.5,math.sqrt(max(0,1-nx*nx-ny*ny))/2+.5,1]
bumps=img('rivets',128,128,rivet,True)
def mat(name,color,relief,scale):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']
    if color:
        n=t.nodes.new('ShaderNodeTexImage'); n.image=color; t.links.new(n.outputs[0],b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value=(.5,.55,.6,1)
    r=t.nodes.new('ShaderNodeTexImage'); r.image=relief; r.image.colorspace_settings.name='Non-Color'
    k=t.nodes.new('ShaderNodeNormalMap'); k.inputs['Strength'].default_value=scale
    t.links.new(r.outputs[0],k.inputs['Color']); t.links.new(k.outputs[0],b.inputs['Normal']); return m
bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.15,depth=2,location=(0,0,1)); arm=bpy.context.object; arm.name='Bras'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0,0,.8),plane_no=(0,0,1)); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0,0,1),plane_no=(0,0,1)); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0,0,1.2),plane_no=(0,0,1)); bpy.ops.object.mode_set(mode='OBJECT')
arm.data.materials.append(mat('Bandes',stripes,bumps,.8)); bpy.ops.object.transform_apply(location=True)
bpy.ops.mesh.primitive_cube_add(size=.4,location=(0,0,2.2)); grip=bpy.context.object; grip.name='Pince'
grip.data.materials.append(mat('Acier',None,bumps,1.5))
bpy.ops.object.armature_add(location=(0,0,0)); rig=bpy.context.object; rig.name='Armature'
bpy.ops.object.mode_set(mode='EDIT'); e=rig.data.edit_bones; a=e[0]; a.name='Epaule'; a.head=(0,0,0); a.tail=(0,0,1)
c=e.new('Coude'); c.head=(0,0,1); c.tail=(0,0,2); c.parent=a; c.use_connect=True
bpy.ops.object.mode_set(mode='OBJECT')
low,high=arm.vertex_groups.new(name='Epaule'),arm.vertex_groups.new(name='Coude')
for v in arm.data.vertices:
    w=min(1,max(0,(v.co.z-.8)/.4)); low.add([v.index],1-w,'REPLACE'); high.add([v.index],w,'REPLACE')
arm.parent=rig; arm.modifiers.new('Armature','ARMATURE').object=rig
grip.parent=rig; grip.parent_type='BONE'; grip.parent_bone='Coude'; grip.matrix_parent_inverse.identity(); grip.location=(0,.2,0)
bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='POSE')
rig.animation_data_create()
for name,bone,angle in (('Plier','Coude',90),('Pencher','Epaule',45)):
    act=bpy.data.actions.new(name); rig.animation_data.action=act
    for p in rig.pose.bones: p.rotation_mode='XYZ'; p.rotation_euler=(0,0,0)
    p=rig.pose.bones[bone]
    for frame,value in ((1,0),(25,angle)): p.rotation_euler=(math.radians(value),0,0); p.keyframe_insert('rotation_euler',frame=frame)
    s=rig.animation_data.nla_tracks.new(); s.name=name; s.strips.new(name,1,act); rig.animation_data.action=None
for p in rig.pose.bones: p.rotation_euler=(0,0,0)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animation_mode='NLA_TRACKS')
