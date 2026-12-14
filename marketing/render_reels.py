import math, os, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
W,H,FPS,D=720,1280,24,12
os.makedirs('reels',exist_ok=True)
CREAM='#F8F7F1'; INK='#262C30'; GOLD='#F2B91F'; BLUE='#4767DA'; LILAC='#C8B6E5'; GREEN='#B6EF69'
font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def f(s):return ImageFont.truetype(font,s)
def text(d,s,y,size=45,col=INK):
    for line in s.split('\n'):
        box=d.textbbox((0,0),line,font=f(size));d.text(((W-box[2])/2,y),line,font=f(size),fill=col);y+=size*1.22
def flower(d,x,y,r=20):
    for a in range(7):
        th=a*math.tau/7
        xx=x+math.cos(th)*r*.75; yy=y+math.sin(th)*r*.75
        d.ellipse((xx-r*.55,yy-r*.55,xx+r*.55,yy+r*.55),fill=GOLD)
    d.ellipse((x-r*.35,y-r*.35,x+r*.35,y+r*.35),fill=INK)
def label(d,s,x,y,fill=BLUE,size=24):
    box=d.textbbox((0,0),s,font=f(size));ww=box[2]+32
    d.rounded_rectangle((x-ww/2,y,x+ww/2,y+size+25),radius=18,fill=fill)
    d.text((x-ww/2+16,y+10),s,font=f(size),fill=CREAM)
def face(d,x,y,s=1,mood='blank'):
    r=67*s
    d.ellipse((x-r,y-r,x+r,y+r),fill=CREAM,outline=INK,width=4)
    for dx in [-24,24]:
        d.ellipse((x+dx*s-7,y-12*s,x+dx*s+7,y+2*s),fill=INK)
    if mood=='shock':d.ellipse((x-12*s,y+18*s,x+12*s,y+43*s),outline=INK,width=5)
    elif mood=='happy':d.arc((x-29*s,y+4*s,x+29*s,y+42*s),0,180,fill=INK,width=5)
    else:d.line((x-20*s,y+29*s,x+20*s,y+29*s),fill=INK,width=5)
def mascot(d,t,mood='blank',x=360,y=700):
    bob=math.sin(t*5)*7
    d.rounded_rectangle((x-100,y-40+bob,x+100,y+155+bob),radius=45,fill=GOLD,outline=INK,width=5)
    d.line((x-55,y+155+bob,x-70,y+235),fill=INK,width=13)
    d.line((x+55,y+155+bob,x+70,y+235),fill=INK,width=13)
    d.line((x-70,y+235,x-113,y+235),fill=INK,width=15)
    d.line((x+70,y+235,x+113,y+235),fill=INK,width=15)
    face(d,x,y-75+bob,1,mood)
def paper(d,x,y,angle,tiny=False):
    ww,hh=(95,125) if tiny else (150,195)
    layer=Image.new('RGBA',(ww+20,hh+20));q=ImageDraw.Draw(layer)
    q.rounded_rectangle((5,5,ww+5,hh+5),radius=9,fill=CREAM,outline=INK,width=4)
    for yy in range(35,hh-15,25):q.line((20,yy,ww-15,yy),fill=BLUE,width=4)
    return layer.rotate(angle,expand=True)
titles=['PLECCATIVE\nWORD COUNT','HUSS.\nWRITER EDITION.','HE SICNORPED\nMY ENTIRE PLOT.','NOT A RED FLAG.\nNOT A GREEN FLAG.']
names=['01_pleccative_wordcount','02_huss_writer','03_sicnorp_plot','04_pord_character']
for k,name in enumerate(names):
    audio=np.zeros(int(44100*D),dtype=np.float64);sr=44100; bpm=[132,144,116,108][k];beat=60/bpm
    rng=np.random.default_rng(42+k)
    def tone(start,dur,hz,amp=.1):
        n=int(dur*sr);tt=np.arange(n)/sr; env=np.minimum(tt/.01,1)*np.exp(-tt*5/dur)
        sig=(np.sin(2*np.pi*hz*tt)+.25*np.sin(2*np.pi*hz*2*tt))*env*amp
        a=int(start*sr);b=min(len(audio),a+n)
        if b>a:audio[a:b]+=sig[:b-a]
    for n in range(int(D/beat)):
        st=n*beat;nn=int(.18*sr);tt=np.arange(nn)/sr
        kick=np.sin(2*np.pi*(45*tt+55*.035*(1-np.exp(-tt/.035))))*np.exp(-tt*28)*.35
        a=int(st*sr);b=min(len(audio),a+nn);audio[a:b]+=kick[:b-a]
        tone(st,.35,[130.81,155.56,174.61,116.54][(n//4)%4],.12)
        for sub in [0,.5]:
            a=int((st+beat*sub)*sr);n2=int(.04*sr);b=min(len(audio),a+n2)
            if b>a:audio[a:b]+=rng.normal(0,.035,b-a)*np.exp(-np.arange(b-a)/(sr*.009))
        tone(st+beat*.5,.18,[523.25,622.25,783.99,698.46,466.16,622.25,523.25,392][n%8],.07)
    for st in [3,6,9]:
        tone(st,.5,[880,220,110][int(st/3)-1],.15)
    audio*=np.minimum(np.arange(len(audio))/(sr*.1),1)*np.minimum((len(audio)-np.arange(len(audio)))/(sr*.4),1)
    audio=np.tanh(audio)*.8
    wav='reels/'+name+'.wav'
    with wave.open(wav,'w') as z:z.setnchannels(1);z.setsampwidth(2);z.setframerate(sr);z.writeframes((audio*32767).astype('<i2').tobytes())
    proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-i',wav,'-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart','reels/'+name+'.mp4'],stdin=subprocess.PIPE)
    for frame in range(FPS*D):
        t=frame/FPS;phase=int(t//3);u=t%3
        bg=GREEN if (k in [0,2,3] and phase>=2) else (LILAC if k==1 and phase==1 else CREAM)
        im=Image.new('RGB',(W,H),bg);d=ImageDraw.Draw(im)
        # Moving dotted paper texture and border
        for yy in range(25,H,45):
            for xx in range(25,W,45):d.ellipse((xx,yy,xx+2,yy+2),fill='#D8D7D1')
        d.rounded_rectangle((20,20,W-20,H-20),radius=32,outline=INK,width=3)
        flower(d,63,76,22);d.text((102,53),'oct.ber',font=f(34),fill=INK)
        label(d,['01 / WORD COUNT','02 / THE GRIND','03 / FREE WILL','04 / BOOK BOYFRIEND'][k],530,56,INK,16)
        headline=titles[k] if phase==0 else [
          ['DELETE. DELETE.','A THIRD DIRECTION.','PRODUCTIVE EVENING.'],
          ['HUSS HUSS HUSS','3 HOURS LATER...','ONE WORD.'],
          ['CONFESS? RUN AWAY?','SECRET THIRD OPTION.','NEW OUTLINE. AGAIN.'],
          ['REMEMBERS MY TEA.','OVERTHREW A KINGDOM.','HE IS PORD.']
        ][k][phase-1]
        text(d,headline,155,46 if len(headline)<26 else 38)
        # Main illustration
        if k==0:
            if phase<2:
                mascot(d,t,'happy' if phase==0 else 'shock')
                count=max(0,800-int(u*267)) if phase==1 else 800
                label(d,str(count)+' WORDS',360,370,BLUE,34)
                for j in range(5):
                    p=paper(d,0,0,math.sin(t*2+j)*15)
                    im.paste(p,(int(95+j*100+math.sin(t+j)*12),int(950-j*13)),p)
            else:
                for r in range(160,10,-12):
                    col=BLUE if r%24 else INK
                    d.ellipse((360-r,650-r*.35,360+r,650+r*.35),outline=col,width=5)
                for j in range(8):
                    ang=t*2+j*math.tau/8
                    p=paper(d,0,0,ang*60,True)
                    im.paste(p,(int(290+220*math.cos(ang)),int(660+155*math.sin(ang))),p)
                label(d,'|340 WORDS' if phase==2 else 'CHAPTER ONE. SOMEHOW.',360,400,INK,28)
                face(d,360,925,1,'shock')
        elif k==1:
            mascot(d,t,'shock' if phase==3 else 'happy')
            d.polygon([(125,890),(595,890),(650,970),(70,970)],fill=BLUE,outline=INK)
            for j in range(14):
                x=90+j*40;h=20+int(abs(math.sin(t*20+j))*55)
                d.rectangle((x,920-h,x+25,930),fill=GOLD)
            if phase==1:
                for j in range(10):
                    a=t*6+j;d.line((360+math.cos(a)*170,700+math.sin(a)*170,360+math.cos(a)*280,700+math.sin(a)*280),fill=BLUE,width=5)
                label(d,['FONT','COVER','MOODBOARD'][int(t*3)%3],360,420,INK,30)
            if phase>=2:
                d.rounded_rectangle((180,345,540,510),radius=20,fill=CREAM,outline=INK,width=4)
                text(d,'The',390,66)
        elif k==2:
            face(d,360,860,1.4,'shock' if phase>1 else 'blank')
            d.line((360,740,360,640),fill=INK,width=8)
            d.line((360,640,180,490),fill=INK,width=8)
            d.line((360,640,540,490),fill=INK,width=8)
            label(d,'CONFESS',170,390,BLUE,23);label(d,'RUN',550,390,BLUE,23)
            if phase>=2:
                d.line((360,640,360,450),fill=GREEN,width=18);label(d,'SICNORP',360,510,INK,28)
                for j in range(5):
                    a=t*3+j;d.polygon([(360+math.cos(a)*170,650+math.sin(a)*130),(390+math.cos(a)*170,630+math.sin(a)*130),(385+math.cos(a)*170,665+math.sin(a)*130)],fill=BLUE)
        else:
            d.polygon([(200,650),(360,550),(520,650),(480,950),(240,950)],fill=BLUE,outline=INK)
            face(d,360,530,1.35,'happy')
            crown=[(270,430),(260,345),(315,385),(360,320),(405,385),(460,345),(450,430)]
            d.polygon(crown,fill=GOLD,outline=INK)
            if phase==1:
                d.rounded_rectangle((275,760,435,855),radius=25,fill=CREAM,outline=INK,width=4)
                d.arc((420,775,480,835),-90,90,fill=INK,width=9)
            elif phase>=2:
                label(d,'PORD',360,780,INK,60)
                for j in range(10):
                    a=j*math.tau/10+t
                    flower(d,360+math.cos(a)*235,620+math.sin(a)*260,13)
        captions=[
          ['sat down to finish my novel','deleted so much, mathematics broke','not positive. not negative.','writing is going great. obviously.'],
          ['everyone else went out partying','me perfecting absolutely everything','except the actual manuscript','the literary world is not ready.'],
          ['gave my character two choices','a sensible outline. a simple plot.','he invented a third button','he has free will apparently.'],
          ['my fictional man, according to me','a thoughtful, caring individual','with some minor political hobbies','emotionally available on Thursdays.']
        ][k]
        text(d,captions[phase],1050,25)
        d.line((60,1130,660,1130),fill=INK,width=2)
        text(d,'a little chaos. a little writing.',1160,23)
        if frame in [24,96,168,252]:im.save('reels/'+name+f'_frame{frame}.jpg',quality=90)
        proc.stdin.write(im.tobytes())
    proc.stdin.close()
    if proc.wait()!=0:raise RuntimeError('encoding failed')
    os.remove(wav)
    print(name,'DONE',flush=True)
