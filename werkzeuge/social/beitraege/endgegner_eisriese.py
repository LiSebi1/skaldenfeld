# Erzeuger für den Beitrag „Der erste Endgegner: Der Eisriese“ (Beschreibung: endgegner-eisriese.json).
# Wird von  paket.py post endgegner-eisriese  gestartet und legt in --ziel ab: bild-1.jpg, bild-2.jpg, bild-3.jpg (1080x1350) und clip-1.mp4 (1080x1920, 30 fps, stumm).
#   python endgegner_eisriese.py --ziel <ordner> --server http://localhost:<port> [--sprache de|en] [--venv-python <python mit PyAV>]
# Der Server muss ein Spiel liefern, das Mission 10 (Eisriese + Endgegner-Balken) enthält. Port 8137 ist tabu (wie bei paket.py).
#
# Spielaufnahmen: Das Spiel läuft im Chromium mit angehaltener virtueller Zeit (CDP Emulation.setVirtualTimePolicy). Pro Videobild wird die Zeit um genau 1/30 s
# weitergeschaltet und ein Bildschirmfoto (Seite 540x960, Skalierung 2 → 1080x1920) gemacht: gleichmäßig, ohne Ruckeln, scharf. Gekämpft wird echt nach den
# Spielregeln (nur Aufstellung und Befehl „Angriff“ sind gesetzt; die Lebenspunkte des Riesen sinken durch den Kampf). Der Sieg wird nicht gezeigt.
# Der Weihnachtsschmuck (localStorage skaldenfeld-jul = "0") ist aus, damit der Beitrag auch nach Weihnachten passt.
import argparse, json, math, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER.parent))
import paket as P   # Schriften, Farben, Logo, Bild-Rahmen: genau wie die anderen Social-Bilder

VOR = HIER / "endgegner-eisriese"
IDS = ["m1_ankunft", "m2_kupferhang", "m3_rabenfels", "m4_frostpass", "m5_gluttal", "m6_nebelfjord", "m7_eis", "m8_stahl", "m9_silber", "m10_eisriese"]
FPS = 30
LP_ENDE = 230          # Der Kampf wird gezeigt, bis der Riese so wenige Lebenspunkte hat (er hat 700) – danach Zeitlupe, Schnitt, kein Sieg
LP_MIN = 60            # Sicherung: darunter wird der Clip nicht erzeugt (der Sieg darf nie im Bild sein)

TEXT = {
    "de": {"kopf": "Der erste Endgegner", "name": "Der Eisriese", "unter": "Wächter des Riesengrabs", "mission": "Mission 10 · Akt 2", "tipp": "Tipp",
           "tipp1": "Äxte splittern.", "tipp2": "Speere halten ihn auf.", "tipp3": "Speerträger haben Bonus gegen große Bestien.",
           "frage": "Schaffst du ihn?", "gratis": "Kostenlos im Browser", "alpha": "Alpha · Mission 10", "lang": "de"},
    "en": {"kopf": "The first end boss", "name": "The Ice Giant", "unter": "Guardian of the Giant's Grave", "mission": "Mission 10 · Act 2", "tipp": "Tip",
           "tipp1": "Axes shatter.", "tipp2": "Spears hold him off.", "tipp3": "Spearmen get a bonus against large beasts.",
           "frage": "Can you beat him?", "gratis": "Free in your browser", "alpha": "Alpha · Mission 10", "lang": "en"},
}


def melde(*a):
    print(*a, flush=True)


# ====================================================================== Bild-Bausteine (HTML)
SCHNEE_JS = """
function rnd(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function schnee(id,n,seed,rmin,rmax,alpha,blur){const c=document.getElementById(id),x=c.getContext('2d'),r=rnd(seed);
  for(let i=0;i<n;i++){const rad=rmin+r()*(rmax-rmin);x.beginPath();x.fillStyle='rgba(235,246,255,'+(alpha*(0.5+r()*0.5))+')';
   if(blur){x.shadowColor='rgba(220,240,255,.8)';x.shadowBlur=blur}
   x.arc(r()*c.width,r()*c.height,rad,0,6.3);x.fill()}}
"""


STAGE_CSS = """
body{background:radial-gradient(95% 62% at 50% 46%,#34608a 0%,#183249 38%,#08111b 78%,#05080c 100%)}
.egbar{position:absolute;left:120px;right:120px;background:linear-gradient(180deg,#121d2c,#0a111c);border:3px solid #e6bc52;border-radius:18px;padding:12px 26px 20px;text-align:center;box-shadow:0 12px 34px rgba(0,0,0,.6)}
.egname{font-family:'Grenze Gotisch',serif;font-weight:800;font-size:46px;line-height:1.05;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.7)}
.egunter{font-weight:800;font-size:19px;letter-spacing:.14em;text-transform:uppercase;color:#9fb4c8;margin:2px 0 12px}
.egspur{position:relative;height:26px;border-radius:14px;background:#05080d;border:2px solid #2b3a4d;overflow:hidden}
.egfuell{position:absolute;left:0;top:0;bottom:0;width:100%;background:linear-gradient(180deg,#bfe6ff 0%,#74c0f5 45%,#3b8fd8 100%);border-radius:12px}
.egspur i{position:absolute;top:0;bottom:0;width:3px;margin-left:-1px;background:#e6bc52;opacity:.85}
.kopfz{position:absolute;left:0;right:0;text-align:center}
.eis{font-family:'Grenze Gotisch',serif;font-weight:800;color:#e8f6ff;text-shadow:0 0 28px rgba(143,208,255,.75),0 6px 0 #102540,0 10px 24px rgba(0,0,0,.7)}
"""


def vorlage(name):
    return (VOR / name).resolve().as_uri()


def seite(h, inhalt):
    return P.seiten_html(h, "<style>%s</style>%s" % (STAGE_CSS, inhalt))


def bild1(t):
    """Hauptbild 4:5: der Riese riesig und bedrohlich, von leicht unten, eisige dunkle Bühne, Schnee davor und dahinter."""
    inhalt = """
<canvas id=sh width=1080 height=1350 style='position:absolute;left:0;top:0'></canvas>
<div style='position:absolute;left:0;right:0;top:300px;height:900px;background:radial-gradient(48%% 55%% at 42%% 52%%,rgba(120,190,255,.40),rgba(120,190,255,0) 70%%)'></div>
<img src='%(riese)s' style='position:absolute;left:-10px;top:330px;width:1290px;transform-origin:50%% 100%%;transform:perspective(1300px) rotateX(7deg) scale(1.02);filter:drop-shadow(0 0 46px rgba(120,190,255,.55)) drop-shadow(0 30px 40px rgba(0,0,0,.65))'>
<div style='position:absolute;left:-120px;right:-120px;top:1020px;height:330px;border-radius:50%% 50%% 0 0;background:radial-gradient(70%% 100%% at 50%% 0%%,#f4faff 0%%,#c3dbef 55%%,#7d9fc0 100%%);box-shadow:0 -22px 60px rgba(180,220,255,.35)'></div>
<div style='position:absolute;left:-200px;width:700px;top:1090px;height:260px;border-radius:50%%;background:#e8f3fc;opacity:.95'></div>
<div style='position:absolute;right:-220px;width:760px;top:1110px;height:260px;border-radius:50%%;background:#dcebf8;opacity:.95'></div>
<canvas id=sv width=1080 height=1350 style='position:absolute;left:0;top:0'></canvas>
<div class=kopfz style='top:50px'><div class=klein style='font-size:34px;letter-spacing:.2em;color:#e6bc52;text-shadow:0 3px 10px rgba(0,0,0,.8)'>%(kopf)s</div>
<div class=eis style='font-size:%(gr)dpx;line-height:1.0;margin-top:2px'>%(name)s</div></div>
<div class=egbar style='top:1072px;left:150px;right:150px'><div class=egname>%(name)s</div><div class=egunter>%(unter)s</div>
<div class=egspur><div class=egfuell></div><i style='left:25%%'></i><i style='left:50%%'></i><i style='left:75%%'></i></div></div>
<script>%(js)s schnee('sh',140,7,1.2,3.4,.75,0);schnee('sv',70,11,3,9,.7,10);schnee('sv',26,13,10,17,.28,18);</script>
""" % {"riese": vorlage("frei-stehend.png"), "kopf": P.esc(t["kopf"]), "name": P.esc(t["name"]), "unter": P.esc(t["unter"]), "gr": 176 if t["lang"] == "de" else 160, "js": SCHNEE_JS}
    return seite(1350, inhalt)


def bild3(t):
    """Kurzer Tipp: „Äxte splittern. Speere halten ihn auf.“"""
    inhalt = """
<canvas id=sh width=1080 height=1350 style='position:absolute;left:0;top:0'></canvas>
<div style='position:absolute;left:0;right:0;top:80px;height:700px;background:radial-gradient(50%% 55%% at 55%% 50%%,rgba(120,190,255,.38),rgba(120,190,255,0) 70%%)'></div>
<img src='%(riese)s' style='position:absolute;left:-40px;top:20px;width:1160px;filter:drop-shadow(0 0 40px rgba(120,190,255,.5)) drop-shadow(0 26px 34px rgba(0,0,0,.6))'>
<div style='position:absolute;left:0;right:0;top:740px;bottom:0;background:linear-gradient(180deg,rgba(5,9,14,0) 0%%,rgba(5,9,14,.88) 22%%,#05090e 100%%)'></div>
<div class=kopfz style='top:790px'>
 <div class=klein style='font-size:34px;letter-spacing:.24em;color:#e6bc52'>%(tipp)s</div>
 <div class=eis style='font-size:118px;line-height:1.02;margin-top:8px'>%(t1)s</div>
 <div class=gold style='font-size:118px;line-height:1.02;color:#ffd77a;text-shadow:0 0 26px rgba(230,188,82,.45),0 6px 0 #4a3510,0 10px 24px rgba(0,0,0,.7)'>%(t2)s</div>
 <p class=txt style='margin:34px 90px 0;font-size:34px;color:#b9cbdc'>%(t3)s</p></div>
<canvas id=sv width=1080 height=1350 style='position:absolute;left:0;top:0'></canvas>
<script>%(js)s schnee('sh',120,5,1.2,3.2,.7,0);schnee('sv',60,17,3,8,.55,10);</script>
""" % {"riese": vorlage("frei-schlag.png"), "tipp": P.esc(t["tipp"]), "t1": P.esc(t["tipp1"]), "t2": P.esc(t["tipp2"]), "t3": P.esc(t["tipp3"]), "js": SCHNEE_JS}
    return seite(1350, inhalt)


def bild2(t, shot_pfad):
    """Kampfszene aus dem Spiel (Bildschirmfoto 1080x1350 mit dem Endgegner-Balken), mit Beschriftung und Logozeile."""
    inhalt = """
<img src='%(shot)s' style='position:absolute;left:0;top:0;width:1080px;height:1350px'>
<div style='position:absolute;left:0;right:0;top:0;height:220px;background:linear-gradient(180deg,rgba(5,9,14,.0),rgba(5,9,14,0))'></div>
<div style='position:absolute;left:0;right:0;bottom:126px;text-align:center'><span style='display:inline-block;padding:10px 26px;border-radius:30px;background:rgba(8,14,22,.82);border:2px solid #e6bc52;font-weight:900;font-size:30px;color:#f0e7d6'><span style='color:#e6bc52'>%(kopf)s</span> · %(mission)s</span></div>
""" % {"shot": Path(shot_pfad).resolve().as_uri(), "kopf": P.esc(t["kopf"]), "mission": P.esc(t["mission"])}
    return seite(1350, inhalt)


# ====================================================================== Bühne für die Clip-Teile (Canvas, Zeit t in Sekunden → Bild)
BUEHNE = """<!doctype html><meta charset=utf-8><style>@@CSS@@ html,body{margin:0;background:#05080c}canvas{display:block}</style>
<canvas id=c width=1080 height=1920></canvas>
<script>
@@RND@@
const T=@@TEXTE@@;
const IMG=new Image();IMG.src=@@RIESE@@;
const LOGO=new Image();LOGO.src=@@LOGO@@;
const cv=document.getElementById('c'),x=cv.getContext('2d');
const R=rnd(4242);
const FL=[];for(let i=0;i<420;i++){const l=i%3;FL.push({x:R()*1300-110,y:R()*2200,v:(70+R()*150)*(0.7+l*0.6),s:(1.2+R()*1.6)*(0.8+l*0.9),ph:R()*6.3,f:0.5+R()*1.5,a:0.45+R()*0.5,l:l})}
const ease=(u)=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
const klemm=(u)=>Math.max(0,Math.min(1,u));
function hintergrund(t,hell){
  const g=x.createLinearGradient(0,0,0,1920);g.addColorStop(0,'#0a1623');g.addColorStop(0.55,'#13283d');g.addColorStop(1,'#060a10');x.fillStyle=g;x.fillRect(0,0,1080,1920);
  const h=x.createRadialGradient(540,1000,60,540,1000,900);h.addColorStop(0,'rgba(90,160,230,'+(0.22+0.2*hell)+')');h.addColorStop(1,'rgba(90,160,230,0)');x.fillStyle=h;x.fillRect(0,0,1080,1920);
}
function nebel(t){
  for(let i=0;i<5;i++){const px=((i*370+t*(18+i*7))%1700)-310,py=1180+i*95+Math.sin(t*0.5+i)*26;
    const g=x.createRadialGradient(px,py,10,px,py,430);g.addColorStop(0,'rgba(170,205,235,.17)');g.addColorStop(1,'rgba(170,205,235,0)');x.fillStyle=g;x.fillRect(px-430,py-430,860,860)}
}
function schneeFall(t,ebene,wind){
  for(const f of FL){if(f.l!==ebene)continue;
    const yy=((f.y+f.v*t)%2300)-150,xx=((f.x+wind*t*(0.5+f.l*0.6)+Math.sin(t*f.f+f.ph)*(14+f.l*14))%1300+1300)%1300-110;
    x.globalAlpha=f.a*(ebene===2?0.8:1);x.fillStyle='#eef7ff';x.beginPath();x.arc(xx,yy,f.s,0,6.3);x.fill()}
  x.globalAlpha=1}
function riese(t,breite,fusx,fusy,hell,wackeln){
  if(!IMG.complete)return;
  const b=breite,h=b*1800/2556,l=fusx-0.335*b,o=fusy-0.94*h;
  x.save();x.filter='brightness('+hell+') saturate('+(0.5+hell*0.7)+')';x.shadowColor='rgba(110,185,255,'+(0.25+0.45*hell)+')';x.shadowBlur=70;
  x.drawImage(IMG,l,o,b,h);x.restore();
  return {l,o,b,h}
}
function augen(t,r,a){ if(!r||a<=0)return;
  for(const ex of [813/2556,957/2556]){const px=r.l+ex*r.b,py=r.o+(334/1800)*r.h,g=x.createRadialGradient(px,py,2,px,py,r.b*0.07);
    const p=a*(0.75+0.25*Math.sin(t*5));g.addColorStop(0,'rgba(215,245,255,'+p+')');g.addColorStop(1,'rgba(120,200,255,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,r.b*0.07,0,6.3);x.fill()}
}
function vignette(a){const g=x.createRadialGradient(540,960,500,540,960,1250);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,'+a+')');x.fillStyle=g;x.fillRect(0,0,1080,1920)}
function schriftC(txt,y,font,fill,ls,alpha){x.save();x.globalAlpha=alpha;x.font=font;x.fillStyle=fill;x.textAlign='center';x.textBaseline='alphabetic';
  if('letterSpacing' in x)x.letterSpacing=(ls||0)+'px';x.shadowColor='rgba(0,0,0,.85)';x.shadowBlur=18;x.shadowOffsetY=4;x.fillText(txt,540+(ls||0)/2,y);x.restore()}
const STAPF=[0.55,1.35,2.15,2.9],AMP=[7,10,15,22];
function bebenA(t){let ox=0,oy=0,st=0;for(let i=0;i<STAPF.length;i++){const d=t-STAPF[i];if(d>=0&&d<1.2){const e=Math.exp(-d*7)*AMP[i];ox+=e*Math.sin(d*55)*0.6;oy+=e*Math.cos(d*47);st+=Math.exp(-d*9)*(0.012+0.006*i)}}return {ox,oy,st}}
// Szene A: Schneetreiben und Stapfen (Länge 3,2 s)
function szeneA(t){
  const b=bebenA(t),u=ease(t/3.2);
  x.setTransform(1,0,0,1,0,0);hintergrund(t,u);
  x.save();x.translate(b.ox,b.oy);
  schneeFall(t,0,-60);nebel(t);
  const W=(1000+620*u)*(1+b.st),r=riese(t,W,560,1520+b.oy*0.4,0.07+0.5*u,0);
  augen(t,r,ease((t-1.1)/1.2));
  for(let i=0;i<STAPF.length;i++){const d=t-STAPF[i];if(d>=0&&d<1.0){const rr=R2[i];for(const p of rr){const k=d/1.0;x.globalAlpha=(1-k)*0.5;x.fillStyle='#dcecfa';x.beginPath();x.arc(p.x+p.vx*k*160,1540+p.vy*k*120,18+p.s*k*60,0,6.3);x.fill()}}}
  x.globalAlpha=1;schneeFall(t,1,-110);
  x.restore();
  schneeFall(t,2,-180);
  vignette(0.55);
  schriftC(T.unter.toUpperCase(),1700,'800 34px Nunito','#bcd6ee',8,ease((t-2.0)/0.7));
}
const R2=STAPF.map((_,i)=>{const q=rnd(900+i),a=[];for(let k=0;k<12;k++)a.push({x:300+q()*480,vx:(q()-0.5)*2,vy:-q()*1.4,s:q()});return a});
// Szene E: Schlusskarte (Länge 3,6 s)
function szeneE(t){
  x.setTransform(1,0,0,1,0,0);hintergrund(t,1);
  schneeFall(t+9,0,-70);nebel(t+3);
  const a=ease(t/0.55),atm=1+0.012*Math.sin(t*2.2);
  riese(t,1180*atm,520,1590,0.95,0);
  x.globalAlpha=1;schneeFall(t+9,1,-120);
  const g=x.createLinearGradient(0,120,0,820);g.addColorStop(0,'rgba(5,9,14,.82)');g.addColorStop(1,'rgba(5,9,14,0)');x.fillStyle=g;x.fillRect(0,0,1080,860);
  schriftC(T.frage,330+(1-a)*40,'800 150px "Grenze Gotisch"','#eaf7ff',0,a);
  schriftC(T.gratis,470+(1-ease((t-0.25)/0.5))*40,'900 64px Nunito','#e6bc52',2,ease((t-0.25)/0.5));
  schneeFall(t+9,2,-190);
  logozeile();
}
function logozeile(){
  const g=x.createLinearGradient(0,1820,0,1920);g.addColorStop(0,'rgba(11,9,8,.92)');g.addColorStop(1,'#0b0908');x.fillStyle=g;x.fillRect(0,1820,1080,100);
  x.fillStyle='#e6bc52';x.fillRect(0,1820,1080,4);
  x.drawImage(LOGO,250,1836,68,68);
  x.font='800 52px "Grenze Gotisch"';x.fillStyle='#e6bc52';x.textAlign='left';x.textBaseline='alphabetic';if('letterSpacing' in x)x.letterSpacing='0px';x.fillText('Skaldenfeld',334,1886);
  x.font='800 34px Nunito';x.fillStyle='#f0e7d6';x.fillText('spiel.skaldenfeld.com',612,1884);
}
</script>"""


# ====================================================================== Spiel-Aufnahme
KAMP = json.dumps({"version": 1, "clanRuhm": 0, "missionen": {i: {"sterne": 3, "ruhm": 60} for i in IDS}})
HIDE = "body>*:not(#karte):not(#schnee):not(#endgegner):not(#eg-auftritt):not(.sp-ov){display:none!important}"
OV_CSS = """
.sp-ov{position:fixed;left:0;right:0;z-index:2147483000;pointer-events:none;box-sizing:border-box;transition:none!important}
#ov-kopf{top:96px;text-align:center;font:900 18px Nunito,system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#e6bc52;text-shadow:0 2px 6px #000,0 0 14px #000;opacity:0}
#ov-vig{top:0;bottom:0;background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 45%,rgba(90,0,0,.62) 100%);opacity:0}
#ov-unten{bottom:0;height:50px;display:flex;align-items:center;justify-content:center;gap:10px;background:linear-gradient(0deg,rgba(14,10,7,.97),rgba(34,24,15,.93));border-top:2px solid #e6bc52;color:#f0e7d6;font:800 17px Nunito,system-ui,sans-serif}
#ov-unten img{height:34px;width:34px;border-radius:8px}
#ov-unten b{font-family:'Grenze Gotisch',Georgia,serif;color:#e6bc52;font-size:26px;font-weight:800}"""
OV_JS = """(a) => {
  const st = document.createElement('style'); st.textContent = a.css; document.head.append(st);
  const k = document.createElement('div'); k.id = 'ov-kopf'; k.className = 'sp-ov'; k.textContent = a.kopf;
  const v = document.createElement('div'); v.id = 'ov-vig'; v.className = 'sp-ov';
  const u = document.createElement('div'); u.id = 'ov-unten'; u.className = 'sp-ov';
  u.innerHTML = "<img src='/icons/logo.svg' alt=''><b>Skaldenfeld</b><span>spiel.skaldenfeld.com</span>";
  document.body.append(k, v, u);
}"""
SETUP = """(a) => {
  const h = window.heerfahrt, z = h.zustand(), ar = z.armee;
  z.besitz['kaltwald'] = 'spieler'; h.ansicht.setzeZustand(z);
  const r = ar.einheiten.find(u => u.typ === 'eisriese');
  const j = ar.einheiten.find(u => u.typ === 'jarl');
  j.lp = 5000; j.x = r.x + 6.2; j.y = r.y + 1.4;
  let nid = 9000;
  for (let i = 0; i < 4; i++) { const c = JSON.parse(JSON.stringify(j)); c.id = nid++; c.typ = 'speertraeger'; c.x = r.x + 6.9 + (i % 2) * 0.8; c.y = r.y + 0.8 + Math.floor(i / 2) * 1.2; c.lp = 5000; ar.einheiten.push(c); }
  h.ansicht.setzeArmee(ar, h.E);
  h.ansicht.kamera.max = 8;
}"""
ANGRIFF = """() => { const a = window.heerfahrt.zustand().armee, r = a.einheiten.find(u => u.typ === 'eisriese');
  a.einheiten.filter(u => u.seite === 'spieler').forEach(u => { u.ziel = { art: 'angriff', id: r.id }; }); }"""
KAMERA = """(a) => { const h = window.heerfahrt, r = h.zustand().armee.einheiten.find(u => u.typ === 'eisriese'); if (r) h.ansicht.kameraSetzen(r.x + a.dx, r.y + a.dy, a.z); }"""
RIESE_LP = """() => { const r = window.heerfahrt.zustand().armee.einheiten.find(u => u.typ === 'eisriese'); return r ? Math.round(r.lp) : 0; }"""


class Spiel:
    """Eine Spielseite mit angehaltener virtueller Zeit; vor(ms) schaltet genau so weit weiter."""

    def __init__(self, pw, server, vb, vh, lang):
        self.br = pw.chromium.launch()
        self.ctx = self.br.new_context(service_workers="block", viewport={"width": vb, "height": vh}, device_scale_factor=2)
        self.ctx.add_init_script("localStorage.setItem('skaldenfeld-kampagne', %s); localStorage.setItem('skaldenfeld-sprache','%s'); localStorage.setItem('skaldenfeld-jul','0');" % (json.dumps(KAMP), lang))
        self.pg = self.ctx.new_page()
        self.fehler = []
        self.pg.on("pageerror", lambda e: self.fehler.append(str(e)))
        self.pg.goto(server + "/heerfahrt.html?mission=m10_eisriese&filmszene=0")
        self.pg.wait_for_function("window.heerfahrt && window.heerfahrt.zustand().armee", timeout=30000)
        for txt in ("Überspringen", "Skip"):
            try: self.pg.get_by_text(txt).first.click(timeout=2500); break
            except Exception: pass
        for txt in ("Los geht's", "Let's go"):
            try: self.pg.get_by_text(txt).first.click(timeout=3000); break
            except Exception: pass
        self.pg.wait_for_timeout(500)
        self.pg.evaluate("document.fonts.load(\"800 30px 'Grenze Gotisch'\")")
        self.pg.evaluate(SETUP)
        self.pg.add_style_tag(content=HIDE)
        self.pg.wait_for_timeout(500)

    def overlay(self, kopf):
        self.pg.evaluate(OV_JS, {"css": OV_CSS, "kopf": kopf.upper()})

    def anhalten(self):
        self.cdp = self.ctx.new_cdp_session(self.pg)
        self.fertig = []
        self.cdp.on("Emulation.virtualTimeBudgetExpired", lambda e: self.fertig.append(1))
        self.cdp.send("Emulation.setVirtualTimePolicy", {"policy": "pause"})

    def vor(self, ms):
        self.fertig.clear()
        self.cdp.send("Emulation.setVirtualTimePolicy", {"policy": "advance", "budget": float(ms)})
        n = 0
        while not self.fertig:
            self.pg.wait_for_timeout(4); n += 1
            if n > 5000:
                raise SystemExit("virtuelle Zeit bleibt hängen")

    def lp(self):
        return self.pg.evaluate(RIESE_LP)

    def foto(self, pfad, q=92):
        self.pg.screenshot(path=str(pfad), type="jpeg", quality=q)

    def zu(self):
        self.ctx.close(); self.br.close()


def clip_spiel(pw, server, lang, T, ordner, start_nr):
    """Spielteil des Clips: Auftritt, Anmarsch, Kampf, Zeitlupe kurz vor der Entscheidung. Gibt (Bilderzahl, Ende_lp) zurück."""
    sp = Spiel(pw, server, 540, 960, lang)
    sp.overlay(T["kopf"])
    sp.pg.evaluate(KAMERA, {"dx": 1.0, "dy": -0.3, "z": 5.2})
    sp.pg.wait_for_timeout(400)
    sp.anhalten()
    n = start_nr
    dt = 1000.0 / FPS
    t = 0.0
    angriff = False
    ende_t = None
    zoom = 5.2

    def bild(dt_ms, kopf_a, vig_a):
        nonlocal n, t, zoom
        sp.pg.evaluate("(a)=>{document.getElementById('ov-kopf').style.opacity=a[0];document.getElementById('ov-vig').style.opacity=a[1]}", [kopf_a, vig_a])
        sp.pg.evaluate(KAMERA, {"dx": 1.0, "dy": -0.3, "z": zoom})
        sp.vor(dt_ms)
        sp.foto(ordner / ("f%05d.jpg" % n))
        n += 1; t += dt_ms / 1000.0

    # 1) Auftritt + Anmarsch + Kampf in Echtzeit-Schritten
    while True:
        kopf_a = min(1.0, max(0.0, (t - 0.25) / 0.4)) * min(1.0, max(0.0, (3.7 - t) / 0.4))
        if not angriff and t >= 0.8:
            sp.pg.evaluate(ANGRIFF); angriff = True
        zoom = 5.2 + 0.5 * min(1.0, t / 12.0)
        bild(dt, kopf_a, 0.0)
        lp = sp.lp()
        if t > 40:
            raise SystemExit("Kampf endet nicht (lp=%s)" % lp)
        if lp and lp <= LP_ENDE and t > 6:
            ende_t = t
            break
        if not lp:
            raise SystemExit("Der Riese ist schon gefallen – Aufstellung zu stark")
    melde("  Spielteil: %.1f s bis lp=%d (%d Bilder)" % (ende_t, lp, n - start_nr))
    # 2) Zeitlupe (Viertel-Tempo, 2,2 s im Clip), Rand rötlich, leichter Zoom
    zeitlupe = int(2.2 * FPS)
    for i in range(zeitlupe):
        k = i / (zeitlupe - 1.0)
        zoom = 5.8 + 0.8 * k
        bild(dt / 4.0, 0.0, min(1.0, k * 2.0) * (0.85 + 0.15 * math.sin(k * 14)))
        if sp.lp() < LP_MIN:
            raise SystemExit("Der Riese ist zu schwach – der Sieg darf nicht ins Bild kommen")
    lp_ende = sp.lp()
    if sp.fehler:
        melde("  Seitenfehler im Spiel:", [e[:100] for e in sp.fehler][:3])
    sp.zu()
    return n - start_nr, lp_ende


def blaue_pixel(pfad):
    """Wie viel Eisblau (hell, blau) steckt im oberen Bilddrittel? Der Riese blitzt bei Treffern weiß oder rot auf – diese Bilder werden nicht genommen."""
    from PIL import Image
    im = Image.open(pfad).convert("RGB").crop((0, 150, 1080, 800)).resize((270, 162))
    d = im.tobytes()
    return sum(1 for i in range(0, len(d), 3) if d[i + 2] - d[i] > 55 and d[i + 2] > 150 and d[i + 1] > 110)


def schuss_kampf(pw, server, lang, T, pfad):
    """Bild 2: Bildschirmfoto der Kampfszene (1080x1350) mit dem Balken. Aus den Bildern des Kampfs (Sekunde SCHUSS_T) wird das mit dem blauesten Riesen genommen."""
    sp = Spiel(pw, server, 540, 675, lang)
    kam = {"dx": 0.6, "dy": 0.9, "z": 4.4}
    sp.pg.evaluate(KAMERA, kam)
    sp.pg.wait_for_timeout(400)
    sp.anhalten()
    dt = 1000.0 / FPS
    t = 0.0
    sp.pg.evaluate(ANGRIFF)
    bester = (-1, None, 0)
    tmp = Path(pfad).parent
    while t < SCHUSS_T[1]:
        sp.pg.evaluate(KAMERA, kam)
        sp.vor(dt); t += dt / 1000.0
        if t >= SCHUSS_T[0]:
            sp.foto(tmp / "kandidat.jpg", 95)
            w = blaue_pixel(tmp / "kandidat.jpg")
            if w > bester[0]:
                shutil.copy(tmp / "kandidat.jpg", pfad); bester = (w, round(t, 2), sp.lp())
    (tmp / "kandidat.jpg").unlink()
    melde("  Kampfbild bei %s s, lp=%s, Blau-Wert %d" % (bester[1], bester[2], bester[0]))
    sp.zu()
    if bester[1] is None:
        raise SystemExit("Kampfbild nicht aufgenommen")


SCHUSS_T = (8.6, 10.2)   # Zeitraum (virtuelle Sekunden seit dem Angriffsbefehl), aus dem das Kampfbild gewählt wird (Balken deutlich gesunken)


# ====================================================================== Hauptteil
def bild_machen(br, html, pfad):
    P.html_zu_jpg(html, pfad, 1080, 1350, br)


def buehne_frames(br, szene, sek, ordner, start_nr, T):
    ctx = br.new_context(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    pg = ctx.new_page()
    f = ordner / "buehne.html"
    html = (BUEHNE.replace("@@CSS@@", P.BILD_CSS).replace("@@RND@@", SCHNEE_JS.split("function schnee")[0])
            .replace("@@TEXTE@@", json.dumps({"unter": T["unter"], "frage": T["frage"], "gratis": T["gratis"]}, ensure_ascii=False))
            .replace("@@RIESE@@", json.dumps(vorlage("frei-stehend.png"))).replace("@@LOGO@@", json.dumps(P.LOGO)))
    f.write_text(html, encoding="utf-8")
    pg.goto(f.as_uri())
    pg.evaluate("Promise.all([document.fonts.load('800 150px \"Grenze Gotisch\"'),document.fonts.load('900 64px Nunito'),document.fonts.load('800 34px Nunito'),document.fonts.load('800 52px \"Grenze Gotisch\"')])")
    pg.wait_for_function("IMG.complete && LOGO.complete", timeout=20000)
    pg.wait_for_timeout(300)
    n = int(round(sek * FPS))
    for i in range(n):
        pg.evaluate("(t)=>%s(t)" % szene, i / float(FPS))
        pg.screenshot(path=str(ordner / ("f%05d.jpg" % (start_nr + i))), type="jpeg", quality=92)
    ctx.close()
    f.unlink()
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ziel", required=True)
    ap.add_argument("--server", required=True)
    ap.add_argument("--sprache", choices=["de", "en"], default="de")
    ap.add_argument("--venv-python", required=True)
    ap.add_argument("--nur-bilder", action="store_true")
    ap.add_argument("--nur-clip", action="store_true")
    o = ap.parse_args()
    if ":8137" in o.server:
        raise SystemExit("Port 8137 ist tabu.")
    T = TEXT[o.sprache]
    ziel = Path(o.ziel); ziel.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="skd-eis-"))
    try:
        from PIL import Image
        with P.starte_playwright() as pw:
            br = pw.chromium.launch()
            if not o.nur_clip:
                melde("Bild 1 und 3 …")
                bild_machen(br, bild1(T), ziel / "bild-1.jpg")
                bild_machen(br, bild3(T), ziel / "bild-3.jpg")
                melde("Bild 2 (Spielaufnahme) …")
                schuss_kampf(pw, o.server, o.sprache, T, tmp / "kampf.jpg")
                bild_machen(br, bild2(T, tmp / "kampf.jpg"), ziel / "bild-2.jpg")
            if o.nur_bilder:
                br.close(); return 0
            fr = tmp / "frames"; fr.mkdir()
            A_S, E_S, UEB = 3.2, 3.6, 12
            melde("Clip Teil A (Schneetreiben, Stapfen) …")
            na = buehne_frames(br, "szeneA", A_S, fr, 0, T)
            melde("Clip Teil Spiel …")
            sp_dir = tmp / "spiel"; sp_dir.mkdir()
            ns, lp_ende = clip_spiel(pw, o.server, o.sprache, T, sp_dir, 0)
            melde("Clip Schlusskarte …")
            (tmp / "end").mkdir()
            ne = buehne_frames(br, "szeneE", E_S, tmp / "end", 0, T)
            br.close()
        # Zusammensetzen: A (weich in) Spiel, Spiel (kurz abdunkeln) Schlusskarte
        out = ziel / "_frames"; out.mkdir(exist_ok=True)
        nr = 0

        def kopie(src, nr):
            shutil.copy(src, out / ("f%05d.jpg" % nr))
        for i in range(na - UEB):
            kopie(fr / ("f%05d.jpg" % i), nr); nr += 1
        for i in range(UEB):   # Überblendung A → Spiel
            a = Image.open(fr / ("f%05d.jpg" % (na - UEB + i))).convert("RGB")
            b = Image.open(sp_dir / ("f%05d.jpg" % i)).convert("RGB")
            Image.blend(a, b, (i + 1) / (UEB + 1.0)).save(out / ("f%05d.jpg" % nr), quality=93); nr += 1
        for i in range(UEB, ns):
            kopie(sp_dir / ("f%05d.jpg" % i), nr); nr += 1
        VER = 9   # Spiel abdunkeln → Schlusskarte
        for i in range(VER):
            a = Image.open(sp_dir / ("f%05d.jpg" % (ns - 1))).convert("RGB")
            b = Image.open(tmp / "end" / "f00000.jpg").convert("RGB")
            Image.blend(a, b, (i + 1) / (VER + 1.0)).save(out / ("f%05d.jpg" % nr), quality=93); nr += 1
        for i in range(ne):
            kopie(tmp / "end" / ("f%05d.jpg" % i), nr); nr += 1
        melde("Clip: %d Bilder = %.1f s; Riese am Ende des Spielteils lp=%d" % (nr, nr / float(FPS), lp_ende))
        r = subprocess.run([o.venv_python, str(HIER.parent / "paket.py"), "_frames", str(out), str(ziel / "clip-1.mp4")], capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit("Kodieren fehlgeschlagen:\n" + r.stdout + r.stderr)
        shutil.rmtree(out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
