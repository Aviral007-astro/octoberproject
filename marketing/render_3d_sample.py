import bpy, math, os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene
s.render.engine='BLENDER_WORKBENCH'
s.display.shading.light='STUDIO';s.display.shading.studiolight_rotate_z=0.5
s.display.shading.color_type='MATERIAL';s.display.shading.show_shadows=True
s.display.shading.show_cavity=True;s.display.shading.cavity_type='BOTH'
s.display.shading.curvature_ridge_factor=1.5;s.display.shading.curvature_valley_factor=1.2
s.display.shading.show_specular_highlight=True
s.display.shading.background_type='WORLD';s.world.color=(.82,.82,.78)
s.render.resolution_x=540;s.render.resolution_y=960;s.render.resolution_percentage=100
s.render.fps=18;s.frame_start=1;s.frame_end=144
s.render.image_settings.file_format='PNG';os.makedirs('sample/frames',exist_ok=True);s.render.filepath='sample/frames/'
def mat(name,col):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);return m
gold=mat('October gold',(.95,.64,.06));blue=mat('cobalt',(.12,.24,.65));cream=mat('cream',(.95,.94,.88));ink=mat('ink',(.035,.045,.055));skin=mat('skin',(.78,.51,.31));lilac=mat('lilac',(.55,.42,.77));red=mat('mouth',(.62,.05,.07));green=mat('plant',(.12,.35,.19))
def cube(name,loc,scale,m,bevel=.05):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if bevel:mod=o.modifiers.new('rounded edges','BEVEL');mod.width=bevel;mod.segments=3;o.modifiers.new('normals','WEIGHTED_NORMAL')
 return o
def sphere(name,loc,scale,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 return o
def txt(body,loc,size,m):
 bpy.ops.object.text_add(location=loc,rotation=(math.pi/2,0,0));o=bpy.context.object;o.data.body=body;o.data.size=size;o.data.extrude=.001;o.data.materials.append(m);return o
cube('floor',(0,0,-.1),(14,14,.2),cream)
cube('backwall',(0,3,3),(14,.15,6),lilac)
# layered writing-room set
for x in [-2.7,2.7]:
 cube('shelf',(x,2.65,2),(1.7,.5,.12),cream)
 for i in range(7):
  cube('book',(x-.68+i*.21,2.65,2.35),(.16,.32,.5+.12*math.sin(i)),[blue,gold,cream][i%3])
cube('rug',(0,0,.02),(4.5,3.8,.025),blue,.02)
cube('desk',(0,-.65,1.32),(2.8,1.5,.16),cream)
for x in [-1.2,1.2]:
 for y in [-1.2,-.05]:cube('desk leg',(x,y,.65),(.12,.12,1.3),gold)
cube('chair back',(0,.95,1.65),(1.05,.15,1.3),blue)
cube('seat',(0,.55,.9),(1.1,.9,.14),blue)
cube('body',(0,.45,1.77),(1.05,.6,.95),gold,.12)
cube('left thigh',(-.28,.1,.92),(.43,.85,.42),blue)
cube('right thigh',(.28,.1,.92),(.43,.85,.42),blue)
for x in [-.3,.3]:
 cube('shin',(x,-.2,.5),(.38,.38,.7),blue)
 cube('shoe',(x,-.35,.19),(.44,.7,.24),ink)
head=cube('head',(0,.4,2.62),(.95,.7,.86),skin,.18)
sphere('hat dome',(0,.45,3.03),(.57,.46,.32),blue)
cube('hat cuff',(0,.35,2.98),(1.08,.8,.2),blue,.08)
for x in [-.19,.19]:
 sphere('eye',(x,.035,2.69),(.075,.025,.095),ink)
 sphere('glint',(x-.02,.009,2.725),(.018,.008,.022),cream)
cube('smile',(0,.035,2.41),(.28,.03,.1),ink,.045)
# flower badge on beanie
for i in range(7):
 a=i*math.tau/7;sphere('petal',(.095*math.cos(a),-.065,3.01+.095*math.sin(a)),(.06,.025,.06),gold)
sphere('flower center',(0,-.09,3.01),(.04,.02,.04),ink)
arms=[]
for x in [-.68,.68]:
 arm=cube('sleeve',(x,.04,1.91),(.4,.5,.7),gold,.09);arms.append(arm)
 hand=cube('hand',(x,-.55,1.6),(.35,.42,.28),skin,.09);arms.append(hand)
cube('keyboard',(0,-.75,1.44),(1.6,.5,.06),ink,.03)
for row in range(3):
 for i in range(12):cube('key',(-.7+i*.125,-.9+row*.14,1.49),(.09,.1,.035),cream,.008)
# screen toward viewer; reveal meaningful manuscript
cube('screen case',(0,-1.15,2.0),(1.85,.1,1.05),blue)
cube('screen glass',(0,-1.21,2.0),(1.68,.015,.9),cream,.025)
txt('The',(-.61,-1.235,2.06),.23,ink)
txt('1 WORD',(-.6,-1.235,1.69),.095,blue)
# pot and flower
cube('pot',(1,-.45,1.57),(.3,.3,.38),lilac)
cube('stem',(1,-.45,1.94),(.035,.035,.45),green)
for i in range(7):
 a=i*math.tau/7;sphere('desk flower',(1+.12*math.cos(a),-.45,2.18+.12*math.sin(a)),(.085,.04,.085),gold)
sphere('center',(1,-.5,2.18),(.055,.025,.055),ink)
# scattered manuscript papers
for i in range(5):
 p=cube('paper',(-1+.15*i,-.35+.07*i,1.43+i*.012),(.5,.65,.01),cream,.002);p.rotation_euler.z=.1*i
# float expressive sweat beads while typing
for i in range(3):
 ob=sphere('sweat',(.65+i*.14,.03,2.7+i*.13),(.04,.025,.09),blue)
 for frame in [1,35,36,85,86,144]:
  ob.scale=(.04,.025,.09) if 36<=frame<=85 else (.001,.001,.001);ob.keyframe_insert(data_path='scale',frame=frame)
# type arms with actual changing motion
for frame in range(1,145):
 t=frame/18
 for i,ob in enumerate(arms):
  if 'hand' in ob.name:
   ob.location.z=1.62+(abs(math.sin(t*17+i*2))*.17 if 36<=frame<=90 else .02)
   ob.keyframe_insert(data_path='location',frame=frame)
# camera cuts (front face, high angle hands, page punchline)
bpy.ops.object.empty_add(location=(0,.2,2.55));target=bpy.context.object
bpy.ops.object.camera_add();cam=bpy.context.object;s.camera=cam;cam.data.lens=42
track=cam.constraints.new('TRACK_TO');track.target=target;track.track_axis='TRACK_NEGATIVE_Z';track.up_axis='UP_Y'
poses=[(1,(0,-3.7,2.7),(0,.25,2.65)),(35,(0,-3.3,2.7),(0,.25,2.65)),(36,(2.9,-3.3,3.8),(0,-.15,1.9)),(90,(2.6,-3.2,3.6),(0,-.15,1.9)),(91,(0,-3.25,2.55),(0,-1.15,2)),(144,(0,-2.7,2.45),(0,-1.15,2))]
for fr,pos,tar in poses:
 cam.location=pos;target.location=tar;cam.keyframe_insert(data_path='location',frame=fr);target.keyframe_insert(data_path='location',frame=fr)
for ob in [cam,target]:
 for fc in ob.animation_data.action.fcurves:
  for kp in fc.keyframe_points:kp.interpolation='LINEAR'
# constant switching between shots
for ob in [cam,target]:
 for fc in ob.animation_data.action.fcurves:
  for kp in fc.keyframe_points:
   if int(kp.co.x) in [35,90]:kp.interpolation='CONSTANT'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('sample/OctoberSample.blend'))
bpy.ops.render.render(animation=True)
