/**
 * The iris of the opening scene, ray-cast in one shader: seven blades lying on a tilted plane, their
 * thickness, the lens barrel behind them, and the sun coming through. The opening itself is left
 * transparent, so the photo under the canvas shows, with the flare added on top of it.
 */
export type Iris = {
  /** Center of the opening and its radius, in CSS pixels. */
  cx: number; cy: number; r: number;
  turn: number;
  /** How far the plane leans back, in radians, across and down. */
  tiltX: number; tiltY: number;
  /** Strength of the sun, and depth of the barrel behind the blades, 0 to 1. */
  sun: number; depth: number;
};
export const BLADES = 7;

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;
uniform vec2 size;uniform float k;
uniform vec3 hole;uniform float turn,sun,depth;uniform vec2 tilt;uniform vec3 glow;
const float N=${BLADES}.,STEP=6.2831853/N;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float bell(float x,float w){x/=w;return exp(-x*x);}
vec2 at(float a){return vec2(cos(a),sin(a));}

// Blade edges, with the opening's radius as 1. Each is nearly straight along the opening, bows out a
// touch, and runs off the screen. x is the distance past the edge, y the way along it.
vec2 edge(vec2 p,float i){
  float a=turn+(i+.5)*STEP;vec2 n=at(a);float t=dot(p,vec2(-n.y,n.x));
  float c=sin(STEP*.5)/.7,e=t/.7;
  return vec2(dot(p,n)-cos(STEP*.5)-.24*(sqrt(1.+c*c)-sqrt(1.+e*e)),t);
}
float outside(vec2 p){float d=-9.;for(float i=0.;i<N;i++)d=max(d,edge(p,i).x);return d;}

vec3 warm=vec3(1.,.80,.52);

// One blade: brushed black metal, lit from the upper left and by whatever comes through the opening.
vec3 blade(vec2 p,float px,vec2 sunAt){
  float id=0.;vec2 over=vec2(-9.),own=vec2(9.);
  vec2 prev=edge(p,N-1.);
  for(float i=0.;i<N;i++){
    vec2 e=edge(p,i);
    if(e.x>0.&&prev.x<=0.&&prev.y>0.){id=i;own=e;over=prev;}
    prev=e;
  }
  float a=turn+(id+.5)*STEP;vec2 n=at(a),t=vec2(-n.y,n.x);
  // brushing runs along the blade; two sizes of streak and a fine tooth
  vec2 q=vec2(dot(p,t),dot(p,n));
  float far=smoothstep(.0,.035,px);
  float fine=1.-smoothstep(.0008,.0035,px);
  float brush=(noise(vec2(q.x*2.2,q.y*210.+id*31.))-.5)*.34*(1.-far)+(noise(vec2(q.x*7.,q.y*560.))-.5)*.42*fine;
  float tooth=(hash(floor(q*340.)+id)-.5)*(1.-smoothstep(.0015,.006,px));
  // where the blade above has been sliding back and forth
  float worn=bell(-over.x-.16,.018)*.6+bell(-over.x-.21,.009)+bell(-over.x-.36,.03)*.4;
  worn*=.55+.45*noise(vec2(q.x*9.,id*7.));

  // each blade leans on the next like a shingle, so each has its own angle to the light
  vec3 up=normalize(vec3(-n*.17+t*brush*.05,1.));
  vec3 along=vec3(t,0.);
  vec3 key=normalize(vec3(-.55,.75,.62));
  vec3 mid=normalize(key+vec3(0.,0.,1.));
  float th=dot(along,mid);
  float satin=pow(sqrt(max(0.,1.-th*th)),34.);
  float diff=max(0.,dot(up,key));
  float len=length(p);
  vec3 c=vec3(.022,.0235,.027)*(.35+1.1*diff);
  c+=vec3(.120,.129,.147)*satin*diff*diff*(1.+brush*1.1)*(.55+.9*exp(-len*.35));
  c*=1.+brush*.6+tooth*.30;
  c+=vec3(.05)*worn*(.3+diff);

  // shadow of the blade above, then this blade's own ground edge
  float d=-over.x;
  c*=1.-.86*exp(-d*9.)-.12*exp(-d*2.4);
  float bevel=bell(own.x-max(.006,px*1.2),.006+px*.8);
  c+=vec3(.62,.64,.70)*bevel*(.16+.9*pow(diff,3.))*(.35+.65*exp(-max(0.,own.y-.4)*.55));
  c*=1.-.4*bell(own.x-.026,.011);

  // light from the opening: a wash over the near metal, the sun raking across it, and leaks between blades
  float near=max(0.,len-.86);
  c+=glow*(.10*exp(-near*6.)+.010*exp(-near*1.6))*(.9+brush);
  vec2 s=p-sunAt;float sd=length(s);
  c+=warm*sun*(.26*exp(-sd*3.8)+.028*exp(-sd*1.3))*(.85+brush*1.1)*(.4+.6*abs(dot(normalize(s+1e-4),n)));
  float gap=exp(-max(0.,over.y-.42)*(1.5+.9*sin(id*2.4+1.)));
  c+=mix(glow,warm,.55)*gap*(1.1*bell(d-px*1.2,.0045+px*.7)+.16*exp(-d*26.))*(.45+.55*sun);
  return c;
}

// The barrel behind the blades: a dark tube with a stack of machined baffles.
vec3 barrel(vec2 dir2,float depth,float ang,vec2 sunAt){
  float rib=fract(depth*13.);
  float step_=smoothstep(0.,.12,rib)*smoothstep(1.,.72,rib);
  float face=.5+.5*dot(dir2,normalize(-sunAt+1e-4));
  vec3 c=vec3(.015,.0155,.018)*(.4+step_);
  c+=mix(vec3(.62,.66,.75),warm,.35*sun)*(.022+.15*face*face*sun)*step_*exp(-depth*1.1);
  c+=warm*sun*.5*bell(rib-.13,.05)*pow(face,5.);
  return c*(.93+.14*noise(vec2(ang*150.,depth*60.)));
}

// Seven-sided ghost of the iris, as a lens throws them.
float ghost(vec2 p,float r,float soft){
  float a=atan(p.y,p.x)-turn,s=mod(a,STEP)-STEP*.5;
  float d=length(p)*mix(cos(s)/cos(STEP*.5),1.,.35)-r;
  return smoothstep(soft,-soft,d)*(.45+.55*smoothstep(-r*.55,0.,d));
}

void main(){
  vec2 frag=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/k;
  vec2 box=size/k;
  vec2 s=vec2(frag.x-hole.x,hole.y-frag.y); // from the center of the opening, y up
  float R=hole.z,F=.78*length(box);

  // the plane the blades lie on, leaning away from the viewer
  float cx=cos(tilt.x),sx=sin(tilt.x),cy=cos(tilt.y),sy=sin(tilt.y);
  vec3 U=vec3(cx,0.,-sx),V=vec3(-sx*sy,cy,-cx*sy),W=cross(U,V);
  vec3 dir=vec3(s,-F),eye=vec3(0.,0.,F);
  float slope=dot(dir,W);
  float t=-dot(eye,W)/slope;
  vec3 hit=eye+dir*t;
  vec2 p=vec2(dot(hit,U),dot(hit,V))/R;
  float px=t/(R*k)*1.2;
  // how far the ray moves across the plane for each radius it goes down behind it
  vec2 lean=vec2(dot(dir,U),dot(dir,V))/-slope;

  // the sun stands just inside the rim, up and to the right
  float sa=.86;vec2 sunP=at(sa)*.80;
  vec3 sun3=(U*sunP.x+V*sunP.y)*R;
  vec2 sunS=sun3.xy*F/(F-sun3.z);

  float d=outside(p);
  vec3 c=vec3(0.);float alpha=0.;

  if(d<px){
    // through the opening: the edge of the blades, then down the barrel
    float thick=.055*depth,deep=.62*depth,tube=1.02;
    vec2 back=p+lean*thick;
    float wall=smoothstep(-px,px,outside(back));
    vec2 end=p+lean*deep;
    float inTube=smoothstep(tube-px*1.5,tube+px*1.5,length(end));
    if(inTube>0.){
      // where along the way the ray meets the tube
      float A=dot(lean,lean),B=dot(p,lean),C=dot(p,p)-tube*tube;
      float z=clamp((-B+sqrt(max(0.,B*B-A*C)))/max(A,1e-5),0.,deep);
      vec2 w=p+lean*z;
      c=barrel(normalize(w),z,atan(w.y,w.x),sunP);alpha=inTube;c*=inTube;
    }
    if(wall>0.){
      vec3 rim=vec3(.05,.052,.058)+mix(glow,warm,.6)*(.09+.5*sun*exp(-1.6*length(p-sunP)));
      rim*=.88+.24*noise(vec2(atan(p.y,p.x)*220.,3.));
      c=mix(c,rim,wall);alpha=max(alpha,wall);
    }
    // the photo sits a little in shade near the metal
    float shade=(1.-alpha)*.42*exp(d*11.);
    alpha+=shade;
  }
  float cover=smoothstep(-px,px,d);
  if(cover>0.){
    vec3 b=blade(p,px,sunP);
    b*=1.-.30*smoothstep(1.4,5.,length(p));
    c=mix(c,b,cover);alpha=mix(alpha,1.,cover);
  }
  c=pow(max(c,0.),vec3(.80));

  // The flare is light on top of everything, so it adds color without covering what is under it.
  if(sun>0.){
    float unit=min(box.x,box.y);
    vec2 q=(s-sunS)/unit;float l=length(q),an=atan(q.y,q.x);
    vec3 f=vec3(0.);
    f+=vec3(1.,.93,.80)*.62*exp(-l*l*3200.)+warm*.20*exp(-l*18.)+vec3(1.,.55,.25)*.06*exp(-l*4.6);
    // starburst: two spikes for every blade
    float sp=pow(abs(cos((an-turn)*N)),70.),uneven=.55+.45*noise(vec2(an*3.,2.));
    f+=warm*sp*uneven*(.30*exp(-l*9.)+.022*exp(-l*2.8))*smoothstep(0.,.02,l);
    // shafts of light fanning out over the blades
    float ray=noise(vec2(an*7.+turn*2.,1.))*noise(vec2(an*17.-turn*3.,5.));
    f+=vec3(1.,.70,.40)*ray*.15*exp(-l*2.9)*smoothstep(.0,.12,l);
    // a thin horizontal streak
    f+=vec3(1.,.62,.36)*.09*bell(q.y,.0035)*exp(-abs(q.x)*2.6);
    // ghosts strung along the line through the middle of the frame
    vec2 mid=vec2(box.x*.5-hole.x,hole.y-box.y*.5),g=(s-mid)/unit,o=(sunS-mid)/unit;
    f+=vec3(.95,.42,.18)*.070*ghost(g+o*.38,.055,.004);
    f+=vec3(.30,.75,.55)*.050*ghost(g+o*.62,.030,.003);
    f+=vec3(.85,.30,.22)*.045*ghost(g+o*1.02,.115,.006);
    f+=vec3(.35,.50,.95)*.040*ghost(g+o*1.35,.062,.004);
    f+=vec3(1.,.75,.40)*.080*ghost(g-o*.45,.020,.003);
    // and a wide ring with a rainbow edge
    float ring=length(g+o*.75)-.42;
    f+=vec3(bell(ring,.012),bell(ring+.012,.012),bell(ring+.024,.012))*.035;
    c+=f*sun;
  }
  c+=(hash(gl_FragCoord.xy)-.5)/255.*step(.01,alpha); // keeps the dark gradients from banding
  gl_FragColor=vec4(c,alpha);
}`;

/** The strongest color in a photo, for the light it throws on the blades. */
export function glowOf(palette: string[]) {
  const best = palette
    .map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255))
    .sort((a, b) => Math.max(...b) - Math.min(...b) - Math.max(...a) + Math.min(...a))[0];
  const top = Math.max(...best);
  return best.map((v) => v / top);
}

/** Null when WebGL is not available. */
export function createIris(canvas: HTMLCanvasElement, glow: number[]) {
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
  const p = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["size", "k", "hole", "turn", "sun", "depth", "tilt", "glow"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform3f(u.glow, glow[0], glow[1], glow[2]);
  return (i: Iris, k: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.size, canvas.width, canvas.height);
    gl.uniform1f(u.k, k);
    gl.uniform3f(u.hole, i.cx, i.cy, Math.max(0.5, i.r));
    gl.uniform1f(u.turn, i.turn);
    gl.uniform2f(u.tilt, i.tiltX, i.tiltY);
    gl.uniform1f(u.sun, i.sun);
    gl.uniform1f(u.depth, i.depth);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
