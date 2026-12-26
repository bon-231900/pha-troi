import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{J as t}from"./vendor-icons-Cu8sAzJI.js";import{A as n,C as r,D as i,E as a,O as o,S as s,T as c,_ as l,a as u,b as d,c as f,d as p,f as m,g as h,h as g,i as _,j as v,k as y,l as b,m as x,n as S,o as C,p as ee,r as te,s as ne,t as re,u as ie,v as ae,w as oe,x as se,y as ce}from"./vendor-three-Cu0yp_nA.js";import{E as w,O as le,T,V as E,W as ue,h as de,o as fe,p as pe,s as me}from"./rules-BhNdzQPD.js";import{_ as he,a as ge,f as _e,i as ve,m as ye,n as be,o as xe,p as Se,r as Ce,t as we}from"./index-C9fUQoWC.js";import{t as Te}from"./vendor-react-AC3fW1Im.js";var D=e(t(),1),Ee=`
  uniform float uTime;
  uniform float uCrackProgress;

  varying vec3 vUnitDir;
  varying vec3 vNormalDir;
  varying float vDisplacement;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 unitDir = normalize(position);
    vUnitDir = unitDir;
    vNormalDir = normalize(normalMatrix * normal);

    vec3 displaced = position;
    float dispAmount = 0.0;

    // When uCrackProgress > 0.8: Vertex displacement shader jitters & warps the sky dome surface
    if (uCrackProgress > 0.8) {
      float cataclysm = clamp((uCrackProgress - 0.8) / 0.2, 0.0, 1.0);
      float cellPulse = sin(unitDir.x * 14.0 + uTime * 28.0) *
                        cos(unitDir.y * 12.0 - uTime * 32.0) *
                        sin(unitDir.z * 14.0 + uTime * 24.0);
      float highFreqJitter = (hash31(floor(unitDir * 12.0) + vec3(floor(uTime * 20.0))) - 0.5) * 2.0;
      dispAmount = (cellPulse * 0.22 + highFreqJitter * 0.18) * cataclysm;
      displaced += normal * dispAmount;
    }

    vDisplacement = dispAmount;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`,De=`
  uniform float uTime;
  uniform float uCrackProgress;

  varying vec3 vUnitDir;
  varying vec3 vNormalDir;
  varying float vDisplacement;

  // 3D Hash for Voronoi cellular feature points
  vec3 hash33(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
  }

  // 3D Voronoi Noise returning (F1: closest distance, F2: second closest distance, cellId)
  // F2 - F1 produces crisp polygonal cellular fracture lines across the 3D hemisphere
  vec3 voronoi3D(vec3 x) {
    vec3 n = floor(x);
    vec3 f = fract(x);

    float f1 = 8.0;
    float f2 = 8.0;
    float cellId = 0.0;

    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 o = hash33(n + g);
          vec3 r = g + (0.5 + 0.42 * sin(o * 6.2831)) - f;
          float d = dot(r, r);

          if (d < f1) {
            f2 = f1;
            f1 = d;
            cellId = o.x;
          } else if (d < f2) {
            f2 = d;
          }
        }
      }
    }

    return vec3(sqrt(f1), sqrt(f2), cellId);
  }

  void main() {
    // Intact sky dome: discard cheaply so our painted 2.5D Celestial Moon, Aurora & Ink Clouds shine cleanly
    if (uCrackProgress <= 0.08) {
      discard;
    }

    vec3 dir = normalize(vUnitDir);
    vec2 zenithOffset = dir.xz - vec2(0.0, 0.12);
    float distFromZenith = clamp(length(zenithOffset) * 1.35, 0.0, 1.0);

    // Crack reach expands from zenith outward to the dome edges as uCrackProgress rises from 0.08 -> 0.85
    float crackPhase = clamp((uCrackProgress - 0.08) / 0.77, 0.0, 1.0);
    float maxReach = mix(0.24, 1.25, crackPhase);
    float radialMask = smoothstep(maxReach, max(0.0, maxReach - 0.28), distFromZenith);
    if (radialMask <= 0.01) {
      discard;
    }

    // Single fast 3D Voronoi pass for crisp glowing fractures (saves ~60% fragment work vs dual pass)
    vec3 vPrimary = voronoi3D(dir * 5.2);
    float edgePrimary = vPrimary.y - vPrimary.x;

    float cataclysm = clamp((uCrackProgress - 0.8) / 0.2, 0.0, 1.0);
    float primaryWidth = mix(0.025, 0.145, pow(crackPhase, 1.2)) + cataclysm * 0.065;

    float primaryCrack = smoothstep(primaryWidth, primaryWidth * 0.12, edgePrimary) * radialMask;
    float crackHalo = exp(-edgePrimary * mix(22.0, 9.0, crackPhase)) * radialMask * (0.35 + 0.65 * crackPhase);

    vec3 deepMagmaOrange = vec3(1.0, 0.34, 0.06);
    vec3 brightDivineGold = vec3(1.0, 0.84, 0.28);
    vec3 whiteHotCore = vec3(1.0, 0.98, 0.9);
    vec3 lightningCyan = vec3(0.0, 0.95, 1.0);

    vec3 fissureColor = mix(deepMagmaOrange, brightDivineGold, primaryCrack);
    fissureColor = mix(fissureColor, whiteHotCore, pow(primaryCrack, 2.4));

    if (cataclysm > 0.0) {
      float lightningArc = step(0.62, sin(vPrimary.z * 32.0 + uTime * 22.0)) * cataclysm;
      fissureColor = mix(fissureColor, lightningCyan, lightningArc * 0.72);
    }

    vec3 outColor = deepMagmaOrange * crackHalo * (0.85 + cataclysm * 0.9) + fissureColor * primaryCrack * (1.35 + cataclysm * 0.95);
    float outAlpha = clamp(primaryCrack * 0.95 + crackHalo * 0.45, 0.0, 1.0);
    if (outAlpha <= 0.02) {
      discard;
    }

    gl_FragColor = vec4(outColor, outAlpha);
  }
`;function Oe(){let e=new p,t=new i(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new a({uniforms:n,vertexShader:Ee,fragmentShader:De,side:2,transparent:!0,depthWrite:!1,fog:!1}),o=new g(t,r);o.position.set(0,.2,.5),o.rotation.x=-1.42,o.renderOrder=0,e.add(o);let s=new C(.42,.14,3);s.rotateX(Math.PI/2);let c=new l({color:1976635,metalness:.88,roughness:.25,emissive:new u(16749824),emissiveIntensity:2.2,side:2,fog:!1}),d=new x(s,c,w);d.instanceMatrix.setUsage(b),d.visible=!1,d.frustumCulled=!1,d.renderOrder=4,e.add(d);let f=new u;for(let e=0;e<w;e++){let t=e%5;t===0?f.setHex(16765503):t===1?f.setHex(16733440):t===2?f.setHex(61695):f.setHex(3359061),d.setColorAt(e,f)}d.instanceColor&&(d.instanceColor.needsUpdate=!0);let m=E(w,9.2),h=!1,_=0,v=new ae,y=e=>{for(let t=0;t<w;t++){let n=ue(m,t,e,T);v.position.set(n.x,n.y,n.z),v.rotation.set(n.rx,n.ry,n.rz),v.scale.setScalar(n.scale),v.updateMatrix(),d.setMatrixAt(t,v.matrix)}d.instanceMatrix.needsUpdate=!0},S=()=>{m=E(w,9.2),h=!0,_=0,o.visible=!1,d.visible=!0,y(0)};return{group:e,domeMesh:o,shatterInstancedMesh:d,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!h&&S(),h&&(_+=t,y(_),_>=2.4&&(d.visible=!1))},triggerSkyShatter:S,resetSkyDome:()=>{h=!1,_=0,o.visible=!0,d.visible=!1,n.uCrackProgress.value=0},isShattered:()=>h,getFragmentCount:()=>w,dispose:()=>{t.dispose(),r.dispose(),s.dispose(),c.dispose(),d.dispose()}}}var O=Te(),k=24,ke=8,Ae=.35,je=.15,A=.003,Me={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Ne={thunder:{glow:`#00F0FF`,light:`#38BDF8`,spark:`#E0F2FE`},fire:{glow:`#FF5500`,light:`#FB923C`,spark:`#FED7AA`},gravity:{glow:`#A855F7`,light:`#C084FC`,spark:`#F3E8FF`},mystic:{glow:`#10B981`,light:`#34D399`,spark:`#D1FAE5`}},j={hero:{gold:`#FFD700`,rim:`#F59E0B`,glow:`#00F0FF`,gem:`#00F0FF`,text:`#FFFFFF`,bg1:`rgba(12, 18, 36, 0.96)`,bg2:`rgba(4, 7, 16, 0.98)`},thunder:{gold:`#7DD3FC`,rim:`#00F0FF`,glow:`#00F0FF`,gem:`#38BDF8`,text:`#E0F2FE`,bg1:`rgba(8, 18, 36, 0.95)`,bg2:`rgba(3, 8, 20, 0.98)`},fire:{gold:`#FDE68A`,rim:`#FF7700`,glow:`#FF5500`,gem:`#FB923C`,text:`#FED7AA`,bg1:`rgba(28, 12, 8, 0.95)`,bg2:`rgba(12, 4, 3, 0.98)`},mystic:{gold:`#A7F3D0`,rim:`#10B981`,glow:`#10B981`,gem:`#34D399`,text:`#D1FAE5`,bg1:`rgba(6, 26, 18, 0.95)`,bg2:`rgba(2, 12, 8, 0.98)`},gravity:{gold:`#E9D5FF`,rim:`#A855F7`,glow:`#C084FC`,gem:`#C084FC`,text:`#F3E8FF`,bg1:`rgba(20, 10, 32, 0.95)`,bg2:`rgba(8, 4, 16, 0.98)`}},Pe=`
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Fe=`
  uniform float uTime;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uCrackColor;
  uniform float uCrackProgress;
  uniform float uFlash;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.14, 0.86, elev));

    // Subtle cosmic aurora wash
    float aurora = sin(dir.x * 4.2 + uTime * 0.18) * cos(dir.z * 3.5 - uTime * 0.14);
    float auroraMask = smoothstep(0.08, 0.65, dir.y) * smoothstep(0.25, 0.92, aurora * 0.5 + 0.5);
    col += uCrackColor * auroraMask * (0.06 + uCrackProgress * 0.22 + uFlash * 0.16);

    // Crisp pinpoint stars high in night sky (never cluttering the mountains)
    vec3 grid = dir * 165.0;
    vec3 cell = floor(grid);
    vec3 local = fract(grid) - 0.5;
    float starRand = hash31(cell);
    if (starRand > 0.986 && dir.y > 0.14) {
      float d = length(local);
      float dotAlpha = smoothstep(0.11, 0.015, d);
      float twinkle = 0.5 + 0.5 * sin(uTime * 2.4 + starRand * 120.0);
      col += vec3(0.85, 0.94, 1.0) * dotAlpha * twinkle * 0.55;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`,Ie=`
  attribute vec3 aVelocity;
  attribute vec2 aLifetime;
  attribute vec3 aColor;
  attribute float aSize;

  uniform float uTime;
  uniform float uGravity;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float age = uTime - aLifetime.x;
    float duration = max(0.05, aLifetime.y);

    if (age < 0.0 || age > duration || aSize <= 0.01) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = vec3(0.0);
      return;
    }

    float life = clamp(age / duration, 0.0, 1.0);
    vec3 pos = position + aVelocity * age + vec3(0.0, -0.5 * uGravity * age * age, 0.0);

    // Subtle bounce on central dais surface
    if (pos.y < 0.05) {
      pos.y = 0.05 + abs(pos.y - 0.05) * 0.28;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float fadeIn = smoothstep(0.0, 0.05, life);
    float fadeOut = 1.0 - smoothstep(0.32, 1.0, life);
    vAlpha = fadeIn * fadeOut;
    vColor = aColor;

    float dist = max(1.8, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (1.85 / dist) * (0.45 + 0.55 * fadeOut), 1.5, 10.5);
  }
`,Le=`
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * 18.0);
    float halo = smoothstep(0.48, 0.06, d);
    vec3 col = mix(vColor, vec3(1.0, 0.98, 0.9), core * 0.85);
    float alpha = clamp(vAlpha * (core * 1.25 + halo * 0.45), 0.0, 1.0);
    if (alpha <= 0.02) discard;

    gl_FragColor = vec4(col * (1.15 + core * 0.7), alpha);
  }
`;function Re(){let e=[],t=[-1.22,-.96,-.7,-.44,.44,.7,.96,1.22];for(let n=0;n<8;n++){let r=t[n],i=Math.sin(r)*4.6,a=-1.6-Math.cos(r)*2.4;e.push({id:n,x:i,y:.08,z:a,scale:.95,facing:i<0?1:-1,speed:.95+n%4*.08,phase:n*.17%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][n%4]})}let n=[-1.42,-1.24,-1.06,-.88,-.68,-.48,.48,.68,.88,1.06,1.24,1.42];for(let t=0;t<12;t++){let r=n[t],i=Math.sin(r)*6.6,a=-4.2-Math.cos(r)*3.2;e.push({id:8+t,x:i,y:.75+t%2*.25,z:a,scale:.82,facing:i<0?1:-1,speed:.92+t%5*.07,phase:t*.23%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}let r=[-1.3,-.95,.95,1.3];for(let t=0;t<4;t++){let n=r[t],i=Math.sin(n)*7.4,a=-6.6-Math.cos(n)*2.6;e.push({id:20+t,x:i,y:1.95+(t===1||t===2?.2:0),z:a,scale:.72,facing:i<0?1:-1,speed:1+t%3*.06,phase:t*.31%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}return e}function ze(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=Me[i]||`thunder`,c=a?j.hero:j[s]||j.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(148, 163, 184, 0.4)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(148, 163, 184, 0.75)`,e.fillText(r,0,1),e.restore(),e.restore()}function Be(e,t,n,r){let i=e.scale??1,a=e.w*i*r,o=e.h*i*r,s=new d(a,o);s.translate((.5-e.pivotX)*a,(e.pivotY-.5)*o,0);let c=e.x/t,l=(e.x+e.w)/t,u=1-e.y/n,f=1-(e.y+e.h)/n,p=s.attributes.uv;for(let e=0;e<p.count;e++){let t=p.getX(e),n=p.getY(e);p.setXY(e,c+t*(l-c),f+n*(u-f))}return p.needsUpdate=!0,s}function Ve(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{let r=e;r.geometry&&t.add(r.geometry);let i=r.material;Array.isArray(i)?i.forEach(e=>n.add(e)):i&&n.add(i)}),n.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&r.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof o&&r.add(e.value)}),e.dispose()}),r.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function He(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var Ue=(0,D.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:o,gameState:C,playerName:w=``,onHeroStrikeAction:T,onPeerAutonomousDamage:E,className:ue=``,equippedSkinId:Te=`skin_default`,weaponTier:Ee=`weapon_tier_1`,autoForgeGolemActive:De=!1,qualityTier:j,vaultId:Ue,onWebGLUnavailable:M},N){let We=(0,D.useRef)(null),Ge=(0,D.useRef)(null),Ke=(0,D.useRef)(null),qe=(0,D.useMemo)(()=>j??Ce(),[j]),Je=(0,D.useRef)(e),Ye=(0,D.useRef)(t),Xe=(0,D.useRef)(o),Ze=(0,D.useRef)(C),Qe=(0,D.useRef)(w),$e=(0,D.useRef)(Te),et=(0,D.useRef)(Ee),tt=(0,D.useRef)(De),nt=(0,D.useRef)(Ue),P=(0,D.useRef)(qe),F=(0,D.useRef)(T),I=(0,D.useRef)(E),rt=(0,D.useRef)(M);Je.current=e,Ye.current=t,Xe.current=o,Ze.current=C,Qe.current=w,$e.current=Te,et.current=Ee,tt.current=De,nt.current=Ue,P.current=qe,F.current=T,I.current=E,rt.current=M;let it=(0,D.useRef)(null),at=(0,D.useRef)(null),ot=(0,D.useRef)(null),st=(0,D.useRef)(null),ct=(0,D.useRef)(null),lt=(0,D.useRef)(null),ut=(0,D.useRef)(null),dt=(0,D.useRef)(null),ft=(0,D.useRef)(null),pt=(0,D.useRef)(null),mt=(0,D.useRef)(0);(0,D.useImperativeHandle)(N,()=>({triggerHeroStrike:(e=!1)=>{it.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{at.current?.(e,t)},triggerPeerWave:()=>{ot.current?.()},triggerRemotePeerStrike:e=>{st.current?.(e)},updateRemotePeers:e=>{ct.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{lt.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{ut.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{dt.current?.(e)},reset:()=>{ft.current?.()}}),[]);let ht=(0,D.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&We.current){let n=We.current.getBoundingClientRect();pt.current?.(e-n.left,t-n.top)}(Ze.current===`playing`||Ze.current===`title`)&&F.current?.(!1)},[]),gt=(0,D.useCallback)(e=>{mt.current=performance.now();let t=e.touches[0]||e.changedTouches[0];ht(t?.clientX,t?.clientY)},[ht]),_t=(0,D.useCallback)(e=>{performance.now()-mt.current<450||ht(e.clientX,e.clientY)},[ht]);return(0,D.useEffect)(()=>{let e=We.current,t=Ge.current,o=Ke.current;if(!e||!t||!o)return;if(!ge()){rt.current?.();return}let C=we[P.current],w;try{w=new re({canvas:t,antialias:P.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{rt.current?.();return}let T=o.getContext(`2d`),E=!1,ue=!1,Ce=0,Te=e=>{e.preventDefault(),ue=!0,rt.current?.()};t.addEventListener(`webglcontextlost`,Te),w.outputColorSpace=oe,w.toneMapping=4,w.toneMappingExposure=1.16;let D=`./`.endsWith(`/`)?`./`:`.//`,Ee=`./`.endsWith(`/`)?`./`:`.//`,De=()=>{let e=nt.current??fe.find(e=>e.maxHp===Ye.current)?.id??1;return ve(e)},O=De(),j=new c,Ue=new ie(O.fogHex,.017);j.fog=Ue;let M=Math.max(320,e.clientWidth||window.innerWidth),N=Math.max(320,e.clientHeight||window.innerHeight),qe=new v(0,1.35,11.2),F=new v(0,2.35,-2),I=new ce(36,M/N,.1,200);I.position.copy(qe),I.lookAt(F);let mt=()=>{if(!e||ue)return;M=Math.max(320,e.clientWidth||window.innerWidth),N=Math.max(320,e.clientHeight||window.innerHeight);let t=we[P.current].maxDpr,n=Math.min(t,window.devicePixelRatio||1);w.setPixelRatio(n),w.setSize(M,N,!1),I.aspect=M/N,I.updateProjectionMatrix(),(o.width!==Math.floor(M*n)||o.height!==Math.floor(N*n))&&(o.width=Math.floor(M*n),o.height=Math.floor(N*n))};mt();let ht=new ResizeObserver(mt);ht.observe(e);let gt=new y,_t=[],L=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=gt.load(`${D}${r}`,e=>{E||n?.(e)});return i.colorSpace=t?oe:``,i.anisotropy=P.current===`high`?4:1,_t.push(i),i},vt={uTime:{value:0},uPrimaryColor:{value:new u(O.skyPrimaryHex)},uSecondaryColor:{value:new u(O.skySecondaryHex)},uCrackColor:{value:new u(O.crackHex)},uCrackProgress:{value:0},uFlash:{value:0}},yt=new i(58,48,32),bt=new a({uniforms:vt,vertexShader:Pe,fragmentShader:Fe,side:1,depthWrite:!1,fog:!1}),xt=new g(yt,bt);xt.renderOrder=-4,j.add(xt);let R=Oe();R.group.position.set(0,1.2,-9.5),R.group.scale.setScalar(1.55),R.domeMesh.renderOrder=3,j.add(R.group);let St=new d(42,18),Ct=L(`assets/art/sky_aurora_nebula.webp`,!0),wt=new h({map:Ct,transparent:!0,opacity:.62,blending:2,depthWrite:!1,fog:!1}),Tt=new g(St,wt);Tt.position.set(0,7.6,-29),Tt.renderOrder=-3,j.add(Tt);let Et=new d(5.6,5.6),Dt=L(`assets/art/sky_celestial_moon.webp`,!0),Ot=new h({map:Dt,transparent:!0,opacity:.92,blending:2,depthWrite:!1,fog:!1}),kt=new g(Et,Ot);kt.position.set(6.4,6.7,-27),kt.renderOrder=-2,j.add(kt);let At=new d(11.5,6.8),jt=L(`assets/art/bg_floating_temple.webp`,!0),Mt=new h({map:jt,transparent:!0,opacity:.65,depthWrite:!1}),Nt=new g(At,Mt);Nt.position.set(-7.2,5.2,-23),Nt.renderOrder=-1,j.add(Nt);let Pt=new d(40,14),Ft=L(`assets/art/sky_drifting_clouds.webp`,!0),It=new h({map:Ft,transparent:!0,opacity:.24,blending:2,depthWrite:!1}),Lt=new g(Pt,It);Lt.position.set(0,3.6,-15),Lt.renderOrder=0,j.add(Lt);let Rt=new m(14412542,1976635,1.65);j.add(Rt);let zt=new f(O.directionalHex,1.35);zt.position.set(1.5,9.5,4.5),j.add(zt);let Bt=new f(16774368,1.45);Bt.position.set(.35,2.2,6.5),j.add(Bt);let Vt=new se(16742195,3.2,14,1.4);Vt.position.set(-2.05,1.15,.95),j.add(Vt);let Ht=new se(61695,.75,12,1.3);Ht.position.set(.46,1.1,1.2),j.add(Ht);let Ut=new d(36,18),Wt=L(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&Kt.scale.set(1,36*(t.height/t.width)/18,1)}),Gt=new h({map:Wt,transparent:!0,alphaTest:.05,depthWrite:!1}),Kt=new g(Ut,Gt);Kt.position.set(0,2.25,-18),Kt.renderOrder=1,j.add(Kt);let qt=new d(22,12.28),Jt=L(`assets/art/grand_amphitheater_terraces.webp`,!0),Yt=new h({map:Jt,transparent:!0,alphaTest:.05}),Xt=new g(qt,Yt);Xt.position.set(0,1.15,-8),Xt.renderOrder=2,j.add(Xt);let Zt=new p;Zt.position.set(0,0,0),j.add(Zt);let Qt=new d(4.8,2.4),$t=L(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&tn.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),en=new h({map:$t,transparent:!0,alphaTest:.05}),tn=new g(Qt,en);tn.position.set(0,-.58,-.06),tn.rotation.x=-.14,tn.renderOrder=3,Zt.add(tn);let nn=new r(.45,.92,48),rn=new h({color:61695,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),an=new g(nn,rn);an.position.set(.08,.02,.25),an.rotation.x=-Math.PI*.44,an.renderOrder=4,Zt.add(an);let on=new d(1.15,1.35),sn=L(`assets/art/celestial_furnace.webp`,!0,e=>{let t=e.image;if(t&&t.width>0&&t.height>0){let e=1.15*(t.height/t.width)/1.35;for(let t of[ln,un])t.scale.set(1,e,1),t.position.y=-.28+1.35*e/2}}),cn=new h({map:sn,transparent:!0,alphaTest:.05}),ln=new g(on,cn);ln.position.set(-2.05,.48,.12),ln.renderOrder=5,j.add(ln);let un=new g(on,cn);un.position.set(2.05,.48,.12),un.renderOrder=5,j.add(un);let dn={lightning:L(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:L(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:L(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},fn=new d(.95,1.25),pn=new l({map:dn.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),mn=new g(fn,pn);mn.position.set(.46,.48,.26),mn.renderOrder=8,j.add(mn);let hn=Re(),z=new Float32Array(k).fill(-1),gn=new Map,_n=null,vn=L(`assets/art/atlases/forge_actors_atlas.webp`,!0),yn=C.enableNormalMaps?L(`assets/art/atlases/forge_actors_atlas_n.webp`,!1):null,bn=new d(1.15,.96);bn.translate(0,.46,0);let xn=new Float32Array(96),Sn=new Float32Array(k).fill(1),Cn=new Float32Array(k).fill(0),wn=new ee(xn,4);wn.setUsage(b);let Tn=new ee(Sn,1);Tn.setUsage(b);let En=new ee(Cn,1);En.setUsage(b),bn.setAttribute(`aUvRect`,wn),bn.setAttribute(`aFacing`,Tn),bn.setAttribute(`aAlpha`,En);let Dn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
            attribute vec4 aUvRect;
            attribute float aFacing;
            attribute float aAlpha;
            varying float vPeerAlpha;`).replace(`#include <uv_vertex>`,`#include <uv_vertex>
            vPeerAlpha = aAlpha;
            vec2 peerAtlasUv = vec2(
              mix(aUvRect.x, aUvRect.z, aFacing < 0.0 ? 1.0 - uv.x : uv.x),
              mix(1.0 - aUvRect.w, 1.0 - aUvRect.y, uv.y)
            );
            #ifdef USE_MAP
              vMapUv = peerAtlasUv;
            #endif
            #ifdef USE_NORMALMAP
              vNormalMapUv = peerAtlasUv;
            #endif`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
            varying float vPeerAlpha;`).replace(`#include <map_fragment>`,`#include <map_fragment>
            diffuseColor.a *= vPeerAlpha;`)}},On=C.enableNormalMaps?new l({map:vn,normalMap:yn,normalScale:new n(1,1),transparent:!0,alphaTest:.05,roughness:.62,metalness:.22,side:2}):new h({map:vn,transparent:!0,alphaTest:.05,side:2});Dn(On);let B=new x(bn,On,k);B.instanceMatrix.setUsage(b),B.frustumCulled=!1,B.renderOrder=7;let V=new ae;V.scale.set(0,0,0),V.updateMatrix();for(let e=0;e<k;e++)B.setMatrixAt(e,V.matrix);B.instanceMatrix.needsUpdate=!0,j.add(B),(async()=>{try{let e=await fetch(`${D}assets/art/atlases/forge_actors_atlas.json`);if(!e.ok||E)return;let t=await e.json();!E&&t?.frames&&(_n=t)}catch{}})();let kn=new p;kn.position.set(-.34,.04,.3),j.add(kn);let H={manifest:null,material:null,torsoGroup:null,backCapeGroup:null,headGroup:null,hammerArmGroup:null,weaponSocketGroup:null,weapons:{},ready:!1};(async()=>{try{let e=await fetch(`${D}assets/art/skins/skin_default/cutout_manifest.json`);if(!e.ok||E)return;let t=await e.json();if(E||!t?.regions)return;let r=t.atlas||`cutout_atlas.webp`,i=t.normalMap||`cutout_normal.webp`,a=L(`assets/art/skins/skin_default/${r}`,!0),o=C.enableNormalMaps?L(`assets/art/skins/skin_default/${i}`,!1):null,s=C.enableNormalMaps?new l({map:a,normalMap:o,normalScale:new n(.32,.32),transparent:!0,alphaTest:.05,roughness:.72,metalness:.08,emissive:new u(1580072),emissiveIntensity:.22,side:2}):new h({map:a,transparent:!0,alphaTest:.05,side:2}),c=t.width||1024,d=t.height||1024,f=t.regions,m=new p;kn.add(m);let _=(e,t)=>{let n=Be(e,c,d,A),r=new g(n,s);return r.renderOrder=10+t,r};if(f.shadow){let e=_(f.shadow,0);e.position.set(f.shadow.offsetX*A,-f.shadow.offsetY*A,-.01),m.add(e)}let v=new p;m.add(v);let y=new p;if(f.back_cape&&(y.position.set(f.back_cape.offsetX*A,-f.back_cape.offsetY*A,.008),y.add(_(f.back_cape,1)),v.add(y)),f.torso){let e=_(f.torso,2);e.position.set(f.torso.offsetX*A,-f.torso.offsetY*A,.016),v.add(e)}let b=new p;f.head&&(b.position.set(f.head.offsetX*A,-f.head.offsetY*A,.024),b.add(_(f.head,3)),v.add(b));let x=new p,S=new p;if(f.hammer_arm){x.position.set(f.hammer_arm.offsetX*A,-f.hammer_arm.offsetY*A,.032),x.add(_(f.hammer_arm,4));let e=(f.hammer_arm.weaponSocket?.offsetX??145.2)*A,t=-(f.hammer_arm.weaponSocket?.offsetY??137.4)*A;S.position.set(e,t,.008),x.add(S),[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=f[e];if(t){let n=_(t,5);n.visible=e===et.current,S.add(n),H.weapons[e]=n}}),v.add(x)}H.manifest=t,H.material=s,H.torsoGroup=v,H.backCapeGroup=y,H.headGroup=b,H.hammerArmGroup=x,H.weaponSocketGroup=S,H.ready=!0}catch{}})();let An=new Map,jn=new d(1.584,2.112);jn.translate(0,.8799999999999999,0);let Mn=L(me.skin_default.spritesheetPath,!0);Mn.repeat.set(1/6,1),An.set(`skin_default`,Mn);let Nn=new l({map:Mn,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),Pn=new g(jn,Nn);Pn.position.set(0,.04,.02),Pn.renderOrder=12,Pn.visible=!1,kn.add(Pn);let Fn=e=>{let t=An.get(e);if(t)return t;let n=me[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261105_v3`,r=n.startsWith(`/`)?n.slice(1):n,i=gt.load(`${Ee}${r}`);return i.colorSpace=oe,i.repeat.set(1/6,1),i.wrapS=_,i.wrapT=_,An.set(e,i),_t.push(i),i},U=new p;U.position.set(1.28,.92,.42),U.visible=tt.current,j.add(U);let In=new d(.46,.46),Ln=L(`assets/art/props/prop_altar_daoist_marker.webp`,!0),Rn=new h({map:Ln,color:8246268,transparent:!0,opacity:.92,blending:2,depthWrite:!1,side:2}),zn=new g(In,Rn);U.add(zn);let Bn=new r(.24,.29,32),Vn=new h({color:16498468,transparent:!0,opacity:.75,blending:2,depthWrite:!1,side:2}),Hn=new g(Bn,Vn);U.add(Hn);let Un=new p,Wn=new d(.32,.32),Gn=L(`assets/art/items/item_hammer.webp`,!0),Kn=new h({map:Gn,color:12248829,transparent:!0,opacity:.95,side:2}),qn=new g(Wn,Kn);qn.position.set(-.08,.14,.02),Un.add(qn),Un.position.set(-.14,.02,.05),U.add(Un);let W=be(C.sparkCount),Jn=new te,Yn=new S(W.positions,3),Xn=new S(W.velocities,3),Zn=new S(W.lifetimes,2),Qn=new S(W.colors,3),$n=new S(W.sizes,1);Yn.setUsage(b),Xn.setUsage(b),Zn.setUsage(b),Qn.setUsage(b),$n.setUsage(b),Jn.setAttribute(`position`,Yn),Jn.setAttribute(`aVelocity`,Xn),Jn.setAttribute(`aLifetime`,Zn),Jn.setAttribute(`aColor`,Qn),Jn.setAttribute(`aSize`,$n);let er={uTime:{value:0},uGravity:{value:le},uPixelRatio:{value:Math.min(C.maxDpr,window.devicePixelRatio||1)}},tr=new a({uniforms:er,vertexShader:Ie,fragmentShader:Le,transparent:!0,depthWrite:!1,blending:2}),nr=new s(Jn,tr);nr.frustumCulled=!1,nr.renderOrder=16,j.add(nr);let rr=new ne(.06,.14,1,10,1,!0),ir=new ne(.24,.42,1,8,6,!0),ar=new v(0,1,0),or=[];for(let e=0;e<ke;e++){let e=new p;e.visible=!1;let t=new h({color:15138559,transparent:!0,opacity:.95,blending:2,depthWrite:!1,side:2}),n=new h({color:61695,transparent:!0,opacity:.28,blending:2,depthWrite:!1,side:2}),r=new g(rr,t),i=new g(ir,n);e.add(r,i),e.renderOrder=15,j.add(e),or.push({group:e,coreMat:t,outerMat:n,active:!1,ageSec:0,durationSec:Ae})}let sr=0,cr=(e,t,n,r=1)=>{let i=or[sr];sr=(sr+1)%ke;let a=new v().subVectors(t,e),o=Math.max(.5,a.length()),s=new v().addVectors(e,t).multiplyScalar(.5);i.group.position.copy(s),i.group.quaternion.setFromUnitVectors(ar,a.normalize()),i.group.scale.set(r,o,r),i.coreMat.color.set(`#FFFFFF`),i.outerMat.color.set(n),i.active=!0,i.ageSec=0,i.durationSec=Ae,i.group.visible=!0},lr=new Image,ur=!1;lr.onload=()=>{ur=!0},lr.src=`${D}assets/art/ui/badge_hoang_kim.webp`;let dr=new Image,fr=!1;dr.onload=()=>{fr=!0},dr.src=`${D}assets/art/ui/badge_bao_kich.webp`;let G=[],pr=[],mr=[],hr=1,gr=new v,_r=(e,t)=>(gr.copy(e).project(I),gr.z>1?!1:(t.x=(gr.x*.5+.5)*M,t.y=(-gr.y*.5+.5)*N,!0)),K=0,q=-1,vr=!1,J=-1,Y=0,X=0,Z=0,yr=`#00F0FF`,Q=0,br=0,xr=0,Sr=0,Cr=0,wr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,M)-.5)*2,i=((t.clientY-n.top)/Math.max(1,N)-.5)*2;br=Math.max(-1,Math.min(1,r)),xr=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,wr);let $=new v(.46,.52,.28),Tr=new v(0,7.6,-8.5),Er=new v(-.34,2.78,.3),Dr=(e,t,n,r)=>{if(W.count<=0)return;let i=xe(W,{origin:e,quality:t,currentTime:K,customCount:r});if(i.count<=0)return;let a=n??$;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%W.count*3;W.positions[t]+=a.x,W.positions[t+1]+=a.y-.37,W.positions[t+2]+=a.z}He(Yn,i.startIndex,i.count,W.count),He(Xn,i.startIndex,i.count,W.count),He(Zn,i.startIndex,i.count,W.count),He(Qn,i.startIndex,i.count,W.count),He($n,i.startIndex,i.count,W.count)},Or=e=>Ne[Me[e]||`thunder`]||Ne.thunder;pt.current=(e,t)=>{let n=Or(Xe.current);mr.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),he.playStrike()},it.current=(e=!1)=>{let t=Or(Xe.current),n=!!e;q=0,vr=n,Y=Math.max(Y,n?.38:.16),X=Math.max(X,n?.85:.25),Z=je,yr=t.glow,Q=n?1.4:.75,Dr(`SELF`,n?`PERFECT`:`GREAT`,$);let r=Tr.clone().add(new v((Math.random()-.5)*2.2,(Math.random()-.5)*.8,0));if(cr($,r,t.glow,n?1.35:.85),n){let e=Tr.clone().add(new v((Math.random()-.5)*3.4,.4,0));cr($,e,t.light,1.05)}let i={x:M*.5,y:N*.65};_r($,i),pr.push({x:i.x,y:i.y,radius:12,maxRadius:n?98:74,alpha:1,color:t.light})},at.current=(e=4,t=1.6)=>{let n=Or(Xe.current);Y=Math.max(Y,.44),X=1,Z=je,yr=`#00F0FF`,Q=1.6,Dr(`SELF`,`PERFECT`,$,Math.min(220,W.count));let r=Math.min(5,Math.max(1,e));for(let e=0;e<r;e++){let r=$.clone().add(new v((Math.random()-.5)*1.4,0,(Math.random()-.5)*.5)),i=Tr.clone().add(new v((Math.random()-.5)*5,(Math.random()-.5)*1.5,0));cr(r,i,e%2==0?`#00F0FF`:n.glow,Math.min(1.6,t*.75))}},ot.current=()=>{let e=!1;hn.forEach((t,n)=>{if(!t.isReal)return;e=!0,z[n]=0;let r=Or(t.stance),i=new v(t.x,t.y+.35,t.z);Dr(`PEER`,`GREAT`,i,24),cr(i,Tr.clone().add(new v(t.x*.45,0,0)),r.glow,.7)}),e&&(Y=Math.max(Y,.22),Q=Math.max(Q,.85))},ct.current=e=>{gn.clear();for(let t of e){let e=(Math.floor(t.slotIndex)%k+k)%k;gn.set(e,t)}hn.forEach((e,t)=>{let n=gn.get(t);n?(e.isReal=!0,e.name=`★ ${n.name}`,e.stance=n.stance):(e.isReal=!1,e.name=``)})},st.current=e=>{let t=(Math.floor(e.slotIndex)%k+k)%k;z[t]=0;let n=hn[t],r=Or(e.stance),i=new v(n.x+n.facing*.22,n.y+.35,n.z);Dr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,i,20),cr(i,Tr.clone().add(new v(n.x*.4,0,0)),r.glow,.65)},lt.current=(e,t,n,r,i,a)=>{let o={x:M*.5,y:N*.65};_r($,o);let s=t===`GLANCING`,c=s?`#F87171`:r?`#FFD700`:`#F8FAFC`,l=s?`#EF4444`:r?`#F59E0B`:`rgba(255, 255, 255, 0.4)`,u=r?1.3:s?.92:1.05,d;r?d=`⚡ BẠO KÍCH x${n}`:s&&(d=`DỘI BÚA`);let f=Math.random()>.5?1:-1;G.push({id:hr++,kind:`damage`,valueText:`-${e}`,badgeText:d,isGolden:i,isCrit:r,x:o.x+f*(28+Math.random()*38),y:o.y-24-Math.random()*14,vx:f*(58+Math.random()*68),vy:-125-Math.random()*35,color:c,glowColor:l,ageSec:0,durationSec:1.15,scale:u})},ut.current=(e,t,n,r,i)=>{G.push({id:hr++,kind:`skill`,valueText:e,badgeText:t,x:M*.5,y:Math.max(80,N*.28),vx:0,vy:-18,color:n,glowColor:r,ageSec:0,durationSec:1.8,scale:i?1.15:1})},dt.current=e=>{J=0,Z=Math.max(Z,je*.75),yr=`#38BDF8`,Dr(`PEER`,`GREAT`,$,22);let t={x:M*.55,y:N*.65};_r($,t),pr.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#38BDF8`}),e>0&&G.length<22&&G.push({id:hr++,kind:`damage`,valueText:`-${Math.round(e)}`,badgeText:`🤖 KHÔI LỖI`,isGolden:!1,isCrit:!1,x:t.x+(Math.random()-.5)*18,y:t.y-18,vx:25+Math.random()*25,vy:-85-Math.random()*20,color:`#38BDF8`,glowColor:`#0284C7`,ageSec:0,durationSec:.85,scale:.78})},ft.current=()=>{q=-1,vr=!1,J=-1,Y=0,X=0,Z=0,Q=0,G.length=0,pr.length=0,mr.length=0,R.resetSkyDome();for(let e of or)e.active=!1,e.group.visible=!1;for(let e=0;e<W.count;e++)W.lifetimes[e*2]=-100;Zn.needsUpdate=!0};let kr=performance.now(),Ar=P.current,jr=new u,Mr=new u,Nr=new u,Pr={x:0,y:0},Fr=new v,Ir=e=>{if(E||ue)return;P.current!==Ar&&(Ar=P.current,mt());let t=Math.min(.05,Math.max(.001,(e-kr)/1e3));if(kr=e,Ze.current===`paused`){Ce=requestAnimationFrame(Ir);return}let n=t;K+=n;let r=we[P.current],i=Xe.current,a=pe[i]||pe.Q,o=De(),s=Math.max(1,Ye.current),c=Math.max(0,Math.min(1,1-Je.current/s));Mr.set(o.fogHex),Ue.color.lerp(Mr,.08),vt.uTime.value=K,vt.uPrimaryColor.value.lerp(Nr.set(o.skyPrimaryHex),.08),vt.uSecondaryColor.value.lerp(Nr.set(o.skySecondaryHex),.08),vt.uCrackColor.value.lerp(Nr.set(o.crackHex),.08),vt.uCrackProgress.value=c,vt.uFlash.value=Q,c<.95&&R.isShattered()&&R.resetSkyDome(),R.update(K,n,c),Sr+=(br-Sr)*.06,Cr+=(xr-Cr)*.06,Y=Math.max(0,Y-n*1.9),X=Math.max(0,X-n*3.8),Q=Math.max(0,Q-n*4.5);let u=Y>.002?(Math.random()-.5)*Y:0,d=Y>.002?(Math.random()-.5)*Y:0;I.position.set(qe.x+Sr*.45+u,qe.y-Cr*.22+d,qe.z-X*.55),I.lookAt(F.x+Sr*.14,F.y-Cr*.08,F.z);let f=36-X*2.4;if(Math.abs(I.fov-f)>.05&&(I.fov=f,I.updateProjectionMatrix()),Lt.position.x=Math.sin(K*.08)*1.4,wt.opacity=.56+Math.sin(K*.6)*.08+Q*.16,Ot.opacity=c>=.72?.45:.92,jr.set(o.directionalHex).lerp(Nr.set(a.rimHex),.35),zt.color.lerp(jr,.1),zt.intensity=1.45+Q*.85,Vt.intensity=3.2+Math.sin(K*9.3)*.45+Math.sin(K*21.7)*.25,Z>0){Z=Math.max(0,Z-n);let e=Z/je;Ht.color.set(yr),Ht.intensity=.45+(vr?15:9.5)*e}else Ht.color.lerp(Nr.set(a.rimHex),.15),Ht.intensity=.45+Math.sin(K*3.5)*.12;let p=i===`W`?dn.fire:i===`E`?dn.mountain:dn.lightning;pn.map!==p&&(pn.map=p,pn.needsUpdate=!0),rn.color.set(a.rimHex),rn.opacity=.28+Math.sin(K*3.2)*.1+Q*.35,q>=0&&(q+=n,q>.42&&(q=-1));let m=$e.current||`skin_default`,h=m===`skin_default`&&H.ready;if(H.torsoGroup&&(H.torsoGroup.parent.visible=h),Pn.visible=!h,h&&H.manifest){let e=_e({timeSec:K,strikeTimerSec:q,strikeDurationSec:de,isCrit:vr,stance:i}),t=H.manifest.regions;H.torsoGroup&&(H.torsoGroup.position.y=-e.torsoOffsetY*A,H.torsoGroup.scale.set(e.scaleX,e.scaleY,1)),H.backCapeGroup&&t.back_cape&&(H.backCapeGroup.rotation.z=-e.capeAngleRad),H.headGroup&&t.head&&(H.headGroup.position.y=-(t.head.offsetY+(e.headOffsetY-e.torsoOffsetY))*A,H.headGroup.rotation.z=-e.headAngleRad),H.hammerArmGroup&&(H.hammerArmGroup.rotation.z=-e.armAngleRad),H.weaponSocketGroup&&(H.weaponSocketGroup.rotation.z=-e.weaponAngleRad);let n=et.current;[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=H.weapons[e];t&&(t.visible=e===n)}),H.material instanceof l&&(r.enableRimGlow&&(e.phase===`IMPACT`||e.isHitstop)?(H.material.emissive.set(a.rimHex),H.material.emissiveIntensity=Math.min(.65,e.rimIntensity*.28)):(H.material.emissive.setHex(1580072),H.material.emissiveIntensity=.22))}else{let e=Fn(m);Nn.map!==e&&(Nn.map=e,Nn.needsUpdate=!0);let t=0;if(q>=0){let e=Math.min(1,q/de);t=e<.18?1:e<.38?2:e<.62?3:e<.82?4:5}e.offset.set(t/6,0)}let g=tt.current;if(U.visible=g,J>=0&&(J+=n,J>.35&&(J=-1)),g){U.position.y=.92+Math.sin(K*3.8)*.06,zn.rotation.z=K*.9,Hn.rotation.z=-K*1.3;let e=J>=0?Math.min(1,J/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(K*3)*.08;Un.rotation.z=t,Rn.opacity=e>=0?1:.82}if(_n){let e=!1,t=!1;for(let r=0;r<k;r++){let i=hn[r];if(z[r]>=0&&(z[r]+=n,z[r]>.45&&(z[r]=-1)),!i.isReal){Cn[r]!==0&&(Cn[r]=0,V.position.set(0,-100,0),V.scale.set(0,0,0),V.updateMatrix(),B.setMatrixAt(r,V.matrix),e=!0,t=!0);continue}let a=0;if(z[r]>=0){let e=Math.min(1,z[r]/.45);a=Math.min(5,Math.floor(e*6))}else{let e=1.15/i.speed,t=(K+i.phase*10)%e/e;a=t<.25?0:t<.45?1:t<.62?2:t<.78?3:t<.9?4:5}let o=Se(_n,ye(a));if(o){let n=r*4;xn[n]=o.u0,xn[n+1]=o.v0,xn[n+2]=o.u1,xn[n+3]=o.v1,Sn[r]=i.facing,Cn[r]=1;let a=o.w/Math.max(1,o.h);V.position.set(i.x,i.y,i.z),V.scale.set(i.scale*a,i.scale,1),V.updateMatrix(),B.setMatrixAt(r,V.matrix),e=!0,t=!0}}e&&(B.instanceMatrix.needsUpdate=!0),t&&(wn.needsUpdate=!0,Tn.needsUpdate=!0,En.needsUpdate=!0)}er.uTime.value=K,er.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1);for(let e=0;e<ke;e++){let t=or[e];if(!t.active)continue;if(t.ageSec+=n,t.ageSec>=t.durationSec){t.active=!1,t.group.visible=!1;continue}let r=(1-t.ageSec/t.durationSec)**1.5;t.coreMat.opacity=.95*r,t.outerMat.opacity=.28*r,t.group.rotation.y+=n*14}if(w.render(j,I),T){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);if(T.save(),T.setTransform(e,0,0,e,0,0),T.clearRect(0,0,M,N),_r(Er,Pr)){let e=Qe.current.trim()||`Thợ Rèn Chính`;ze(T,Pr.x,Pr.y,`${e} · [${a.nameVn}]`,i,!0,!0)}for(let e=0;e<k;e++){let t=hn[e];t.isReal&&t.name&&(Fr.set(t.x,t.y+1.15*t.scale,t.z),_r(Fr,Pr)&&ze(T,Pr.x,Pr.y,t.name,t.stance,!1,!0))}for(let e=pr.length-1;e>=0;e--){let t=pr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?pr.splice(e,1):(T.save(),T.globalCompositeOperation=`lighter`,T.globalAlpha=Math.max(0,t.alpha),T.strokeStyle=t.color,T.lineWidth=3.2*t.alpha,T.beginPath(),T.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),T.stroke(),T.restore())}for(let e=mr.length-1;e>=0;e--){let t=mr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?mr.splice(e,1):(T.save(),T.globalCompositeOperation=`lighter`,T.globalAlpha=Math.max(0,t.alpha),T.strokeStyle=t.color,T.lineWidth=2.4,T.beginPath(),T.arc(t.x,t.y,t.radius,0,Math.PI*2),T.stroke(),T.restore())}for(let e=G.length-1;e>=0;e--){let t=G[e];if(t.ageSec+=n,t.ageSec>=t.durationSec){G.splice(e,1);continue}t.x+=t.vx*n,t.y+=t.vy*n,t.kind===`damage`&&(t.vy+=290*n);let r=t.ageSec/t.durationSec,i=r<.65?1:Math.max(0,1-(r-.65)/.35),a=t.scale;if(r<.12)a=t.scale*(.6+r/.12*.75);else if(r<.24){let e=(r-.12)/.12;a=t.scale*(1.35-e*.35)}if(T.save(),T.translate(t.x,t.y),T.scale(a,a),T.globalAlpha=Math.max(0,Math.min(1,i)),T.textAlign=`center`,T.textBaseline=`middle`,t.kind===`damage`){if(t.isGolden&&ur){let e=76*(lr.height/Math.max(1,lr.width));T.drawImage(lr,-38,-e-6,76,e)}else if(t.isCrit&&fr){let e=70*(dr.height/Math.max(1,dr.width));T.drawImage(dr,-35,-e-6,70,e)}else if(t.badgeText){T.font=`700 11px "Saira", sans-serif`;let e=T.measureText(t.badgeText).width+14;T.fillStyle=`rgba(6, 9, 18, 0.88)`,T.strokeStyle=t.color,T.lineWidth=1,T.beginPath(),T.roundRect(-e*.5,-29,e,17,8),T.fill(),T.stroke(),T.fillStyle=t.color,T.fillText(t.badgeText,0,-20)}T.font=`900 29px "Saira", sans-serif`,T.lineWidth=4.5,T.strokeStyle=`#050811`,T.strokeText(t.valueText,0,4),T.fillStyle=t.color,T.fillText(t.valueText,0,4)}else T.font=`900 20px "Playfair Display", serif`,T.lineWidth=4,T.strokeStyle=`#050811`,T.strokeText(t.valueText,0,0),T.fillStyle=t.color,T.fillText(t.valueText,0,0),t.badgeText&&(T.font=`700 12px "Saira", sans-serif`,T.lineWidth=3,T.strokeStyle=`#050811`,T.strokeText(t.badgeText,0,18),T.fillStyle=`#F8FAFC`,T.fillText(t.badgeText,0,18));T.restore()}T.restore()}Ce=requestAnimationFrame(Ir)};return Ce=requestAnimationFrame(Ir),()=>{E=!0,cancelAnimationFrame(Ce),ht.disconnect(),window.removeEventListener(`mousemove`,wr),t.removeEventListener(`webglcontextlost`,Te),lr.onload=null,dr.onload=null,R.dispose(),Ve(j),_t.forEach(e=>e.dispose()),w.dispose()}},[]),(0,O.jsxs)(`div`,{ref:We,tabIndex:0,onTouchStart:gt,onClick:_t,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),F.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${ue}`,children:[(0,O.jsx)(`canvas`,{ref:Ge,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,onTouchStart:gt,onClick:_t,className:`block w-full h-full cursor-pointer outline-none`}),(0,O.jsx)(`canvas`,{ref:Ke,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{Ue as CelestialForgeStage25D};