import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { CustomSticker } from '../types';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

const SIZE = 512;
type Tool = 'erase' | 'restore';
const button = 'rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs disabled:opacity-40 hover:bg-[var(--bg-elevated)]';
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Export failed')), 'image/png'));
}
export const PhotoStickerPress: React.FC<{ownerId: string; onSaveSticker: (sticker: CustomSticker) => void; onClose: () => void}> = ({ownerId, onSaveSticker, onClose}) => {
  const dialog = useRef<HTMLDivElement>(null);
  useModalAccessibility(dialog, onClose);
  const canvas = useRef<HTMLCanvasElement>(null);
  const original = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<{x:number;y:number}|null>(null);
  const history = useRef<ImageData[]>([]);
  const request = useRef(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('My photo sticker');
  const [tool, setTool] = useState<Tool>('erase');
  const [brush, setBrush] = useState(20);
  const [border, setBorder] = useState(12);
  const [tolerance, setTolerance] = useState(35);
  const [style, setStyle] = useState('original');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => () => { request.current++; }, []);
  const remember = () => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) { history.current.push(ctx.getImageData(0,0,SIZE,SIZE)); if(history.current.length>12) history.current.shift(); }
  };
  function compose(look = style) {
    const out = document.createElement('canvas'); out.width = out.height = 576;
    const ctx = out.getContext('2d')!; const source = canvas.current!;
    const matte = document.createElement('canvas'); matte.width = matte.height = 576;
    const m = matte.getContext('2d')!;
    if (border > 0) {
      for (let i=0;i<32;i++) { const a=i*Math.PI/16; m.drawImage(source,32+Math.cos(a)*border,32+Math.sin(a)*border); }
      m.globalCompositeOperation='source-in'; m.fillStyle='#fff'; m.fillRect(0,0,576,576);
      ctx.drawImage(matte,0,0);
    }
    ctx.filter = look === 'warm' ? 'sepia(0.45) saturate(1.3)' : look === 'mono' ? 'grayscale(1)' : look === 'cool' ? 'hue-rotate(25deg) saturate(0.8)' : 'none';
    ctx.drawImage(source,32,32); return out;
  }
  useEffect(() => { if(ready) setPreview(compose().toDataURL('image/png')); }, [ready, revision, border, style]);
  async function upload(file?: File) {
    if(!file) return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 10*1024*1024) { setMessage('Choose a PNG, JPEG or WebP under 10 MB.'); return; }
    const ticket=++request.current; setBusy(true); setMessage('');
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap=await createImageBitmap(file);
      if(bitmap.width*bitmap.height > 40000000) throw new Error('This photo is too large. Resize it below 40 megapixels.');
      if(ticket!==request.current) return;
      const source=document.createElement('canvas'); source.width=source.height=SIZE;
      const ratio=Math.min(448/bitmap.width,448/bitmap.height);
      source.getContext('2d')!.drawImage(bitmap,(SIZE-bitmap.width*ratio)/2,(SIZE-bitmap.height*ratio)/2,bitmap.width*ratio,bitmap.height*ratio);
      original.current=source; const ctx=canvas.current!.getContext('2d')!;
      ctx.clearRect(0,0,SIZE,SIZE); ctx.drawImage(source,0,0);
      history.current=[]; setName(file.name.replace(/\.[^.]+$/,'').slice(0,50)); setReady(true); setRevision(v=>v+1);
      setMessage('Try Remove background for plain backgrounds. Use Erase and Restore for detailed photos.');
    } catch(error) { if(ticket===request.current) setMessage(error instanceof Error?error.message:'Could not open this photo.'); }
    finally { bitmap?.close(); if(ticket===request.current) setBusy(false); }
  }
  function removeBackground() {
    if(!ready) return; remember();
    const ctx=canvas.current!.getContext('2d')!; const image=ctx.getImageData(0,0,SIZE,SIZE);
    // Flood only background connected to the image edges; enclosed colours remain intact.
    const data=image.data; const seen=new Uint8Array(SIZE*SIZE); const queue=new Int32Array(SIZE*SIZE); let head=0,tail=0;
    const edgeColours: number[][]=[];
    // Our transparent padding surrounds a centred photo, so sample its first visible pixels on scanlines.
    for(const y of [32,64,128,256,384,447,479]) {
      for(const direction of [1,-1]) {
        for(let n=0;n<SIZE;n++) { const x=direction===1?n:SIZE-1-n; const p=(y*SIZE+x)*4;
          if(data[p+3]>240){ edgeColours.push([data[p],data[p+1],data[p+2]]);break; }
        }
      }
    }
    const enqueue=(p:number)=>{if(p>=0&&p<SIZE*SIZE&&!seen[p]){seen[p]=1;queue[tail++]=p;}};
    for(let i=0;i<SIZE;i++){enqueue(i);enqueue((SIZE-1)*SIZE+i);enqueue(i*SIZE);enqueue(i*SIZE+SIZE-1);}
    while(head<tail) {
      const p=queue[head++],i=p*4;
      const match=data[i+3]<16 || edgeColours.some(c=>Math.hypot(data[i]-c[0],data[i+1]-c[1],data[i+2]-c[2])<=tolerance);
      if(!match) continue; data[i+3]=0;
      const x=p%SIZE,y=Math.floor(p/SIZE);
      if(x>0)enqueue(p-1);if(x<SIZE-1)enqueue(p+1);if(y>0)enqueue(p-SIZE);if(y<SIZE-1)enqueue(p+SIZE);
    }
    ctx.putImageData(image,0,0);setRevision(v=>v+1);setMessage('Background removed. Undo if the selection needs adjusting.');
  }
  function point(e:React.PointerEvent<HTMLCanvasElement>) {
    const bounds=e.currentTarget.getBoundingClientRect();return{x:Math.max(0,Math.min(SIZE,(e.clientX-bounds.left)/bounds.width*SIZE)),y:Math.max(0,Math.min(SIZE,(e.clientY-bounds.top)/bounds.height*SIZE))};
  }
  function paint(e:React.PointerEvent<HTMLCanvasElement>) {
    if(!drawing.current||!ready) return;
    const p=point(e), prev=last.current||p,ctx=canvas.current!.getContext('2d')!;
    const distance=Math.hypot(p.x-prev.x,p.y-prev.y),steps=Math.max(1,Math.ceil(distance/(brush/3)));
    for(let i=0;i<=steps;i++) {
      const x=prev.x+(p.x-prev.x)*i/steps,y=prev.y+(p.y-prev.y)*i/steps;
      ctx.save();ctx.beginPath();ctx.arc(x,y,brush/2,0,Math.PI*2);ctx.clip();
      if(tool==='erase')ctx.clearRect(0,0,SIZE,SIZE);else if(original.current)ctx.drawImage(original.current,0,0);ctx.restore();
    }
    last.current=p;
  }
  async function exportPng(){try{download(await canvasBlob(compose()),'october-sticker.png');}catch{setMessage('Could not export. Please try again.');}}
  async function exportPack() {
    setBusy(true);
    try {const zip=new JSZip();for(const look of ['original','warm','mono','cool'])zip.file('october-'+look+'.png',await canvasBlob(compose(look)));
      download(await zip.generateAsync({type:'blob'}),'october-sticker-pack.zip');setMessage('Four colour treatments exported.');}
    catch{setMessage('Could not export the pack.');}finally{setBusy(false);}
  }
  function sheet() {
    const out=document.createElement('canvas');out.width=2480;out.height=3508;
    const ctx=out.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);
    const looks=['original','warm','mono','cool'];
    for(let row=0;row<4;row++)for(let col=0;col<3;col++){const image=compose(looks[(row*3+col)%4]);ctx.drawImage(image,140+col*745,150+row*795,700,700);}
    return out;
  }
  async function exportSheet(){try{download(await canvasBlob(sheet()),'october-a4-sticker-sheet.png');setMessage('A4 sheet exported: 2480 × 3508 px. Print at A4 size; detail depends on your photo.');}catch{setMessage('Could not export sheet.');}}
  function printSheet() {
    const tab=window.open('','_blank'); if(!tab){setMessage('Allow this print window, or download the sheet instead.');return;}
    const image=tab.document.createElement('img');image.alt='October sticker sheet'; image.style.width='100%';
    const styles=tab.document.createElement('style');styles.textContent='@page{size:A4;margin:0}body{margin:0}img{display:block;width:210mm;height:297mm}';
    tab.document.head.append(styles);image.onload=()=>{tab.focus();tab.print();};image.src=sheet().toDataURL('image/png');tab.document.body.append(image);
  }
  function save() {
    try {
      const full=compose();let encoded=''; let size=160;
      // Existing October cloud rules cap each SVG at 32 KB. Keep the saved thumbnail inside that boundary.
      while(size>=32){const small=document.createElement('canvas');small.width=small.height=size;small.getContext('2d')!.drawImage(full,0,0,size,size);encoded=small.toDataURL('image/png');if(encoded.length<27500)break;size-=16;}
      if(encoded.length>=27500)throw new Error('This sticker is too detailed to save. Download its PNG instead.');
      const svgMarkup='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280"><image x="0" y="0" width="280" height="280" href="'+encoded+'"/></svg>';
      onSaveSticker({id:'custom-stk-'+crypto.randomUUID(),ownerId,name:name.trim().slice(0,60)||'Photo sticker',category:'custom',svgMarkup,createdAt:Date.now()});
      setMessage('Added to your stickers. Your download keeps the larger export; the saved sticker is a compact thumbnail.');
    } catch(error){setMessage(error instanceof Error?error.message:'Could not save sticker.');}
  }
  return <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="photo-press-title" tabIndex={-1} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-3">
    <div className="w-full max-w-4xl max-h-[94dvh] overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-2xl">
      <header className="flex items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-[var(--ink-warm)]">October · Sticker press</p><h2 id="photo-press-title" className="font-editorial text-2xl">A little piece of your world.</h2><p className="text-xs text-[var(--text-secondary)] mt-1">Photo → cutout → sticker → sheet. Free, private, made on your device.</p></div><button className={button} onClick={onClose} aria-label="Close photo sticker maker">Close</button></header>
      <div className="grid gap-5 md:grid-cols-2 mt-5">
        <section className="space-y-3"><label className="block text-sm">Choose a photo or transparent PNG<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} className="block w-full text-xs mt-2" onChange={e=>{void upload(e.target.files?.[0]);e.target.value='';}}/></label>
          <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden" style={{backgroundColor:'#eee',backgroundImage:'conic-gradient(#ddd 25%, transparent 0 50%, #ddd 0 75%, transparent 0)',backgroundSize:'20px 20px'}}>
            <canvas ref={canvas} width={SIZE} height={SIZE} aria-label="Photo cleanup canvas. Use erase or restore with a pointer; background removal and reset are available as buttons." className="w-full aspect-square touch-none"
              onPointerDown={e=>{if(!ready||busy)return;remember();drawing.current=true;last.current=point(e);e.currentTarget.setPointerCapture(e.pointerId);paint(e);}}
              onPointerMove={paint} onPointerUp={()=>{drawing.current=false;last.current=null;setRevision(v=>v+1);}} onPointerCancel={()=>{drawing.current=false;last.current=null;setRevision(v=>v+1);}}/>
          </div>
          <div className="flex flex-wrap gap-2"><button className={button} disabled={!ready||busy} onClick={removeBackground}>Remove background</button>
            <button className={button} disabled={!ready} onClick={()=>{const previous=history.current.pop();if(previous){canvas.current!.getContext('2d')!.putImageData(previous,0,0);setRevision(v=>v+1);}}}>Undo</button>
            <button className={button} disabled={!ready} onClick={()=>{remember();const ctx=canvas.current!.getContext('2d')!;ctx.clearRect(0,0,SIZE,SIZE);ctx.drawImage(original.current!,0,0);setRevision(v=>v+1);}}>Reset photo</button></div>
          <label className="block text-xs">Background tolerance: {tolerance}<input className="w-full" type="range" min="5" max="120" value={tolerance} onChange={e=>setTolerance(+e.target.value)}/></label>
          <div className="flex gap-2">{(['erase','restore'] as Tool[]).map(value=><button key={value} aria-pressed={tool===value} className={button} onClick={()=>setTool(value)}>{value==='erase'?'Erase brush':'Restore brush'}</button>)}</div>
          <label className="block text-xs">Brush size: {brush}<input type="range" className="w-full" min="4" max="100" value={brush} onChange={e=>setBrush(+e.target.value)}/></label>
        </section>
        <section className="space-y-4"><h3 className="font-editorial text-lg">Fresh from the press</h3>
          <div className="aspect-square rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-center">{preview?<img src={preview} alt="Your sticker with its selected border and colour treatment" className="w-full h-full object-contain"/>:<p className="text-sm text-[var(--text-muted)] p-8 text-center">Your next notebook favourite starts with a photo.</p>}</div>
          <label className="block text-xs">Sticker name<input value={name} maxLength={60} onChange={e=>setName(e.target.value)} className="block w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 mt-1"/></label>
          <label className="block text-xs">White border: {border}px<input type="range" className="w-full" min="0" max="24" value={border} onChange={e=>setBorder(+e.target.value)}/></label>
          <label className="block text-xs">Colour treatment<select value={style} onChange={e=>setStyle(e.target.value)} className="block w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 mt-1"><option value="original">Original</option><option value="warm">Autumn warmth</option><option value="mono">Ink & paper</option><option value="cool">Cool afternoon</option></select></label>
          <div className="flex flex-wrap gap-2"><button className={button} disabled={!ready||busy} onClick={save}>Add to my stickers</button><button className={button} disabled={!ready||busy} onClick={()=>void exportPng()}>Download PNG</button><button className={button} disabled={!ready||busy} onClick={()=>void exportPack()}>Four-look pack ZIP</button><button className={button} disabled={!ready||busy} onClick={()=>void exportSheet()}>A4 sheet PNG</button><button className={button} disabled={!ready||busy} onClick={printSheet}>Print / save PDF</button></div>
          <p role="status" aria-live="polite" className="text-xs min-h-10 text-[var(--text-secondary)]">{busy?'Preparing your sticker…':message}</p>
          <p className="text-[11px] text-[var(--text-muted)]">Automatic removal works best on plain backgrounds. Saved stickers use compact thumbnails. Downloads use the 576px working export; no artificial 4K or AI generation.</p>
        </section>
      </div>
    </div>
  </div>;
};
