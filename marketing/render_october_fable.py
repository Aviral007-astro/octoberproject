"""Original October shadow theatre. No borrowed film footage, music, or characters."""
import os, math, random, subprocess, json, wave, base64, io, asyncio
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H,FPS=720,1280,24
OUT=Path("october-fable");OUT.mkdir(exist_ok=True)
random.seed(11)
INK=(36,30,31); GOLD=(225,163,61); CREAM=(245,225,184)
DURS=[5.8,5.8,4.8,5.6,6.2,5.5,6.2,6.3,5.8]
LINES=[
"This town sold every story it had. For a number.",
"The people fed their words to a great golden machine.",
"It gave them applause. And always asked for more.",
"But one girl kept the stories nobody clapped for.",
"The unfinished poem. The strange little song. The letter never sent.",
"Then, one night, the numbers vanished. The town fell silent.",
"She opened her notebook. And the forgotten words began to bloom.",
"People followed them. Not to watch her. To make something together.",
"Some stories don't need a million eyes. Just the right ones. October."]
SUBS=[
["This town sold every story it had.","For a number."],
["They fed their words","to a great golden machine."],
["It gave them applause.","And always asked for more."],
["One girl kept the stories","nobody clapped for."],
["The unfinished poem. The strange song.","The letter never sent."],
["One night, the numbers vanished.","The town fell silent."],
["She opened her notebook.","The forgotten words began to bloom."],
["Not to watch her.","To make something together."],
["Some stories don't need a million eyes.","Just the right ones."]]
START=np.cumsum([0]+DURS).tolist();TOTAL=sum(DURS)
serif="/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
sans="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
def font(n,kind=serif):return ImageFont.truetype(kind,n)
rng=np.random.default_rng(72)
yy,xx=np.mgrid[0:H,0:W]
rad=np.sqrt(((xx-W*.5)/(W*.85))**2+((yy-H*.43)/(H*.8))**2)
noise=rng.normal(0,1.65,(H,W))
textures=[]
for bg in [(211,180,132),(200,165,115),(197,157,105),(209,184,143),(192,164,125),(88,100,117),(195,174,134),(215,187,137),(230,208,164)]:
    arr=np.clip(np.array(bg)[None,None,:]-rad[:,:,None]*42+noise[:,:,None],0,255).astype("uint8")
    textures.append(Image.fromarray(arr))
def ease(x):x=max(0,min(1,x));return x*x*(3-2*x)
def txt(d,xy,s,size=26,fill=CREAM,anchor="mm",kind=serif):d.text(xy,s,font=font(size,kind),fill=fill,anchor=anchor)
def poly(d,p,c):d.polygon([(int(x),int(y)) for x,y in p],fill=c)
def flower(d,x,y,r,col=GOLD,turn=0):
    for j in range(7):
        a=j*math.tau/7+turn;cx=x+math.cos(a)*r*.6;cy=y+math.sin(a)*r*.6
        d.ellipse((cx-r*.43,cy-r*.43,cx+r*.43,cy+r*.43),fill=col)
    d.ellipse((x-r*.25,y-r*.25,x+r*.25,y+r*.25),fill=INK)
def bird(d,x,y,s,t,c=INK):
    f=math.sin(t*7)*s*.7
    d.line([(x-s,y-f),(x,y),(x+s,y-f)],fill=c,width=max(1,int(s*.14)))
def page(d,x,y,s,a=0,c=CREAM):
    p=[(-s*.55,-s*.7),(s*.45,-s*.6),(s*.55,s*.7),(-s*.45,s*.6)]
    def tr(p):return [(x+u*math.cos(a)-v*math.sin(a),y+u*math.sin(a)+v*math.cos(a)) for u,v in p]
    poly(d,tr(p),c)
    for j in range(3):d.line(tr([(-s*.25,-s*.3+j*s*.2),(s*.25,-s*.3+j*s*.2)]),fill=(113,87,59),width=1)
def tree(d,x,y,s,seed=0,c=INK,t=0):
    rr=random.Random(seed)
    def limb(x,y,l,a,level):
        nx=x+math.cos(a)*l;ny=y+math.sin(a)*l
        d.line((x,y,nx,ny),fill=c,width=max(1,int(level*s*.8)))
        if level>0:
            limb(nx,ny,l*rr.uniform(.61,.78),a-rr.uniform(.25,.65)+math.sin(t)*.008,level-1)
            limb(nx,ny,l*rr.uniform(.58,.74),a+rr.uniform(.25,.65),level-1)
    limb(x,y,s*100,-math.pi/2,5)
def person(d,x,y,s=1,t=0,walk=False,girl=False,book=False,c=INK):
    # Anatomical articulated cutout: ankle, knee, hip; elbow and wrist; profile nose.
    step=math.sin(t*5)*14 if walk else math.sin(t*1.3)*1.2
    def P(px,py):return (x+px*s,y+py*s)
    def line(ps,w):d.line([P(*p) for p in ps],fill=c,width=max(1,int(w*s)))
    poly(d,[P(-11,-105),P(9,-108),P(15,-64),P(24,-31),P(-22,-33),P(-13,-71)],c)
    line([(-9,-34),(-9-step*.5,-16),(-15-step,0)],5)
    line([(11,-34),(9+step*.6,-16),(17+step,0)],5)
    line([(-16-step,0),(-7-step,0)],4);line([(17+step,0),(26+step,0)],4)
    d.ellipse((*P(-12,-137),*P(10,-109)),fill=c)
    poly(d,[P(7,-129),P(17,-121),P(8,-119)],c)
    if girl:
        poly(d,[P(-11,-137),P(7,-138),P(7,-132),P(-6,-119),P(-16,-109),P(-19,-121)],c)
        # Moving scarf, an amber visual thread across the whole film.
        poly(d,[P(-12,-110),P(-30,-106),P(-52,-117+math.sin(t*2)*5),P(-29,-114),P(-9,-115)],GOLD)
    if book:
        line([(9,-98),(26,-78),(42,-92)],4)
        line([(-8,-98),(4,-80),(33,-89)],4)
        poly(d,[P(25,-101),P(43,-97),P(45,-78),P(27,-84)],GOLD)
        d.line([P(35,-98),P(37,-81)],fill=INK,width=1)
    else:
        line([(9,-99),(15-step*.4,-74),(22-step*.7,-57)],4)
        line([(-9,-99),(-17+step*.4,-77),(-23+step*.7,-59)],4)
def skyline(d,t,night=False):
    for layer,col,base in [(0,(105,87,71),850),(1,(72,60,54),935),(2,INK,1040)]:
        rr=random.Random(37+layer)
        for j in range(12):
            x=j*86-120+math.sin(t*.16)*12*(layer+1)
            wi=rr.randint(42,77);ht=rr.randint(65,220)
            y=base-ht
            d.rectangle((x,y,x+wi,base+180),fill=col)
            poly(d,[(x-5,y),(x+wi*.5,y-rr.randint(20,60)),(x+wi+5,y)],col)
            for k in range(2):
                for n in range(3):
                    wx=x+12+n*16;wy=y+20+k*39
                    d.rounded_rectangle((wx,wy,wx+5,wy+15),radius=3,fill=(155,122,76) if not night else (51,56,69))
def machine(d,x,y,s,t,lit=True):
    def P(a,b):return(x+a*s,y+b*s)
    poly(d,[P(-105,0),P(-72,-220),P(-55,-239),P(55,-239),P(72,-220),P(105,0)],INK)
    for j in range(3):
        cx,cy=P(0,-130+j*48);r=(59-j*9)*s
        for k in range(14):
            a=k*math.tau/14+t*(1 if j%2 else -1)*.35
            poly(d,[(cx+math.cos(a-.08)*r,cy+math.sin(a-.08)*r),(cx+math.cos(a+.08)*r,cy+math.sin(a+.08)*r),(cx+math.cos(a+.08)*(r+9*s),cy+math.sin(a+.08)*(r+9*s)),(cx+math.cos(a-.08)*(r+9*s),cy+math.sin(a-.08)*(r+9*s))],GOLD if lit else (67,65,65))
        d.ellipse((cx-r,cy-r,cx+r,cy+r),outline=GOLD if lit else (67,65,65),width=max(1,int(3*s)))
    d.rectangle((*P(-57,-308),*P(57,-252)),fill=INK,outline=GOLD if lit else INK,width=2)
    if lit:txt(d,P(0,-281),str(int(9421+t*97)),int(22*s),GOLD,kind=sans)
    for a in [-1,1]:
        d.line([P(a*83,-132),P(a*147,-163),P(a*185,-148)],fill=INK,width=max(1,int(9*s)))
        d.ellipse((*P(a*185-8,-156),*P(a*185+8,-140)),fill=INK)
    poly(d,[P(-125,3),P(125,3),P(153,28),P(-153,28)],INK)
def book(d,x,y,s,opening=1):
    poly(d,[(x,y+5*s),(x-115*s,y-30*s),(x-130*s,y+35*s),(x,y+72*s),(x+130*s,y+35*s),(x+115*s,y-30*s)],INK)
    poly(d,[(x,y),(x-108*s,y-31*s),(x-119*s,y+27*s),(x,y+62*s)],CREAM)
    poly(d,[(x,y),(x+108*s,y-31*s),(x+119*s,y+27*s),(x,y+62*s)],(221,196,151))
    for j in range(5):
        d.line((x-93*s,y+(-12+j*10)*s,x-20*s,y+(8+j*10)*s),fill=(135,109,78),width=1)
        d.line((x+20*s,y+(8+j*10)*s,x+93*s,y+(-12+j*10)*s),fill=(135,109,78),width=1)
def frame(scene,u,t):
    im=textures[scene].copy();d=ImageDraw.Draw(im)
    # Paper-thin drifting dust, and a large theatrical lantern.
    sun=(355+math.sin(t*.12)*28,410)
    d.ellipse((sun[0]-188,sun[1]-188,sun[0]+188,sun[1]+188),fill=(220,194,147) if scene!=5 else (121,133,141))
    if scene==0:
        skyline(d,t)
        machine(d,360,919,.95,t)
        for j in range(7):person(d,70+j*99,1045,1.1,t+j,walk=True)
        for j in range(12):page(d,(j*97+t*18)%820-50,210+(j*63)%400,13,.3*math.sin(t+j))
        txt(d,(360,163),"THE TOWN THAT",27,INK)
        txt(d,(360,204),"SOLD ITS STORIES",35,INK)
    elif scene==1:
        skyline(d,t*.7)
        machine(d,410,975,1.6,t)
        for j in range(4):person(d,50+j*65,1020,1.15,t+j,walk=True)
        for j in range(10):
            q=(u*.8+j*.1)%1;page(d,50+q*295,730-90*math.sin(q*math.pi),21,q*1.7)
        person(d,590,1040,1.5,t,walk=True)
    elif scene==2:
        machine(d,360,1030,2.3,t)
        for j,s in enumerate(["9,421","18,203","54,819","109,712"]):
            txt(d,(150+(j%2)*400,270+j*110),s,40+j*4,(128,89,45),kind=sans)
        for j in range(9):
            x=40+j*87;y=1020
            person(d,x,y,.9,t+j,walk=True)
    elif scene==3:
        tree(d,40,1020,1.5,4,t=t)
        tree(d,710,1010,1.2,6,t=t)
        d.polygon([(0,1000),(720,940),(720,1280),(0,1280)],fill=INK)
        person(d,235+u*210,999-u*15,2.7,t,walk=True,girl=True,book=True)
        for j in range(5):page(d,90+j*139,750+math.sin(t+j)*35,23,j+.2*t)
        d.ellipse((540,410,617,487),fill=GOLD)
        for j in range(3):bird(d,490+j*55,570+j*23,14,t+j)
    elif scene==4:
        book(d,360,846,2.1)
        for j in range(13):
            x=360+math.sin(j*2.4+t*.2)*(90+j*13);y=745-(j*45+u*180)%540
            page(d,x,y,26+j%3*7,math.sin(t+j)*.3)
        txt(d,(360,374),"a poem without an ending",22,INK)
        txt(d,(360,469),"a song without a stage",23,INK)
        txt(d,(360,563),"a letter without an address",22,INK)
    elif scene==5:
        skyline(d,t,True);machine(d,360,965,1.45,t,False)
        for j in range(6):person(d,90+j*109,1050,1.35,t*.12+j)
        for j in range(28):
            x=(j*149)%720;y=(j*63+t*80)%950
            d.line((x,y,x-9,y+19),fill=(118,121,123),width=1)
        # Last golden number collapses into dust.
        if u<.35:txt(d,(360,330),str(int((1-u/.35)*99999)),65,(171,151,109),kind=sans)
    elif scene==6:
        tree(d,35,1060,1.3,4,t=t);tree(d,730,1050,1.6,3,t=t)
        d.rectangle((0,1050,720,1280),fill=INK)
        person(d,360,1038,2.8,t,girl=True,book=True)
        for j in range(36):
            p=(u*.7+j/36)%1;a=j*2.399
            x=420+math.sin(a+p*2)*p*310;y=810-p*625
            if j%3:flower(d,x,y,5+12*p,GOLD,a+t*.2)
            else:page(d,x,y,14+13*p,a+t*.2)
        # Growing golden stem, branches, then flowers.
        for j in range(12):
            if u>j/19:
                x=420+math.sin(j*.9)*100;y=790-j*39
                d.line((420,790,x,y),fill=GOLD,width=2)
                flower(d,x,y,12*ease((u-j/19)*5),GOLD,j*.5)
    elif scene==7:
        tree(d,30,1050,1.5,5,t=t);tree(d,710,1050,1.35,7,t=t)
        d.ellipse((-120,958,850,1360),fill=INK)
        # Empty paper becomes the common table.
        book(d,360,862,1.35)
        for j in range(5):
            x=125+j*119;person(d,x,1027-(2-abs(j-2))*18,1.8,t+j,girl=j==2,book=True)
        for j in range(30):
            a=j*2.4;x=360+math.sin(a+t*.13)*(90+j*8);y=810-(j*26+u*160)%560
            flower(d,x,y,8+j%4*2,GOLD,a+t*.2)
        for j in range(5):bird(d,110+j*122,430+math.sin(j)*70,15,t+j,(92,69,47))
    else:
        # The final paper world resolves to October's flower.
        for j in range(13):
            a=j*math.tau/13+t*.07
            x=360+math.cos(a)*(210+u*45);y=550+math.sin(a)*(210+u*45)
            page(d,x,y,16,a)
        flower(d,360,455,70,GOLD,t*.04)
        txt(d,(360,622),"oct.ber",83,INK)
        txt(d,(360,713),"a place for your words",27,INK)
        txt(d,(360,797),"Find your people. Write together.",23,INK)
        txt(d,(360,861),"octoberproject.onrender.com",19,(88,69,51),kind=sans)
    # Slow optical push, never just static slides.
    z=1+.028*ease(u);nw,nh=int(W*z),int(H*z)
    im=im.resize((nw,nh),Image.Resampling.BICUBIC)
    im=im.crop(((nw-W)//2,(nh-H)//2,(nw+W)//2,(nh+H)//2))
    # Small atmospheric drifting golden paper dust.
    dust=Image.new("RGBA",(W,H));dd=ImageDraw.Draw(dust)
    for j in range(32):
        x=(j*197+math.sin(t*.21+j)*18)%W;y=(j*89-t*(6+j%5))%H
        dd.ellipse((x,y,x+1.5,y+1.5),fill=(249,220,161,55))
    im=Image.alpha_composite(im.convert("RGBA"),dust)
    # Consistent typography and safe margins; silent viewing remains possible.
    overlay=Image.new("RGBA",(W,H));od=ImageDraw.Draw(overlay)
    for py in range(1000,H):od.line((0,py,W,py),fill=(21,20,23,int(210*(py-1000)/(H-1000))))
    for n,line in enumerate(SUBS[scene]):txt(od,(360,1102+n*42),line,25,(249,235,208),kind=serif)
    txt(od,(360,1221),"O C T O B E R  /  A  S H O R T  F A B L E",12,(216,192,152),kind=sans)
    im=Image.alpha_composite(im,overlay).convert("RGB")
    # Dip-to-paper between chapters, short and deliberately gentle.
    fade=min(1,u*DURS[scene]/.24,(1-u)*DURS[scene]/.24)
    if scene==0:fade=min(1,u*DURS[scene]/.65)
    if fade<1:im=Image.blend(textures[scene],im,max(.04,fade))
    return im
async def voices():
    import edge_tts
    for j,line in enumerate(LINES):
        target=OUT/f"v{j}.mp3"
        try:
            await edge_tts.Communicate(line,"en-GB-RyanNeural",rate="-4%",pitch="-8Hz").save(str(target))
            print("NEURAL_VOICE",j,flush=True)
        except Exception as ex:
            print("Neural voice unavailable; fallback:",type(ex).__name__,flush=True)
            subprocess.run(["espeak","-v","en-gb","-s","153","-p","31","-w",str(OUT/f"v{j}.wav"),line],check=True)
            subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(OUT/f"v{j}.wav"),str(target)],check=True)
        dur=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(target)]))
        # Fit complete sentences into their scene. Never truncate a word.
        rate=max(1,dur/(DURS[j]-.45))
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(target),"-af",f"atempo={rate},adelay=160|160,apad","-t",str(DURS[j]),"-ar","48000","-ac","1",str(OUT/f"n{j}.wav")],check=True)
asyncio.run(voices())
sr=48000;n=int(TOTAL*sr);music=np.zeros(n,dtype=np.float64)
# Original minor-key celesta and low strings, turning to a warm major resolution.
def tone(start,dur,f,amp,kind=0):
    k=int(start*sr);nn=min(int(dur*sr),n-k)
    if nn<=0:return
    t=np.arange(nn)/sr
    env=(1-np.exp(-t*35))*np.exp(-t/(dur*.43))
    if kind:env=np.minimum(t/.6,1)*np.minimum((dur-t)/.7,1)*.6
    sig=np.sin(2*np.pi*f*t)+.22*np.sin(2*np.pi*f*2*t)+.09*np.sin(2*np.pi*f*3*t)
    music[k:k+nn]+=sig*env*amp
chords=[[146.83,174.61,220],[130.81,164.81,196],[116.54,146.83,174.61],[110,138.59,164.81]]
for beat in np.arange(0,TOTAL,.75):
    ci=int(beat/6)%4; chord=chords[ci]
    if beat>35:chord=[130.81,164.81,196,261.63]
    f=chord[int(beat/.75)%len(chord)]*(2 if int(beat/.75)%3 else 4)
    tone(beat,2.8,f,.042)
for b in np.arange(0,TOTAL,6):
    for f in chords[int(b/6)%4]:tone(b,7,f/2,.017,1)
# Soft low impact at the silence, paper/wind texture, no commercial music.
tt=np.arange(n)/sr
wind=rng.normal(0,1,n);wind=np.convolve(wind,np.ones(160)/160,mode="same")
music+=wind*.012
music*=np.minimum(tt/2,1)*np.minimum((TOTAL-tt)/2.5,1)
# Dramatic hush under the machine's failure.
hush=(tt>START[5])&(tt<START[6]);music[hush]*=.27
with wave.open(str(OUT/"score.wav"),"wb") as w:
    w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(music,-1,1)*32767).astype("<i2").tobytes())
(OUT/"concat.txt").write_text("".join("file 'n%d.wav'\n"%j for j in range(9)))
subprocess.run(["ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i",str(OUT/"concat.txt"),"-c:a","pcm_s16le",str(OUT/"narration.wav")],check=True)
cmd=["ffmpeg","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-an","-c:v","libx264","-preset","fast","-crf","18","-pix_fmt","yuv420p",str(OUT/"silent.mp4")]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
previews=[]
for j,dur in enumerate(DURS):
    for k in range(round(dur*FPS)):
        u=k/max(1,round(dur*FPS)-1);im=frame(j,u,START[j]+k/FPS);p.stdin.write(im.tobytes())
        if k==round(dur*FPS)//2:previews.append(im.copy())
    print("RENDERED_CHAPTER",j+1,flush=True)
p.stdin.close()
if p.wait()!=0:raise RuntimeError("ffmpeg render failed")
subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(OUT/"silent.mp4"),"-i",str(OUT/"narration.wav"),"-i",str(OUT/"score.wav"),"-filter_complex","[1:a]volume=1.5[voice];[2:a]volume=0.65[score];[voice][score]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.92[a]","-map","0:v","-map","[a]","-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-shortest",str(OUT/"October-The-Town-That-Sold-Its-Stories.mp4")],check=True)
contact=Image.new("RGB",(720,1280))
for j,im in enumerate(previews):
    contact.paste(im.resize((240,426)),((j%3)*240,(j//3)*426))
contact.save(OUT/"Storyboard.jpg",quality=88)
small=contact.resize((540,960));buf=io.BytesIO();small.save(buf,format="JPEG",quality=60)
print("PREVIEW_BASE64:"+base64.b64encode(buf.getvalue()).decode(),flush=True)
(OUT/"Story-and-credits.txt").write_text("THE TOWN THAT SOLD ITS STORIES\nAn original October shadow-theatre fable\n\n"+"\n\n".join(LINES)+"\n\nOriginal procedural cut-paper animation and original instrumental score. Narration: synthetic voice. No Harry Potter footage, characters, dialogue or music. Broad visual reference: traditional shadow theatre, paper texture and sepia silhouette staging.\n")
subprocess.run(["ffprobe","-v","error","-show_entries","format=duration:stream=codec_name,width,height","-of","json",str(OUT/"October-The-Town-That-Sold-Its-Stories.mp4")],check=True)
