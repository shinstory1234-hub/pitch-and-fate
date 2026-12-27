"""blender -b -t 2 -P art/players.py. Export pivot-local indexed meshes and baked gait."""
import bpy, math, json, pathlib
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
parts={}
def segment(joint,paint,center,size,shape="round",tilt=0):
    if shape=="round": bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6)
    elif shape=="cube":
        bpy.ops.mesh.primitive_cube_add()
        o=bpy.context.object
        mod=o.modifiers.new("soft edge","BEVEL")
        mod.width=.29
        mod.segments=1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    else:bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=1,radius2=float(shape),depth=2)
    obj=bpy.context.object
    obj.name=joint+'-'+paint
    obj.scale=size[0],size[2],size[1]
    obj.location=center[0],-center[2],center[1]
    obj.rotation_euler[1]=tilt
    bpy.context.view_layer.update()
    mesh=obj.data
    mesh.calc_loop_triangles()
    dst=parts.setdefault(joint+'/'+paint,[[],[]])
    base=len(dst[0])//3
    for v in mesh.vertices:
        p=obj.matrix_world@v.co
        dst[0].extend(round(d,3) for d in (p.x,p.z,-p.y))
    for tri in mesh.loop_triangles: dst[1].extend(v+base for v in tri.vertices)
segment("body","shirt",(0,1.25,0),(.314,.34,.211),1.18)
segment("body","trim",(0,1.56,0),(.208,.052,.19),.88)
segment("body","shorts",(0,.897,0),(.343,.137,.235),"cube")
segment("body","trim",(-.18,1.375,.205),(.055,.069,.018),"cube")
segment("body","skin",(0,1.917,.01),(.396,.403,.389),"cube")
segment("body","hair",(0,2.147,-.049),(.441,.214,.44),"cube")
segment("body","hair",(0,1.995,-.248),(.438,.245,.182),"cube")
segment("body","hair",(-.21,2.091,.308),(.213,.093,.108),"cube",-.23)
for sign,joint in [(-1,'L'),(1,'R')]:
    segment("body","hair",(sign*.153,1.926,.401),(.042,.054,.021))
    segment("body","skin",(sign*.394,1.89,.01),(.07,.103,.079))
    segment("arm"+joint,"shirt",(sign*.383,-.066,0),(.145,.188,.176),"cube",sign*.28)
    segment("arm"+joint,"skin",(sign*.469,-.269,.035),(.105,.18,.11),1,sign*.28)
    segment("arm"+joint,"skin",(sign*.504,-.429,.129),(.11,.11,.19),"cube")
    segment("leg"+joint,"shorts",(sign*.176,-.069,0),(.165,.144,.196),"cube")
    segment("leg"+joint,"skin",(sign*.176,-.284,0),(.124,.122,.13),1.08)
    segment("shin"+joint,"trim",(sign*.176,-.176,0),(.095,.179,.105),1.25)
    segment("shin"+joint,"shirt",(sign*.176,-.056,0),(.123,.04,.132),1)
    segment("shin"+joint,"boot",(sign*.176,-.392,.067),(.134,.093,.219),"cube")
    segment("shin"+joint,"trim",(sign*.176,-.449,.086),(.135,.033,.216),"cube")
gait=[]
for name,angles in [('thigh',[0,-.69,-.18,.55,0]),('knee',[.13,.29,.08,.93,.13]),('arm',[0,.63,.03,-.63,0])]:
    bone=bpy.data.objects.new(name,None)
    scene.collection.objects.link(bone)
    for index,value in enumerate(angles):
        bone.rotation_euler.x=value
        bone.keyframe_insert(data_path="rotation_euler",frame=index*6)
    track=[]
    for frame in range(24):
        scene.frame_set(frame)
        track.append(round(bone.rotation_euler.x,4))
    gait.append(track)
path=pathlib.Path(__file__).resolve().parents[1]/"src/season/player.json"
path.write_text(json.dumps({"parts":parts,"gait":gait},separators=(',',':')))
