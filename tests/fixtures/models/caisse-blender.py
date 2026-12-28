# Fabrique caisse-blender.glb : pip install bpy, puis python caisse-blender.py caisse-blender.glb (docs/225).
import bpy, sys, math
out=sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
def img(name,w,h,f):
    i=bpy.data.images.new(name,w,h,alpha=True); px=[]
    for y in range(h):
        for x in range(w): px+=f(x/w,y/h)
    i.pixels=px; i.pack(); return i
# étiquette : quart haut-gauche rouge, haut-droit vert, bas-gauche bleu, bas-droit jaune
quad=img('etiquette',256,256,lambda u,v:[1,0,0,1] if v>.5 and u<.5 else [0,.6,0,1] if v>.5 else [0,0,1,1] if u<.5 else [1,.9,0,1])
tile=img('carrelage',128,128,lambda u,v:[.1,.1,.1,1] if u<.08 or v<.08 else [.8,.8,.75,1])
grid=img('grille',128,128,lambda u,v:[.3,.35,.4,1] if (u*4)%1<.35 or (v*4)%1<.35 else [0,0,0,0])
def mat(name,im,scale=None,alpha=False,tint=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']
    n=t.nodes.new('ShaderNodeTexImage'); n.image=im; t.links.new(n.outputs[0],b.inputs['Base Color'])
    if scale:
        c=t.nodes.new('ShaderNodeTexCoord'); p=t.nodes.new('ShaderNodeMapping'); p.inputs['Scale'].default_value=(scale,scale,1)
        t.links.new(c.outputs['UV'],p.inputs['Vector']); t.links.new(p.outputs[0],n.inputs[0])
    if alpha: t.links.new(n.outputs['Alpha'],b.inputs['Alpha'])
    return m
def cube(name,loc,s,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.scale=s; o.data.materials.append(m); return o
c=cube('Caisse',(0,0,.5),(1,1,1),mat('Etiquette',quad))
# chaque face montre toute l'image
uv=c.data.uv_layers.active.data
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.reset(); bpy.ops.object.mode_set(mode='OBJECT')
d=cube('Dalle',(1.6,0,.1),(1.5,1.5,.2),mat('Carrelage',tile,4))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.reset(); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.mesh.primitive_plane_add(size=1,location=(-1.3,0,.5),rotation=(math.pi/2,0,0)); g=bpy.context.object; g.name='Grille'; g.data.materials.append(mat('Grille',grid,None,True))
plain=bpy.data.materials.new('Peinture unie'); plain.use_nodes=True; plain.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.8,.1,.1,1)
cube('Socle',(0,1.2,.25),(1,.5,.5),plain)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB')
