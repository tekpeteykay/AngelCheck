/**
 * The piece of glass that lifts off the bottom menu while someone holds it, or taps an item (BottomNav.tsx).
 *
 * No browser lets a page bend what is behind an element on an iPhone, so the menu is drawn three times into small
 * pictures (soft, chosen, and lit up under the glass) and a shader bends those. While the glass is up, the real icons are
 * hidden and this canvas shows instead. Nothing runs, and nothing is shown, the rest of the time.
 */
export type Glass = {
  /** Lifts the glass off item `from` (-1: from nowhere, under the finger) towards the finger. False if this phone can't draw it. */
  lift: (from: number, x: number) => boolean;
  move: (x: number) => void;
  /** Goes from one item to another by itself, for a tap. */
  glide: (from: number, to: number, fade?: boolean) => boolean;
  /** Lets go. It shrinks back to the pill on item `to`; `fade`: it melts away there instead. */
  drop: (to: number, fade?: boolean) => void;
  stop: () => void;
};

const SIDE = 26, OVER = 22; // room round the menu for the glass to swell into

const VERT = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x+1.,1.-a.y)*.5;gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D soft,rest,lit;
uniform vec2 size,at,half_,bar,barHalf;
uniform float up,show,cell,dpr,dark;
uniform vec3 pill,ground,page;
float box(vec2 p,vec2 h){float r=min(h.x,h.y);vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec4 row(vec2 p){return mix(texture2D(rest,p/size),texture2D(lit,p/size),clamp(up*1.6-.3,0.,1.));}
// What the glass sees at one point: the menu's own words and icons, and the page past the menu's edge.
vec4 see(vec2 p){vec4 c=row(p);float b=box(p-bar,barHalf);float out_=smoothstep(-.5,1.5,b)*.62*up;float line=(1.-smoothstep(0.,1.4,abs(b)))*.35*up;
 vec4 back=vec4(page*out_,out_);back=back*(1.-line)+vec4(vec3(line),line);return c+back*(1.-c.a);}
void main(){
 vec2 p=v*size,q=p-at;
 float d=box(q,half_),near=1.-smoothstep(cell*.42,cell*.5,abs(q.x));
 vec4 c=mix(texture2D(soft,p/size),texture2D(rest,p/size),near*(1.-clamp(up*1.5,0.,1.))*show);
 float g=clamp(up,0.,1.);
 float shade=g*show*exp(-max(box(q-vec2(0.,4.),half_),0.)/7.)*mix(.2,.42,dark);
 c=vec4(c.rgb,c.a)+vec4(0.,0.,0.,shade)*(1.-c.a);
 float inside=clamp(.5-d*dpr,0.,1.)*show;
 if(inside>0.){
  float r=min(half_.x,half_.y);
  vec2 k=max(abs(q)-half_+r,0.);
  vec2 n=length(k)>.001?normalize(k)*sign(q+1e-5):vec2(0.,sign(q.y));
  float e=1.-clamp(-d/(r*.5),0.,1.),bend=e*e*e*g;
  vec2 mid=at+q/(1.+.13*up);
  vec4 a=see(mid+n*bend*17.),m=see(mid+n*bend*22.),z=see(mid+n*bend*28.);
  // Each colour bends by its own amount, which is where the rainbow comes from.
  float al=max(a.a,max(m.a,z.a));
  vec3 co=vec3(a.r+(al-a.a)*ground.r,m.g+(al-m.a)*ground.g,z.b+(al-z.a)*ground.b);
  vec4 l=vec4(co,al);
  float body=1.-clamp(up*1.5,0.,1.);
  l=l+vec4(pill*body,body)*(1.-l.a);
  float tint=mix(.16,.05,dark)*g;l=l+vec4(vec3(tint),tint)*(1.-l.a);
  // Rim: a thin rainbow, then the light catching the edge.
  float turn=atan(q.y/half_.y,q.x/half_.x);
  vec3 hue=.5+.5*cos(6.283*(vec3(0.,.33,.67)+e*1.3+turn*.55));
  float corner=.35+.65*pow(abs(sin(turn*2.)),2.);
  float ir=pow(e,5.)*corner*mix(.42,.5,dark)*g;
  l=vec4(mix(l.rgb,hue,ir),l.a+(1.-l.a)*ir);
  float edge=smoothstep(-1.7,-.5,d),glint=pow(abs(dot(n,vec2(-.5,-.866))),2.5);
  float w=edge*(.25+.75*glint)*mix(.95,.75,dark)*g;
  l=l*(1.-w)+vec4(vec3(w),w);
  float ring=smoothstep(-.9,0.,d)*mix(.3,.45,dark)*(1.-glint*.6)*g;
  l=l*(1.-ring)+vec4(ground*.12*ring,ring);
  c=mix(c,l,inside);
 }
 gl_FragColor=c;
}`;

type Ink = { icon: string; text: string; solid?: boolean };

/** Draws the menu's own icons, words and badges as they are laid out right now. */
function paint(c: CanvasRenderingContext2D, items: HTMLElement[], left: number, top: number, dpr: number, ink: Ink) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  const go = (el: Element, own: boolean) => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect(), x = r.left - left, y = r.top - top;
    if (el instanceof SVGSVGElement) {
      const scale = r.width / (el.viewBox.baseVal?.width || r.width);
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.lineCap = c.lineJoin = "round";
      c.strokeStyle = c.fillStyle = own ? s.color : ink.icon;
      // Under the glass the big shapes fill in solid, and small marks inside them (a tick, a smile) are cut out.
      const big: DOMRect[] = [];
      for (const shape of el.querySelectorAll<SVGGeometryElement>("path,circle,ellipse,rect")) {
        const g = getComputedStyle(shape), n = (k: string) => parseFloat(shape.getAttribute(k) ?? "0") || 0;
        let p = new Path2D();
        if (shape.tagName === "path") p = new Path2D(shape.getAttribute("d") ?? "");
        else if (shape.tagName === "rect") p.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx"));
        else p.ellipse(n("cx"), n("cy"), n("rx") || n("r"), n("ry") || n("r"), 0, 0, 7);
        const b = shape.getBBox(), mx = b.x + b.width / 2, my = b.y + b.height / 2;
        const solid = !!ink.solid && !own && b.width * b.height > 26;
        const inside = !solid && big.some((o) => mx > o.x && mx < o.x + o.width && my > o.y && my < o.y + o.height);
        if (solid) big.push(b);
        c.globalCompositeOperation = inside ? "destination-out" : "source-over";
        if (solid || g.fill !== "none") c.fill(p);
        if (g.stroke !== "none") {
          c.lineWidth = parseFloat(g.strokeWidth);
          c.stroke(p);
        }
      }
      c.restore();
      return;
    }
    const boxed = !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor);
    if (boxed) {
      const line = parseFloat(s.borderTopWidth) || 0;
      const round = (by: number) => {
        c.beginPath();
        c.roundRect(x + by, y + by, r.width - by * 2, r.height - by * 2, Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2));
      };
      c.save();
      const drop = [...s.boxShadow.matchAll(/([a-z]+\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px/g)].at(-1);
      if (drop && +drop[4] > 0) {
        c.shadowColor = drop[1];
        c.shadowOffsetY = +drop[3] * dpr;
        c.shadowBlur = +drop[4] * dpr;
        c.fillStyle = s.backgroundColor;
        round(Math.max(0, -drop[5]));
        c.fill();
      }
      c.restore();
      if (line) {
        c.fillStyle = s.borderTopColor;
        round(0);
        c.fill();
      }
      c.fillStyle = s.backgroundColor;
      round(line);
      c.fill();
    }
    for (const n of el.childNodes) {
      if (n instanceof Element) go(n, own || boxed);
      else if (n.nodeType === 3 && n.nodeValue?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(n);
        const t = range.getBoundingClientRect();
        c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        c.direction = s.direction as CanvasDirection;
        c.textAlign = "center";
        c.textBaseline = "alphabetic";
        c.fillStyle = own || boxed ? s.color : ink.text;
        const m = c.measureText(n.nodeValue);
        c.fillText(n.nodeValue.trim(), t.left + t.width / 2 - left, t.top - top + (t.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
      }
    }
  };
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const el of items) go(el, false);
}

// One canvas for the whole visit: phones only allow a page a few of these, and the menu comes and goes with the screens.
let shared: { canvas: HTMLCanvasElement; gl: WebGLRenderingContext; at: (name: string) => WebGLUniformLocation | null; ink: CanvasRenderingContext2D } | null | undefined;
function open() {
  if (shared && !shared.gl.isContextLost()) return shared;
  shared = null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  const ink = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!gl || !ink || !("roundRect" in ink)) return null;
  const prog = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(kind);
    if (!s) return null;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  ["soft", "rest", "lit"].forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, to] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, to);
    gl.uniform1i(gl.getUniformLocation(prog, name), i);
  });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const seen = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!seen.has(name)) seen.set(name, gl.getUniformLocation(prog, name));
    return seen.get(name)!;
  };
  return (shared = { canvas, gl, at, ink });
}

/** Gets the canvas ready ahead of time, so the first tap doesn't wait for it. */
export const warmGlass = () => void open();

/** A value on a spring. */
const spring = (x: number) => ({ x, v: 0 });
const pull = (s: { x: number; v: number }, to: number, stiff: number, damp: number, dt: number) => {
  s.v += ((to - s.x) * stiff - s.v * damp) * dt;
  s.x += s.v * dt;
};

/**
 * `nav` holds the items (its links), `host` is an empty span inside it for the canvas, `slot` holds the pill's
 * coloured part, looked up each time because React replaces it.
 * Colours come from the page: soft words from `nav`, lit ones from `host`, the chosen icon's from that part.
 */
export function createGlass(nav: HTMLElement, host: HTMLElement, slot: HTMLElement): Glass {
  let frame = 0, last = 0, held = false, alone = false, ghost = false, melt = false, age = 0, goal = 0, cell = 0;
  let mids: number[] = [];
  let x = spring(0), up = spring(0);
  let draw = () => {};

  const start = () => {
    const kit = open();
    if (!kit) return false;
    const { canvas, gl, at, ink } = kit;
    const knob = slot.firstElementChild as HTMLElement;
    nav.setAttribute("data-glass", ""); // first, so nothing is caught halfway through a press
    const bar = nav.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    const left = bar.left - SIDE, top = bar.top - OVER, W = bar.width + SIDE * 2, H = bar.height + OVER * 2;
    const items = [...nav.querySelectorAll<HTMLElement>("a")];
    mids = items.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2 - left; });
    canvas.width = ink.canvas.width = Math.round(W * dpr);
    canvas.height = ink.canvas.height = Math.round(H * dpr);
    canvas.style.cssText = `position:absolute;left:${-SIDE - nav.clientLeft}px;top:${-OVER - nav.clientTop}px;width:${W}px;height:${H}px`;
    if (canvas.parentNode !== host) host.append(canvas);
    const soft = getComputedStyle(nav).color, lit = getComputedStyle(host).color, chosen = getComputedStyle(knob);
    ([{ icon: soft, text: soft }, { icon: chosen.color, text: lit }, { icon: lit, text: lit, solid: true }] satisfies Ink[]).forEach((how, i) => {
      paint(ink, items, left, top, dpr, how);
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink.canvas);
    });
    const rgb = (color: string) => {
      ink.setTransform(1, 0, 0, 1, 0, 0);
      ink.clearRect(0, 0, 1, 1);
      ink.fillStyle = color;
      ink.fillRect(0, 0, 1, 1);
      return [...ink.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n / 255) as [number, number, number];
    };
    const [r, g, b] = rgb(lit), dark = r + g + b > 1.5;
    cell = (bar.width - 12) / items.length;
    const k = slot.getBoundingClientRect(), knobX = knob.offsetWidth / 2, knobHalf = knob.offsetHeight / 2, knobY = k.top + knob.offsetTop + knobHalf - top;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at("size"), W, H);
    gl.uniform2f(at("bar"), W / 2, H / 2);
    gl.uniform2f(at("barHalf"), bar.width / 2, bar.height / 2);
    gl.uniform1f(at("cell"), cell);
    gl.uniform1f(at("dpr"), dpr);
    gl.uniform1f(at("dark"), dark ? 1 : 0);
    gl.uniform3fv(at("pill"), rgb(chosen.backgroundColor));
    gl.uniform3fv(at("ground"), dark ? [0.1, 0.15, 0.4] : [0.95, 0.97, 0.98]);
    gl.uniform3fv(at("page"), dark ? [0.02, 0.04, 0.14] : [0.8, 0.84, 0.88]);
    draw = () => {
      const big = Math.max(0, up.x), run = Math.min(0.2, Math.abs(x.v) / 4200) * Math.min(1, big);
      const wide = knobX + (Math.min(cell * 0.66, 58) - knobX) * big;
      const tall = knobHalf + (bar.height / 2 + 5 - knobHalf) * big;
      gl.uniform2f(at("at"), x.x, knobY + (H / 2 - knobY) * Math.min(1, big));
      gl.uniform2f(at("half_"), wide * (1 + run), tall * (1 - run * 0.5));
      gl.uniform1f(at("up"), big);
      gl.uniform1f(at("show"), ghost ? Math.min(1, big * 1.4) : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return true;
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    held = false;
    nav.removeAttribute("data-glass");
    if (shared?.canvas.parentNode === host) shared.canvas.remove();
  };
  const tick = (now: number) => {
    if (!nav.isConnected || shared?.gl.isContextLost()) return stop();
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (; dt > 0; dt -= 1 / 240) {
      const step = Math.min(dt, 1 / 240);
      if (held) {
        age += step;
        if (alone) pull(x, goal, 260, 28, step); // slow enough to be seen going across
        else pull(x, goal, 620, 40, step);
        pull(up, 1, 480, 27, step); // swells a little past its size
      } else {
        pull(x, goal, 520, 38, step);
        pull(up, 0, 300, 34, step);
      }
    }
    // By itself, it stays whole until it is there. Counted in drawn time, so a slow moment while a page opens can't use it up.
    if (held && alone && Math.abs(goal - x.x) < cell * 0.08 && age > 0.3) {
      held = false;
      ghost = melt;
    }
    if (!held && up.x < 0.015 && Math.abs(goal - x.x) < 0.5) return stop();
    draw();
    frame = requestAnimationFrame(tick);
  };
  /** The finger can pull a little past the first and last items, against a growing pull. */
  const reach = (clientX: number) => {
    const at = clientX - nav.getBoundingClientRect().left + SIDE, lo = Math.min(...mids), hi = Math.max(...mids);
    const past = (by: number) => 9 * (1 - Math.exp(-by / 40));
    return at < lo ? lo - past(lo - at) : at > hi ? hi + past(at - hi) : at;
  };
  const begin = (from: number, to: () => number) => {
    const going = !!frame;
    cancelAnimationFrame(frame);
    if (!start()) {
      stop();
      return false;
    }
    held = true;
    goal = to();
    age = 0;
    if (!going) {
      ghost = from < 0;
      x = spring(mids[from] ?? goal);
      up = spring(0);
    }
    last = performance.now();
    draw();
    frame = requestAnimationFrame(tick);
    return true;
  };
  return {
    lift(from, clientX) {
      alone = false;
      return begin(from, () => reach(clientX));
    },
    move(clientX) {
      if (held && !alone) goal = reach(clientX);
    },
    glide(from, to, fade = false) {
      alone = true;
      const ok = begin(from, () => mids[to]);
      melt = fade;
      return ok;
    },
    drop(to, fade = false) {
      if (!held) return;
      alone = true; // a short press ends up here before the glass has got anywhere, so it finishes the trip first
      melt = fade;
      goal = mids[to] ?? goal;
    },
    stop,
  };
}
