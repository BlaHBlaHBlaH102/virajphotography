/** A close-up of a zoom lens: the distance window and the ring, ray-cast in one shader. Units are barrel radii. */
export const WIDE = 17;
export const TELE = 600;
export const MARKS = [17, 24, 35, 50, 85, 150, 200, 300, 400, 600];
export const TURN = 3.6; // radians the ring travels from one end to the other
export const TALL = 2.3; // height of the crop
const K = 0.12; // how far the barrel is tipped, which curves the edges of the rings

const SPAN = Math.log(TELE / WIDE);
export const toS = (mm: number) => Math.min(1, Math.max(0, Math.log(mm / WIDE) / SPAN));
export const toMm = (s: number) => WIDE * Math.exp(s * SPAN);
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;
uniform vec2 size;uniform float R,s,focus;uniform sampler2D ink;
const float K=${K},PI=3.14159265,TURN=${TURN.toFixed(2)};
float best,rad,Y,Ya,Yb;int id;
void part(vec2 q,float a,float b,float r,int i){
  if(abs(q.x)>=r)return;
  float c=sqrt(r*r-q.x*q.x),y=q.y+K*c;
  if(y>=a&&y<=b&&c>best){best=c;id=i;rad=r;Y=y;Ya=a;Yb=b;}
}
float g(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
float hash(vec2 p);
float bumps(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// studio light around the barrel: a tall softbox on the left, a weak one on the right, a rim on each edge
float gloss(float a){return .95*g(a,-.72,.13)+.28*g(a,-.45,.30)+.30*g(a,.80,.16)+.75*g(a,1.38,.13)+.55*g(a,-1.42,.10);}
float soft(float a){return .16+.62*max(0.,cos(a+.7))+.20*max(0.,cos(a-1.1));}
vec4 print(float a,float top,float h){return texture2D(ink,vec2(a/(2.*PI)+.5,(top+(Yb-Y)/(Yb-Ya)*h)/256.));}
vec3 over(vec3 c,vec4 t,float l){return c*(1.-t.a)+t.rgb*l;}
vec3 paint(float a,float t){
  // crinkle paint: small soft bumps, each with a lit side
  vec2 at=vec2(t,Y)*rad;
  float n=.65*bumps(at*95.)+.35*bumps(at*200.+7.);
  float tilt=(bumps(at*95.+vec2(.45,0.))-bumps(at*95.-vec2(.45,0.)))*.8+(bumps(at*200.+vec2(7.4,7.))-bumps(at*200.+vec2(6.6,7.)))*.4;
  float edge=.5*g(Y,Yb,.014)-.35*g(Y,Ya,.016);
  return vec3(.050,.050,.053)*soft(a+tilt*.3)*1.5*(.80+.36*n)+vec3(.30,.30,.31)*gloss(a+tilt*.20)*(.58+.42*n)+edge*vec3(.22)*soft(a);
}
// moulded rubber: a row of raised bars, each edge catching the light on its own side
vec3 rubber(float a,float t,float count,float duty){
  float f=fract(t*count/(2.*PI)),px=R*2.*PI/count*cos(a);
  float keep=smoothstep(1.6,4.5,px);
  float ends=smoothstep(0.,.035,Y-Ya-.03)*smoothstep(0.,.035,Yb-Y-.03);
  float up=smoothstep(0.,.10,f)*smoothstep(duty,duty-.10,f)*ends;
  float tip=(g(f,.05,.055)-g(f,duty-.05,.055))*ends*keep;
  up=mix(duty*.8*ends,up,keep);
  float b=clamp(a-tip*.75,-1.5,1.5);
  vec3 c=vec3(.040,.040,.042)*soft(b)*mix(.45,1.55,up)+vec3(.20)*gloss(b)*mix(.18,.80,up);
  c+=vec3(.10)*abs(tip)*soft(b)*up;
  return c*(.80+.40*bumps(vec2(t,Y)*95.));
}
float box(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
vec4 look(vec2 q){
  best=-9.;id=-1;
  part(q,-.5,.30,.97,4);part(q,.30,.32,.94,9);part(q,.32,.58,1.,5);part(q,.58,1.40,1.035,6);part(q,1.40,1.425,.95,9);part(q,1.425,3.,1.,7);
  if(id<0)return abs(q.x)<.97?vec4(.004,.004,.004,1.):vec4(0.); // the shadow where two rings meet
  vec3 c;
  float a=asin(clamp(q.x/rad,-1.,1.)),turn=a+(s-.5)*TURN;
  if(id==9)c=vec3(.008);
  else if(id==5){c=paint(a,turn);c=over(c,print(turn,0.,80.),.30+.70*soft(a));}
  else if(id==6)c=rubber(a,turn,64.,.66);
  else{
    c=paint(a,a);
    if(id==4&&abs(a)<.0085&&Y>.16)c=vec3(.93,.90,.85)*(.3+.7*soft(a));
    if(id==7){
      vec2 w=vec2(a,Y-1.83);
      float d=box(w,vec2(.56,.205),.07);
      if(d<.035){
        // bevel, then the scale a little below the clear plastic, then the shine on top of it
        c=vec3(.018)+vec3(.22)*smoothstep(.03,.0,abs(d-.018))*(.35+.65*smoothstep(.1,-.2,w.y));
        if(d<0.){
          float below=a*1.04,roll=below+(focus-.5)*2.9;
          c=vec3(.030,.030,.032)*(.5+.5*cos(a));
          vec4 t=texture2D(ink,vec2(roll/(2.*PI)+.5,(80.+(.20-w.y)/.40*130.)/256.));
          c=over(c,t,.95);
          c*=1.-.75*smoothstep(-.07,0.,d)*(.5+.5*step(0.,w.y));
          if(abs(a)<.011)c=mix(c,vec3(.95,.92,.86),.9*step(abs(w.y),.17));
          c+=vec3(.55,.60,.66)*.20*smoothstep(.02,-.02,abs(a+.36+w.y*.45)-.075);
          c+=vec3(.5)*.05*smoothstep(-.1,.2,w.y);
        }
      }
    }
  }
  return vec4(c,1.);
}
void main(){
  vec4 sum=vec4(0.);
  for(int i=0;i<4;i++){
    vec2 o=i==0?vec2(-.375,-.125):i==1?vec2(.125,-.375):i==2?vec2(.375,.125):vec2(-.125,.375);
    vec2 q=(gl_FragCoord.xy+o-vec2(size.x*.5,0.))/R;q.y-=K;
    sum+=look(q);
  }
  sum*=.25;
  gl_FragColor=vec4(pow(clamp(sum.rgb,0.,1.),vec3(.80)),sum.a);
}`;

/** All the lettering, unrolled: 2048 px is once around the barrel. */
function ink() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 256;
  const g = c.getContext("2d")!;
  const at = (angle: number) => 1024 + (angle / (2 * Math.PI)) * 2048;
  const say = (text: string, x: number, y: number, size: number, color: string, font: string) => {
    g.font = font.replace("{}", String(size)) + ',"Helvetica Neue",Arial,sans-serif';
    g.fillStyle = color;
    g.fillText(text, x, y);
  };
  g.textAlign = "center";
  g.textBaseline = "middle";
  const plain = '500 {}px "HNLT"';
  // focal lengths, with a tick below each
  for (const mm of MARKS) {
    const x = at((toS(mm) - 0.5) * TURN);
    say(String(mm), x, 33, 44, "#f3eee3", plain);
    g.fillRect(x - 1.75, 60, 3.5, 20);
  }
  // distance scale, feet over metres
  const rows: [number, string, string][] = [[0, "3", "1"], [0.2, "4", "1.2"], [0.4, "6", "2"], [0.6, "10", "3"], [0.8, "30", "10"], [1, "∞", "∞"]];
  for (const [f, ft, m] of rows) {
    const x = at((f - 0.5) * 2.9);
    const inf = ft === "∞";
    say(ft, x, inf ? 145 : 112, inf ? 80 : 40, inf ? "#f3eee3" : "#8fd08a", plain);
    if (!inf) say(m, x, 180, 40, "#f3eee3", plain);
  }
  say("ft", at(-1.72), 112, 32, "#8fd08a", plain);
  say("m", at(-1.72), 180, 32, "#f3eee3", plain);
  return c;
}

/** Draws the lens at zoom position s (0 wide, 1 long). Null when WebGL is not available. */
export function createLens(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const at = { size: u("size"), R: u("R"), s: u("s"), focus: u("focus") };
  const letter = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink());
  letter();
  return {
    letter,
    draw(s: number, focus: number, radius: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform1f(at.R, radius);
      gl.uniform1f(at.s, s);
      gl.uniform1f(at.focus, focus);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
