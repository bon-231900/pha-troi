import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{G as t}from"./vendor-icons-DKPwhs5A.js";import{A as n,C as r,D as i,E as a,O as o,S as s,T as c,_ as l,a as u,b as d,c as f,d as p,f as m,g as h,h as g,i as _,j as v,k as ee,l as y,m as te,n as b,o as x,p as ne,r as re,s as ie,t as ae,u as oe,v as se,w as ce,x as le,y as ue}from"./vendor-three-Cu0yp_nA.js";import{B as S,D as de,T as C,U as w,h as fe,o as pe,p as me,s as he,w as ge}from"./rules-BOoyj35D.js";import{a as _e,f as ve,g as ye,i as be,m as xe,n as Se,o as Ce,p as we,r as Te,t as Ee}from"./index-CfqpEmqA.js";import{t as De}from"./vendor-react-DQXkD9vi.js";var T=e(t(),1),Oe=`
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
`,ke=`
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
`;function Ae(){let e=new p,t=new i(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new a({uniforms:n,vertexShader:Oe,fragmentShader:ke,side:2,transparent:!0,depthWrite:!1,fog:!1}),o=new g(t,r);o.position.set(0,.2,.5),o.rotation.x=-1.42,o.renderOrder=0,e.add(o);let s=new x(.42,.14,3);s.rotateX(Math.PI/2);let c=new l({color:1976635,metalness:.88,roughness:.25,emissive:new u(16749824),emissiveIntensity:2.2,side:2,fog:!1}),d=new te(s,c,C);d.instanceMatrix.setUsage(y),d.visible=!1,d.frustumCulled=!1,d.renderOrder=4,e.add(d);let f=new u;for(let e=0;e<C;e++){let t=e%5;t===0?f.setHex(16765503):t===1?f.setHex(16733440):t===2?f.setHex(61695):f.setHex(3359061),d.setColorAt(e,f)}d.instanceColor&&(d.instanceColor.needsUpdate=!0);let m=S(C,9.2),h=!1,_=0,v=new se,ee=e=>{for(let t=0;t<C;t++){let n=w(m,t,e,ge);v.position.set(n.x,n.y,n.z),v.rotation.set(n.rx,n.ry,n.rz),v.scale.setScalar(n.scale),v.updateMatrix(),d.setMatrixAt(t,v.matrix)}d.instanceMatrix.needsUpdate=!0},b=()=>{m=S(C,9.2),h=!0,_=0,o.visible=!1,d.visible=!0,ee(0)};return{group:e,domeMesh:o,shatterInstancedMesh:d,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!h&&b(),h&&(_+=t,ee(_),_>=2.4&&(d.visible=!1))},triggerSkyShatter:b,resetSkyDome:()=>{h=!1,_=0,o.visible=!0,d.visible=!1,n.uCrackProgress.value=0},isShattered:()=>h,getFragmentCount:()=>C,dispose:()=>{t.dispose(),r.dispose(),s.dispose(),c.dispose(),d.dispose()}}}var E=De(),D=24,je=8,Me=.35,Ne=.15,O=.003,Pe={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Fe={thunder:{glow:`#00F0FF`,light:`#38BDF8`,spark:`#E0F2FE`},fire:{glow:`#FF5500`,light:`#FB923C`,spark:`#FED7AA`},gravity:{glow:`#A855F7`,light:`#C084FC`,spark:`#F3E8FF`},mystic:{glow:`#10B981`,light:`#34D399`,spark:`#D1FAE5`}},k={hero:{gold:`#d6bc8c`,rim:`#ac8d59`,glow:`#18140f`,gem:`#e6c388`,text:`#fff4df`,bg1:`rgba(12, 18, 36, 0.96)`,bg2:`rgba(4, 7, 16, 0.98)`},thunder:{gold:`#7DD3FC`,rim:`#00F0FF`,glow:`#00F0FF`,gem:`#38BDF8`,text:`#E0F2FE`,bg1:`rgba(8, 18, 36, 0.95)`,bg2:`rgba(3, 8, 20, 0.98)`},fire:{gold:`#FDE68A`,rim:`#FF7700`,glow:`#FF5500`,gem:`#FB923C`,text:`#FED7AA`,bg1:`rgba(28, 12, 8, 0.95)`,bg2:`rgba(12, 4, 3, 0.98)`},mystic:{gold:`#A7F3D0`,rim:`#10B981`,glow:`#10B981`,gem:`#34D399`,text:`#D1FAE5`,bg1:`rgba(6, 26, 18, 0.95)`,bg2:`rgba(2, 12, 8, 0.98)`},gravity:{gold:`#E9D5FF`,rim:`#A855F7`,glow:`#C084FC`,gem:`#C084FC`,text:`#F3E8FF`,bg1:`rgba(20, 10, 32, 0.95)`,bg2:`rgba(8, 4, 16, 0.98)`}},Ie=`
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Le=`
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
`,Re=`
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
`,ze=`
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
`;function Be(){let e=[],t=[-1.22,-.96,-.7,-.44,.44,.7,.96,1.22];for(let n=0;n<8;n++){let r=t[n],i=Math.sin(r)*4.6,a=-1.6-Math.cos(r)*2.4;e.push({id:n,x:i,y:.08,z:a,scale:.95,facing:i<0?1:-1,speed:.95+n%4*.08,phase:n*.17%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][n%4]})}let n=[-1.42,-1.24,-1.06,-.88,-.68,-.48,.48,.68,.88,1.06,1.24,1.42];for(let t=0;t<12;t++){let r=n[t],i=Math.sin(r)*6.6,a=-4.2-Math.cos(r)*3.2;e.push({id:8+t,x:i,y:.75+t%2*.25,z:a,scale:.82,facing:i<0?1:-1,speed:.92+t%5*.07,phase:t*.23%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}let r=[-1.3,-.95,.95,1.3];for(let t=0;t<4;t++){let n=r[t],i=Math.sin(n)*7.4,a=-6.6-Math.cos(n)*2.6;e.push({id:20+t,x:i,y:1.95+(t===1||t===2?.2:0),z:a,scale:.72,facing:i<0?1:-1,speed:1+t%3*.06,phase:t*.31%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}return e}function Ve(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=Pe[i]||`thunder`,c=a?k.hero:k[s]||k.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(148, 163, 184, 0.4)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(148, 163, 184, 0.75)`,e.fillText(r,0,1),e.restore(),e.restore()}function He(e,t,n,r){let i=e.scale??1,a=e.w*i*r,o=e.h*i*r,s=new d(a,o);s.translate((.5-e.pivotX)*a,(e.pivotY-.5)*o,0);let c=e.x/t,l=(e.x+e.w)/t,u=1-e.y/n,f=1-(e.y+e.h)/n,p=s.attributes.uv;for(let e=0;e<p.count;e++){let t=p.getX(e),n=p.getY(e);p.setXY(e,c+t*(l-c),f+n*(u-f))}return p.needsUpdate=!0,s}function Ue(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{let r=e;r.geometry&&t.add(r.geometry);let i=r.material;Array.isArray(i)?i.forEach(e=>n.add(e)):i&&n.add(i)}),n.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&r.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof o&&r.add(e.value)}),e.dispose()}),r.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function We(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var Ge=(0,T.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:o,gameState:x,playerName:S=``,onHeroStrikeAction:C,onPeerAutonomousDamage:w,className:ge=``,equippedSkinId:De=`skin_default`,weaponTier:Oe=`weapon_tier_1`,autoForgeGolemActive:ke=!1,qualityTier:k,vaultId:Ge,onWebGLUnavailable:A},j){let Ke=(0,T.useRef)(null),qe=(0,T.useRef)(null),Je=(0,T.useRef)(null),Ye=(0,T.useMemo)(()=>k??Te(),[k]),Xe=(0,T.useRef)(e),Ze=(0,T.useRef)(t),Qe=(0,T.useRef)(o),$e=(0,T.useRef)(x),et=(0,T.useRef)(S),tt=(0,T.useRef)(De),nt=(0,T.useRef)(Oe),rt=(0,T.useRef)(ke),it=(0,T.useRef)(Ge),M=(0,T.useRef)(Ye),N=(0,T.useRef)(C),P=(0,T.useRef)(w),at=(0,T.useRef)(A);Xe.current=e,Ze.current=t,Qe.current=o,$e.current=x,et.current=S,tt.current=De,nt.current=Oe,rt.current=ke,it.current=Ge,M.current=Ye,N.current=C,P.current=w,at.current=A;let ot=(0,T.useRef)(null),st=(0,T.useRef)(null),ct=(0,T.useRef)(null),lt=(0,T.useRef)(null),ut=(0,T.useRef)(null),dt=(0,T.useRef)(null),ft=(0,T.useRef)(null),pt=(0,T.useRef)(null),mt=(0,T.useRef)(null),ht=(0,T.useRef)(null),gt=(0,T.useRef)(0);(0,T.useImperativeHandle)(j,()=>({triggerHeroStrike:(e=!1)=>{ot.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{st.current?.(e,t)},triggerPeerWave:()=>{ct.current?.()},triggerRemotePeerStrike:e=>{lt.current?.(e)},updateRemotePeers:e=>{ut.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{dt.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{ft.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{pt.current?.(e)},reset:()=>{mt.current?.()}}),[]);let _t=(0,T.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&Ke.current){let n=Ke.current.getBoundingClientRect();ht.current?.(e-n.left,t-n.top)}($e.current===`playing`||$e.current===`title`)&&N.current?.(!1)},[]),vt=(0,T.useCallback)(e=>{gt.current=performance.now();let t=e.touches[0]||e.changedTouches[0];_t(t?.clientX,t?.clientY)},[_t]),yt=(0,T.useCallback)(e=>{performance.now()-gt.current<450||_t(e.clientX,e.clientY)},[_t]);return(0,T.useEffect)(()=>{let e=Ke.current,t=qe.current,o=Je.current;if(!e||!t||!o)return;if(!_e()){at.current?.();return}let x=Ee[M.current],S;try{S=new ae({canvas:t,antialias:M.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{at.current?.();return}let C=o.getContext(`2d`),w=!1,ge=!1,Te=0,De=e=>{e.preventDefault(),ge=!0,at.current?.()};t.addEventListener(`webglcontextlost`,De),S.outputColorSpace=ce,S.toneMapping=4,S.toneMappingExposure=1.16;let T=`./`.endsWith(`/`)?`./`:`.//`,Oe=`./`.endsWith(`/`)?`./`:`.//`,ke=()=>{let e=it.current??pe.find(e=>e.maxHp===Ze.current)?.id??1;return be(e)},E=ke(),k=new c,Ge=new oe(E.fogHex,.017);k.fog=Ge;let A=Math.max(320,e.clientWidth||window.innerWidth),j=Math.max(320,e.clientHeight||window.innerHeight),Ye=new v(0,1.35,11.2),N=new v(0,2.35,-2),P=new ue(36,A/j,.1,200);P.position.copy(Ye),P.lookAt(N);let gt=()=>{if(!e||ge)return;A=Math.max(320,e.clientWidth||window.innerWidth),j=Math.max(320,e.clientHeight||window.innerHeight);let t=Ee[M.current].maxDpr,n=Math.min(t,window.devicePixelRatio||1);S.setPixelRatio(n),S.setSize(A,j,!1),P.aspect=A/j,P.updateProjectionMatrix(),(o.width!==Math.floor(A*n)||o.height!==Math.floor(j*n))&&(o.width=Math.floor(A*n),o.height=Math.floor(j*n))};gt();let _t=new ResizeObserver(gt);_t.observe(e);let vt=new ee,yt=[],F=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=vt.load(`${T}${r}`,e=>{w||n?.(e)});return i.colorSpace=t?ce:``,i.anisotropy=M.current===`high`?4:1,yt.push(i),i},I={uTime:{value:0},uPrimaryColor:{value:new u(E.skyPrimaryHex)},uSecondaryColor:{value:new u(E.skySecondaryHex)},uCrackColor:{value:new u(E.crackHex)},uCrackProgress:{value:0},uFlash:{value:0}},bt=new i(58,48,32),xt=new a({uniforms:I,vertexShader:Ie,fragmentShader:Le,side:1,depthWrite:!1,fog:!1}),St=new g(bt,xt);St.renderOrder=-4,k.add(St);let L=Ae();L.group.position.set(0,1.2,-9.5),L.group.scale.setScalar(1.55),L.domeMesh.renderOrder=3,k.add(L.group);let Ct=new d(42,18),wt=F(`assets/art/sky_aurora_nebula.webp`,!0),Tt=new h({map:wt,transparent:!0,opacity:.62,blending:2,depthWrite:!1,fog:!1}),Et=new g(Ct,Tt);Et.position.set(0,7.6,-29),Et.renderOrder=-3,k.add(Et);let Dt=[`pristine`,`incipient`,`spreading`,`severe`,`cataclysm`,`shattered`],Ot=new h({transparent:!0,opacity:.4,depthWrite:!1,fog:!1,blending:2}),kt=new g(new d(26,234/16),Ot);kt.position.set(0,5.2,-25),kt.renderOrder=-2,kt.visible=!1,k.add(kt);let At=-1,jt=[.15,.35,.55,.75,.95];function Mt(e){let t=0;for(;t<jt.length&&e>=jt[t];)t++;if(t===At)return;At=t;let n=`sky_state_`+(t+1)+`_`+Dt[t]+`.webp`;vt.load(T+`assets/art/sky_states/`+n,e=>{w||At!==t?e.dispose():(e.colorSpace=ce,e.repeat.set(2/3,2/3),e.offset.set(1/6,1/6),Ot.map?.dispose(),Ot.map=e,Ot.opacity=t===0?.26:.72,Ot.needsUpdate=!0,kt.visible=!0)})}let Nt=new d(66.4/9,4.15),Pt=F(`assets/art/sky_celestial_moon.webp`,!0),Ft=new h({map:Pt,transparent:!0,opacity:.92,blending:2,depthWrite:!1,fog:!1}),It=new g(Nt,Ft);It.position.set(8.5,7.6,-27),It.renderOrder=-2,k.add(It);let Lt=new d(15.5,139.5/16),Rt=F(`assets/art/bg_floating_temple.webp`,!0),zt=new h({map:Rt,transparent:!0,opacity:.65,depthWrite:!1}),Bt=new g(Lt,zt);Bt.position.set(-7.2,5.2,-23),Bt.renderOrder=-1,k.add(Bt);let Vt=new d(40,14),Ht=F(`assets/art/sky_drifting_clouds.webp`,!0),Ut=new h({map:Ht,transparent:!0,opacity:.24,blending:2,depthWrite:!1}),Wt=new g(Vt,Ut);Wt.position.set(0,3.6,-15),Wt.renderOrder=0,k.add(Wt);let Gt=new m(14412542,1976635,1.65);k.add(Gt);let Kt=new f(E.directionalHex,1.35);Kt.position.set(1.5,9.5,4.5),k.add(Kt);let qt=new f(16774368,1.45);qt.position.set(.35,2.2,6.5),k.add(qt);let Jt=new le(16742195,3.2,14,1.4);Jt.position.set(-2.05,1.15,.95),k.add(Jt);let Yt=new le(61695,.75,12,1.3);Yt.position.set(.46,1.1,1.2),k.add(Yt);let Xt=new d(36,18),Zt=F(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&$t.scale.set(1,36*(t.height/t.width)/18,1)}),Qt=new h({map:Zt,transparent:!0,alphaTest:.05,depthWrite:!1}),$t=new g(Xt,Qt);$t.position.set(0,2.25,-18),$t.renderOrder=1,k.add($t);let en=new d(22,12.28),tn=F(`assets/art/grand_amphitheater_terraces.webp`,!0),nn=new h({map:tn,transparent:!0,alphaTest:.05}),rn=new g(en,nn);rn.position.set(0,1.15,-8),rn.renderOrder=2,k.add(rn);let an=new p;an.position.set(0,0,0),k.add(an);let on=new d(4.8,2.4),sn=F(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&ln.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),cn=new h({map:sn,transparent:!0,alphaTest:.05}),ln=new g(on,cn);ln.position.set(0,-.58,-.06),ln.rotation.x=-.14,ln.renderOrder=3,an.add(ln);let un=new r(.45,.92,48),dn=new h({color:61695,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),fn=new g(un,dn);fn.position.set(.08,.02,.25),fn.rotation.x=-Math.PI*.44,fn.renderOrder=4,an.add(fn);let pn=new d(1.15,1.35),mn=F(`assets/art/celestial_furnace.webp`,!0,e=>{let t=e.image;if(t&&t.width>0&&t.height>0){let e=1.15*(t.height/t.width)/1.35;for(let t of[gn,_n])t.scale.set(1,e,1),t.position.y=-.28+1.35*e/2}}),hn=new h({map:mn,transparent:!0,alphaTest:.05}),gn=new g(pn,hn);gn.position.set(-2.05,.48,.12),gn.renderOrder=5,k.add(gn);let _n=new g(pn,hn);_n.position.set(2.05,.48,.12),_n.renderOrder=5,k.add(_n);let vn={lightning:F(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:F(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:F(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},yn=new d(1.18,1.18),bn=new l({map:vn.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),xn=new g(yn,bn);xn.position.set(.46,.48,.26),xn.renderOrder=8,k.add(xn);let Sn=Be(),R=new Float32Array(D).fill(-1),Cn=new Map,wn=null,Tn=F(`assets/art/atlases/forge_actors_atlas.webp`,!0),En=x.enableNormalMaps?F(`assets/art/atlases/forge_actors_atlas_n.webp`,!1):null,Dn=new d(1.15,.96);Dn.translate(0,.46,0);let On=new Float32Array(96),kn=new Float32Array(D).fill(1),An=new Float32Array(D).fill(0),jn=new ne(On,4);jn.setUsage(y);let Mn=new ne(kn,1);Mn.setUsage(y);let Nn=new ne(An,1);Nn.setUsage(y),Dn.setAttribute(`aUvRect`,jn),Dn.setAttribute(`aFacing`,Mn),Dn.setAttribute(`aAlpha`,Nn);let Pn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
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
            diffuseColor.a *= vPeerAlpha;`)}},Fn=x.enableNormalMaps?new l({map:Tn,normalMap:En,normalScale:new n(1,1),transparent:!0,alphaTest:.05,roughness:.62,metalness:.22,side:2}):new h({map:Tn,transparent:!0,alphaTest:.05,side:2});Pn(Fn);let z=new te(Dn,Fn,D);z.instanceMatrix.setUsage(y),z.frustumCulled=!1,z.renderOrder=7;let B=new se;B.scale.set(0,0,0),B.updateMatrix();for(let e=0;e<D;e++)z.setMatrixAt(e,B.matrix);z.instanceMatrix.needsUpdate=!0,k.add(z),(async()=>{try{let e=await fetch(`${T}assets/art/atlases/forge_actors_atlas.json`);if(!e.ok||w)return;let t=await e.json();!w&&t?.frames&&(wn=t)}catch{}})();let In=new p;In.position.set(-.34,.04,.3),k.add(In);let V={manifest:null,material:null,torsoGroup:null,backCapeGroup:null,headGroup:null,hammerArmGroup:null,weaponSocketGroup:null,weapons:{},ready:!1};(async()=>{try{let e=await fetch(`${T}assets/art/skins/skin_default/cutout_manifest.json`);if(!e.ok||w)return;let t=await e.json();if(w||!t?.regions)return;let r=t.atlas||`cutout_atlas.webp`,i=t.normalMap||`cutout_normal.webp`,a=F(`assets/art/skins/skin_default/${r}`,!0),o=x.enableNormalMaps?F(`assets/art/skins/skin_default/${i}`,!1):null,s=x.enableNormalMaps?new l({map:a,normalMap:o,normalScale:new n(.32,.32),transparent:!0,alphaTest:.05,roughness:.72,metalness:.08,emissive:new u(1580072),emissiveIntensity:.22,side:2}):new h({map:a,transparent:!0,alphaTest:.05,side:2}),c=t.width||1024,d=t.height||1024,f=t.regions,m=new p;In.add(m);let _=(e,t)=>{let n=He(e,c,d,O),r=new g(n,s);return r.renderOrder=10+t,r};if(f.shadow){let e=_(f.shadow,0);e.position.set(f.shadow.offsetX*O,-f.shadow.offsetY*O,-.01),m.add(e)}let v=new p;m.add(v);let ee=new p;if(f.back_cape&&(ee.position.set(f.back_cape.offsetX*O,-f.back_cape.offsetY*O,.008),ee.add(_(f.back_cape,1)),v.add(ee)),f.torso){let e=_(f.torso,2);e.position.set(f.torso.offsetX*O,-f.torso.offsetY*O,.016),v.add(e)}let y=new p;f.head&&(y.position.set(f.head.offsetX*O,-f.head.offsetY*O,.024),y.add(_(f.head,3)),v.add(y));let te=new p,b=new p;if(f.hammer_arm){te.position.set(f.hammer_arm.offsetX*O,-f.hammer_arm.offsetY*O,.032),te.add(_(f.hammer_arm,4));let e=(f.hammer_arm.weaponSocket?.offsetX??145.2)*O,t=-(f.hammer_arm.weaponSocket?.offsetY??137.4)*O;b.position.set(e,t,.008),te.add(b),[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=f[e];if(t){let n=_(t,5);n.visible=e===nt.current,b.add(n),V.weapons[e]=n}}),v.add(te)}V.manifest=t,V.material=s,V.torsoGroup=v,V.backCapeGroup=ee,V.headGroup=y,V.hammerArmGroup=te,V.weaponSocketGroup=b,V.ready=!0}catch{}})();let Ln=new Map,Rn=new d(1.584,2.112);Rn.translate(0,.8799999999999999,0);let zn=F(he.skin_default.spritesheetPath,!0);zn.repeat.set(1/6,1),Ln.set(`skin_default`,zn);let Bn=new l({map:zn,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),Vn=new g(Rn,Bn);Vn.position.set(0,.04,.02),Vn.renderOrder=12,Vn.visible=!1,In.add(Vn);let Hn=e=>{let t=Ln.get(e);if(t)return t;let n=he[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261105_v3`,r=n.startsWith(`/`)?n.slice(1):n,i=vt.load(`${Oe}${r}`);return i.colorSpace=ce,i.repeat.set(1/6,1),i.wrapS=_,i.wrapT=_,Ln.set(e,i),yt.push(i),i},H=new p;H.position.set(1.28,.92,.42),H.visible=rt.current,k.add(H);let Un=new d(.46,.46),Wn=F(`assets/art/props/prop_altar_daoist_marker.webp`,!0),Gn=new h({map:Wn,color:8246268,transparent:!0,opacity:.92,blending:2,depthWrite:!1,side:2}),Kn=new g(Un,Gn);H.add(Kn);let qn=new r(.24,.29,32),Jn=new h({color:16498468,transparent:!0,opacity:.75,blending:2,depthWrite:!1,side:2}),Yn=new g(qn,Jn);H.add(Yn);let Xn=new p,Zn=new d(.32,.32),Qn=F(`assets/art/items/item_hammer.webp`,!0),$n=new h({map:Qn,blending:2,depthWrite:!1,color:12248829,transparent:!0,opacity:.95,side:2}),er=new g(Zn,$n);er.position.set(-.08,.14,.02),Xn.add(er),Xn.position.set(-.14,.02,.05),H.add(Xn);let U=Se(x.sparkCount),tr=new re,nr=new b(U.positions,3),rr=new b(U.velocities,3),ir=new b(U.lifetimes,2),ar=new b(U.colors,3),or=new b(U.sizes,1);nr.setUsage(y),rr.setUsage(y),ir.setUsage(y),ar.setUsage(y),or.setUsage(y),tr.setAttribute(`position`,nr),tr.setAttribute(`aVelocity`,rr),tr.setAttribute(`aLifetime`,ir),tr.setAttribute(`aColor`,ar),tr.setAttribute(`aSize`,or);let sr={uTime:{value:0},uGravity:{value:de},uPixelRatio:{value:Math.min(x.maxDpr,window.devicePixelRatio||1)}},cr=new a({uniforms:sr,vertexShader:Re,fragmentShader:ze,transparent:!0,depthWrite:!1,blending:2}),lr=new s(tr,cr);lr.frustumCulled=!1,lr.renderOrder=16,k.add(lr);let ur=new ie(.06,.14,1,10,1,!0),dr=new ie(.24,.42,1,8,6,!0),fr=new v(0,1,0),pr=[];for(let e=0;e<je;e++){let e=new p;e.visible=!1;let t=new h({color:15138559,transparent:!0,opacity:.95,blending:2,depthWrite:!1,side:2}),n=new h({color:61695,transparent:!0,opacity:.28,blending:2,depthWrite:!1,side:2}),r=new g(ur,t),i=new g(dr,n);e.add(r,i),e.renderOrder=15,k.add(e),pr.push({group:e,coreMat:t,outerMat:n,active:!1,ageSec:0,durationSec:Me})}let mr=0,hr=(e,t,n,r=1)=>{let i=pr[mr];mr=(mr+1)%je;let a=new v().subVectors(t,e),o=Math.max(.5,a.length()),s=new v().addVectors(e,t).multiplyScalar(.5);i.group.position.copy(s),i.group.quaternion.setFromUnitVectors(fr,a.normalize()),i.group.scale.set(r,o,r),i.coreMat.color.set(`#FFFFFF`),i.outerMat.color.set(n),i.active=!0,i.ageSec=0,i.durationSec=Me,i.group.visible=!0},gr=new Image,_r=!1;gr.onload=()=>{_r=!0},gr.src=`${T}assets/art/ui/badge_hoang_kim.webp`;let vr=new Image,yr=!1;vr.onload=()=>{yr=!0},vr.src=`${T}assets/art/ui/badge_bao_kich.webp`;let W=[],br=[],xr=[],Sr=1,Cr=new v,wr=(e,t)=>(Cr.copy(e).project(P),Cr.z>1?!1:(t.x=(Cr.x*.5+.5)*A,t.y=(-Cr.y*.5+.5)*j,!0)),G=0,K=-1,Tr=!1,q=-1,J=0,Y=0,X=0,Er=`#00F0FF`,Z=0,Dr=0,Or=0,kr=0,Ar=0,jr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,A)-.5)*2,i=((t.clientY-n.top)/Math.max(1,j)-.5)*2;Dr=Math.max(-1,Math.min(1,r)),Or=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,jr);let Q=new v(.46,.52,.28),Mr=new v(0,7.6,-8.5),Nr=new v(-.34,2.78,.3),Pr=(e,t,n,r)=>{if(U.count<=0)return;let i=Ce(U,{origin:e,quality:t,currentTime:G,customCount:r});if(i.count<=0)return;let a=n??Q;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%U.count*3;U.positions[t]+=a.x,U.positions[t+1]+=a.y-.37,U.positions[t+2]+=a.z}We(nr,i.startIndex,i.count,U.count),We(rr,i.startIndex,i.count,U.count),We(ir,i.startIndex,i.count,U.count),We(ar,i.startIndex,i.count,U.count),We(or,i.startIndex,i.count,U.count)},Fr=e=>Fe[Pe[e]||`thunder`]||Fe.thunder;ht.current=(e,t)=>{let n=Fr(Qe.current);xr.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),ye.playStrike()},ot.current=(e=!1)=>{let t=Fr(Qe.current),n=!!e;K=0,Tr=n,J=Math.max(J,n?.38:.16),Y=Math.max(Y,n?.85:.25),X=Ne,Er=t.glow,Z=n?1.4:.75,Pr(`SELF`,n?`PERFECT`:`GREAT`,Q);let r=Mr.clone().add(new v((Math.random()-.5)*2.2,(Math.random()-.5)*.8,0));if(hr(Q,r,t.glow,n?1.35:.85),n){let e=Mr.clone().add(new v((Math.random()-.5)*3.4,.4,0));hr(Q,e,t.light,1.05)}let i={x:A*.5,y:j*.65};wr(Q,i),br.push({x:i.x,y:i.y,radius:12,maxRadius:n?98:74,alpha:1,color:t.light})},st.current=(e=4,t=1.6)=>{let n=Fr(Qe.current);J=Math.max(J,.44),Y=1,X=Ne,Er=`#00F0FF`,Z=1.6,Pr(`SELF`,`PERFECT`,Q,Math.min(220,U.count));let r=Math.min(5,Math.max(1,e));for(let e=0;e<r;e++){let r=Q.clone().add(new v((Math.random()-.5)*1.4,0,(Math.random()-.5)*.5)),i=Mr.clone().add(new v((Math.random()-.5)*5,(Math.random()-.5)*1.5,0));hr(r,i,e%2==0?`#00F0FF`:n.glow,Math.min(1.6,t*.75))}},ct.current=()=>{let e=!1;Sn.forEach((t,n)=>{if(!t.isReal)return;e=!0,R[n]=0;let r=Fr(t.stance),i=new v(t.x,t.y+.35,t.z);Pr(`PEER`,`GREAT`,i,24),hr(i,Mr.clone().add(new v(t.x*.45,0,0)),r.glow,.7)}),e&&(J=Math.max(J,.22),Z=Math.max(Z,.85))},ut.current=e=>{Cn.clear();for(let t of e){let e=(Math.floor(t.slotIndex)%D+D)%D;Cn.set(e,t)}Sn.forEach((e,t)=>{let n=Cn.get(t);n?(e.isReal=!0,e.name=`★ ${n.name}`,e.stance=n.stance):(e.isReal=!1,e.name=``)})},lt.current=e=>{let t=(Math.floor(e.slotIndex)%D+D)%D;R[t]=0;let n=Sn[t],r=Fr(e.stance),i=new v(n.x+n.facing*.22,n.y+.35,n.z);Pr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,i,20),hr(i,Mr.clone().add(new v(n.x*.4,0,0)),r.glow,.65)},dt.current=(e,t,n,r,i,a)=>{let o={x:A*.5,y:j*.65};wr(Q,o);let s=t===`GLANCING`,c=s?`#F87171`:r?`#FFD700`:`#F8FAFC`,l=s?`#EF4444`:r?`#F59E0B`:`rgba(255, 255, 255, 0.4)`,u=r?1.3:s?.92:1.05,d;r?d=`BẠO KÍCH x${n}`:s&&(d=`DỘI BÚA`);let f=Math.random()>.5?1:-1;W.push({id:Sr++,kind:`damage`,valueText:`-${e}`,badgeText:d,isGolden:i,isCrit:r,x:o.x+f*(28+Math.random()*38),y:o.y-24-Math.random()*14,vx:f*(58+Math.random()*68),vy:-125-Math.random()*35,color:c,glowColor:l,ageSec:0,durationSec:1.15,scale:u})},ft.current=(e,t,n,r,i)=>{W.push({id:Sr++,kind:`skill`,valueText:e,badgeText:t,x:A*.5,y:Math.max(80,j*.28),vx:0,vy:-18,color:n,glowColor:r,ageSec:0,durationSec:1.8,scale:i?1.15:1})},pt.current=e=>{q=0,X=Math.max(X,Ne*.75),Er=`#38BDF8`,Pr(`PEER`,`GREAT`,Q,22);let t={x:A*.55,y:j*.65};wr(Q,t),br.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#38BDF8`}),e>0&&W.length<22&&W.push({id:Sr++,kind:`damage`,valueText:`-${Math.round(e)}`,badgeText:`KHÔI LỖI`,isGolden:!1,isCrit:!1,x:t.x+(Math.random()-.5)*18,y:t.y-18,vx:25+Math.random()*25,vy:-85-Math.random()*20,color:`#38BDF8`,glowColor:`#0284C7`,ageSec:0,durationSec:.85,scale:.78})},mt.current=()=>{K=-1,Tr=!1,q=-1,J=0,Y=0,X=0,Z=0,W.length=0,br.length=0,xr.length=0,L.resetSkyDome();for(let e of pr)e.active=!1,e.group.visible=!1;for(let e=0;e<U.count;e++)U.lifetimes[e*2]=-100;ir.needsUpdate=!0};let Ir=performance.now(),Lr=M.current,Rr=new u,zr=new u,Br=new u,$={x:0,y:0},Vr=new v,Hr=e=>{if(w||ge)return;M.current!==Lr&&(Lr=M.current,gt());let t=Math.min(.05,Math.max(.001,(e-Ir)/1e3));if(Ir=e,$e.current===`paused`){Te=requestAnimationFrame(Hr);return}let n=t;G+=n;let r=Ee[M.current],i=Qe.current,a=me[i]||me.Q,o=ke(),s=Math.max(1,Ze.current),c=Math.max(0,Math.min(1,1-Xe.current/s));Mt(c),zr.set(o.fogHex),Ge.color.lerp(zr,.08),I.uTime.value=G,I.uPrimaryColor.value.lerp(Br.set(o.skyPrimaryHex),.08),I.uSecondaryColor.value.lerp(Br.set(o.skySecondaryHex),.08),I.uCrackColor.value.lerp(Br.set(o.crackHex),.08),I.uCrackProgress.value=c,I.uFlash.value=Z,c<.95&&L.isShattered()&&L.resetSkyDome(),L.update(G,n,c),kr+=(Dr-kr)*.06,Ar+=(Or-Ar)*.06,J=Math.max(0,J-n*1.9),Y=Math.max(0,Y-n*3.8),Z=Math.max(0,Z-n*4.5);let u=J>.002?(Math.random()-.5)*J:0,d=J>.002?(Math.random()-.5)*J:0;P.position.set(Ye.x+kr*.45+u,Ye.y-Ar*.22+d,Ye.z-Y*.55),P.lookAt(N.x+kr*.14,N.y-Ar*.08,N.z);let f=36-Y*2.4;if(Math.abs(P.fov-f)>.05&&(P.fov=f,P.updateProjectionMatrix()),Wt.position.x=Math.sin(G*.08)*1.4,Tt.opacity=.56+Math.sin(G*.6)*.08+Z*.16,Ft.opacity=c>=.72?.35:.68,Rr.set(o.directionalHex).lerp(Br.set(a.rimHex),.35),Kt.color.lerp(Rr,.1),Kt.intensity=1.45+Z*.85,Jt.intensity=3.2+Math.sin(G*9.3)*.45+Math.sin(G*21.7)*.25,X>0){X=Math.max(0,X-n);let e=X/Ne;Yt.color.set(Er),Yt.intensity=.45+(Tr?15:9.5)*e}else Yt.color.lerp(Br.set(a.rimHex),.15),Yt.intensity=.45+Math.sin(G*3.5)*.12;let p=i===`W`?vn.fire:i===`E`?vn.mountain:vn.lightning;bn.map!==p&&(bn.map=p,bn.needsUpdate=!0),dn.color.set(a.rimHex),dn.opacity=.28+Math.sin(G*3.2)*.1+Z*.35,K>=0&&(K+=n,K>.42&&(K=-1));let m=tt.current||`skin_default`,h=m===`skin_default`&&V.ready;if(V.torsoGroup&&(V.torsoGroup.parent.visible=h),Vn.visible=!h,h&&V.manifest){let e=ve({timeSec:G,strikeTimerSec:K,strikeDurationSec:fe,isCrit:Tr,stance:i}),t=V.manifest.regions;V.torsoGroup&&(V.torsoGroup.position.y=-e.torsoOffsetY*O,V.torsoGroup.scale.set(e.scaleX,e.scaleY,1)),V.backCapeGroup&&t.back_cape&&(V.backCapeGroup.rotation.z=-e.capeAngleRad),V.headGroup&&t.head&&(V.headGroup.position.y=-(t.head.offsetY+(e.headOffsetY-e.torsoOffsetY))*O,V.headGroup.rotation.z=-e.headAngleRad),V.hammerArmGroup&&(V.hammerArmGroup.rotation.z=-e.armAngleRad),V.weaponSocketGroup&&(V.weaponSocketGroup.rotation.z=-e.weaponAngleRad);let n=nt.current;[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=V.weapons[e];t&&(t.visible=e===n)}),V.material instanceof l&&(r.enableRimGlow&&(e.phase===`IMPACT`||e.isHitstop)?(V.material.emissive.set(a.rimHex),V.material.emissiveIntensity=Math.min(.65,e.rimIntensity*.28)):(V.material.emissive.setHex(1580072),V.material.emissiveIntensity=.22))}else{let e=Hn(m);Bn.map!==e&&(Bn.map=e,Bn.needsUpdate=!0);let t=0;if(K>=0){let e=Math.min(1,K/fe);t=e<.18?1:e<.38?2:e<.62?3:e<.82?4:5}e.offset.set(t/6,0)}let g=rt.current;if(H.visible=g,q>=0&&(q+=n,q>.35&&(q=-1)),g){H.position.y=.92+Math.sin(G*3.8)*.06,Kn.rotation.z=G*.9,Yn.rotation.z=-G*1.3;let e=q>=0?Math.min(1,q/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(G*3)*.08;Xn.rotation.z=t,Gn.opacity=e>=0?1:.82}if(wn){let e=!1,t=!1;for(let r=0;r<D;r++){let i=Sn[r];if(R[r]>=0&&(R[r]+=n,R[r]>.45&&(R[r]=-1)),!i.isReal){An[r]!==0&&(An[r]=0,B.position.set(0,-100,0),B.scale.set(0,0,0),B.updateMatrix(),z.setMatrixAt(r,B.matrix),e=!0,t=!0);continue}let a=0;if(R[r]>=0){let e=Math.min(1,R[r]/.45);a=Math.min(5,Math.floor(e*6))}else{let e=1.15/i.speed,t=(G+i.phase*10)%e/e;a=t<.25?0:t<.45?1:t<.62?2:t<.78?3:t<.9?4:5}let o=we(wn,xe(a));if(o){let n=r*4;On[n]=o.u0,On[n+1]=o.v0,On[n+2]=o.u1,On[n+3]=o.v1,kn[r]=i.facing,An[r]=1;let a=o.w/Math.max(1,o.h);B.position.set(i.x,i.y,i.z),B.scale.set(i.scale*a,i.scale,1),B.updateMatrix(),z.setMatrixAt(r,B.matrix),e=!0,t=!0}}e&&(z.instanceMatrix.needsUpdate=!0),t&&(jn.needsUpdate=!0,Mn.needsUpdate=!0,Nn.needsUpdate=!0)}sr.uTime.value=G,sr.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1);for(let e=0;e<je;e++){let t=pr[e];if(!t.active)continue;if(t.ageSec+=n,t.ageSec>=t.durationSec){t.active=!1,t.group.visible=!1;continue}let r=(1-t.ageSec/t.durationSec)**1.5;t.coreMat.opacity=.95*r,t.outerMat.opacity=.28*r,t.group.rotation.y+=n*14}if(S.render(k,P),C){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);if(C.save(),C.setTransform(e,0,0,e,0,0),C.clearRect(0,0,A,j),wr(Nr,$)){let e=et.current.trim()||`Thợ Rèn Chính`;Ve(C,$.x,$.y,`${e} · [${a.nameVn}]`,i,!0,!0)}let t=0;for(let e=0;e<D;e++){let n=Sn[e];if(n.isReal&&n.name&&(Vr.set(n.x,n.y+1.15*n.scale,n.z),wr(Vr,$))){if(A<600){let e=$.x,n=e<A/2?1:2;if(e<76||e>A-76||Math.abs(e-A/2)<116||t&n)continue;t|=n}Ve(C,$.x,$.y,A<600&&n.name.length>14?n.name.slice(0,13)+`…`:n.name,n.stance,!1,!0)}}for(let e=br.length-1;e>=0;e--){let t=br[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?br.splice(e,1):(C.save(),C.globalCompositeOperation=`lighter`,C.globalAlpha=Math.max(0,t.alpha),C.strokeStyle=t.color,C.lineWidth=3.2*t.alpha,C.beginPath(),C.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),C.stroke(),C.restore())}for(let e=xr.length-1;e>=0;e--){let t=xr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?xr.splice(e,1):(C.save(),C.globalCompositeOperation=`lighter`,C.globalAlpha=Math.max(0,t.alpha),C.strokeStyle=t.color,C.lineWidth=2.4,C.beginPath(),C.arc(t.x,t.y,t.radius,0,Math.PI*2),C.stroke(),C.restore())}for(let e=W.length-1;e>=0;e--){let t=W[e];if(t.ageSec+=n,t.ageSec>=t.durationSec){W.splice(e,1);continue}t.x+=t.vx*n,t.y+=t.vy*n,t.kind===`damage`&&(t.vy+=290*n);let r=t.ageSec/t.durationSec,i=r<.65?1:Math.max(0,1-(r-.65)/.35),a=t.scale;if(r<.12)a=t.scale*(.6+r/.12*.75);else if(r<.24){let e=(r-.12)/.12;a=t.scale*(1.35-e*.35)}if(C.save(),C.translate(t.x,t.y),C.scale(a,a),C.globalAlpha=Math.max(0,Math.min(1,i)),C.textAlign=`center`,C.textBaseline=`middle`,t.kind===`damage`){if(t.isGolden&&_r){let e=76*(gr.height/Math.max(1,gr.width));C.drawImage(gr,-38,-e-6,76,e)}else if(t.isCrit&&yr){let e=70*(vr.height/Math.max(1,vr.width));C.drawImage(vr,-35,-e-6,70,e)}else if(t.badgeText){C.font=`700 11px "Saira", sans-serif`;let e=C.measureText(t.badgeText).width+14;C.fillStyle=`rgba(6, 9, 18, 0.88)`,C.strokeStyle=t.color,C.lineWidth=1,C.beginPath(),C.roundRect(-e*.5,-29,e,17,8),C.fill(),C.stroke(),C.fillStyle=t.color,C.fillText(t.badgeText,0,-20)}C.font=`900 29px "Saira", sans-serif`,C.lineWidth=4.5,C.strokeStyle=`#050811`,C.strokeText(t.valueText,0,4),C.fillStyle=t.color,C.fillText(t.valueText,0,4)}else C.font=`900 20px "Playfair Display", serif`,C.lineWidth=4,C.strokeStyle=`#050811`,C.strokeText(t.valueText,0,0),C.fillStyle=t.color,C.fillText(t.valueText,0,0),t.badgeText&&(C.font=`700 12px "Saira", sans-serif`,C.lineWidth=3,C.strokeStyle=`#050811`,C.strokeText(t.badgeText,0,18),C.fillStyle=`#F8FAFC`,C.fillText(t.badgeText,0,18));C.restore()}C.restore()}Te=requestAnimationFrame(Hr)};return Te=requestAnimationFrame(Hr),()=>{w=!0,cancelAnimationFrame(Te),_t.disconnect(),window.removeEventListener(`mousemove`,jr),t.removeEventListener(`webglcontextlost`,De),gr.onload=null,vr.onload=null,L.dispose(),Ue(k),yt.forEach(e=>e.dispose()),S.dispose()}},[]),(0,E.jsxs)(`div`,{ref:Ke,tabIndex:0,onTouchStart:vt,onClick:yt,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),N.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${ge}`,children:[(0,E.jsx)(`canvas`,{ref:qe,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,onTouchStart:vt,onClick:yt,className:`block w-full h-full cursor-pointer outline-none`}),(0,E.jsx)(`canvas`,{ref:Je,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{Ge as CelestialForgeStage25D};