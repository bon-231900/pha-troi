import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{G as t}from"./vendor-icons-DKPwhs5A.js";import{A as n,C as r,D as i,E as a,O as o,S as s,T as c,_ as l,a as u,b as d,c as f,d as p,f as m,g as h,h as g,i as _,j as v,k as y,l as b,m as ee,n as x,o as S,p as te,r as ne,s as re,t as ie,u as ae,v as oe,w as se,x as ce,y as le}from"./vendor-three-Cu0yp_nA.js";import{B as C,D as ue,T as w,U as T,h as de,o as fe,p as pe,s as me,w as he}from"./rules-BOoyj35D.js";import{a as ge,f as _e,g as ve,i as ye,m as be,n as xe,o as Se,p as Ce,r as we,t as Te}from"./index-D0GyvcgU.js";import{t as Ee}from"./vendor-react-Dtm2pd79.js";var E=e(t(),1),De=`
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
`,Oe=`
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
`;function ke(){let e=new p,t=new i(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new a({uniforms:n,vertexShader:De,fragmentShader:Oe,side:2,transparent:!0,depthWrite:!1,fog:!1}),o=new g(t,r);o.position.set(0,.2,.5),o.rotation.x=-1.42,o.renderOrder=0,e.add(o);let s=new S(.42,.14,3);s.rotateX(Math.PI/2);let c=new l({color:1976635,metalness:.88,roughness:.25,emissive:new u(16749824),emissiveIntensity:2.2,side:2,fog:!1}),d=new ee(s,c,w);d.instanceMatrix.setUsage(b),d.visible=!1,d.frustumCulled=!1,d.renderOrder=4,e.add(d);let f=new u;for(let e=0;e<w;e++){let t=e%5;t===0?f.setHex(16765503):t===1?f.setHex(16733440):t===2?f.setHex(61695):f.setHex(3359061),d.setColorAt(e,f)}d.instanceColor&&(d.instanceColor.needsUpdate=!0);let m=C(w,9.2),h=!1,_=0,v=new oe,y=e=>{for(let t=0;t<w;t++){let n=T(m,t,e,he);v.position.set(n.x,n.y,n.z),v.rotation.set(n.rx,n.ry,n.rz),v.scale.setScalar(n.scale),v.updateMatrix(),d.setMatrixAt(t,v.matrix)}d.instanceMatrix.needsUpdate=!0},x=()=>{m=C(w,9.2),h=!0,_=0,o.visible=!1,d.visible=!0,y(0)};return{group:e,domeMesh:o,shatterInstancedMesh:d,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!h&&x(),h&&(_+=t,y(_),_>=2.4&&(d.visible=!1))},triggerSkyShatter:x,resetSkyDome:()=>{h=!1,_=0,o.visible=!0,d.visible=!1,n.uCrackProgress.value=0},isShattered:()=>h,getFragmentCount:()=>w,dispose:()=>{t.dispose(),r.dispose(),s.dispose(),c.dispose(),d.dispose()}}}var D=Ee(),O=24,Ae=8,je=.35,Me=.15,k=.003,Ne={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Pe={thunder:{glow:`#00F0FF`,light:`#38BDF8`,spark:`#E0F2FE`},fire:{glow:`#FF5500`,light:`#FB923C`,spark:`#FED7AA`},gravity:{glow:`#A855F7`,light:`#C084FC`,spark:`#F3E8FF`},mystic:{glow:`#10B981`,light:`#34D399`,spark:`#D1FAE5`}},A={hero:{gold:`#e0c184`,rim:`#c8a25a`,glow:`#18140f`,gem:`#e0c184`,text:`#f6f0e4`,bg1:`rgba(28, 24, 20, 0.95)`,bg2:`rgba(13, 11, 9, 0.97)`},thunder:{gold:`#a8cedb`,rim:`#7eaec0`,glow:`#18140f`,gem:`#9bc4d1`,text:`#ece5d8`,bg1:`rgba(26, 23, 20, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`},fire:{gold:`#e8b684`,rim:`#c86a3a`,glow:`#18140f`,gem:`#de8b5b`,text:`#f6f0e4`,bg1:`rgba(30, 20, 15, 0.94)`,bg2:`rgba(14, 10, 8, 0.97)`},mystic:{gold:`#a8ccb7`,rim:`#628d76`,glow:`#18140f`,gem:`#7eb394`,text:`#ece5d8`,bg1:`rgba(20, 24, 20, 0.94)`,bg2:`rgba(12, 11, 9, 0.97)`},gravity:{gold:`#e0c184`,rim:`#b08b46`,glow:`#18140f`,gem:`#c8a25a`,text:`#f6f0e4`,bg1:`rgba(26, 21, 16, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`}},Fe=`
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Ie=`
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
`,Le=`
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
`,Re=`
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
`;function ze(){let e=[],t=[-1.22,-.96,-.7,-.44,.44,.7,.96,1.22];for(let n=0;n<8;n++){let r=t[n],i=Math.sin(r)*4.6,a=-1.6-Math.cos(r)*2.4;e.push({id:n,x:i,y:.08,z:a,scale:.95,facing:i<0?1:-1,speed:.95+n%4*.08,phase:n*.17%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][n%4]})}let n=[-1.42,-1.24,-1.06,-.88,-.68,-.48,.48,.68,.88,1.06,1.24,1.42];for(let t=0;t<12;t++){let r=n[t],i=Math.sin(r)*6.6,a=-4.2-Math.cos(r)*3.2;e.push({id:8+t,x:i,y:.75+t%2*.25,z:a,scale:.82,facing:i<0?1:-1,speed:.92+t%5*.07,phase:t*.23%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}let r=[-1.3,-.95,.95,1.3];for(let t=0;t<4;t++){let n=r[t],i=Math.sin(n)*7.4,a=-6.6-Math.cos(n)*2.6;e.push({id:20+t,x:i,y:1.95+(t===1||t===2?.2:0),z:a,scale:.72,facing:i<0?1:-1,speed:1+t%3*.06,phase:t*.31%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}return e}function Be(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=Ne[i]||`thunder`,c=a?A.hero:A[s]||A.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(166, 156, 142, 0.42)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(166, 156, 142, 0.78)`,e.fillText(r,0,1),e.restore(),e.restore()}function Ve(e,t,n,r){let i=e.scale??1,a=e.w*i*r,o=e.h*i*r,s=new d(a,o);s.translate((.5-e.pivotX)*a,(e.pivotY-.5)*o,0);let c=e.x/t,l=(e.x+e.w)/t,u=1-e.y/n,f=1-(e.y+e.h)/n,p=s.attributes.uv;for(let e=0;e<p.count;e++){let t=p.getX(e),n=p.getY(e);p.setXY(e,c+t*(l-c),f+n*(u-f))}return p.needsUpdate=!0,s}function He(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{let r=e;r.geometry&&t.add(r.geometry);let i=r.material;Array.isArray(i)?i.forEach(e=>n.add(e)):i&&n.add(i)}),n.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&r.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof o&&r.add(e.value)}),e.dispose()}),r.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function Ue(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var We=(0,E.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:o,gameState:S,playerName:C=``,onHeroStrikeAction:w,onPeerAutonomousDamage:T,className:he=``,equippedSkinId:Ee=`skin_default`,weaponTier:De=`weapon_tier_1`,autoForgeGolemActive:Oe=!1,qualityTier:A,vaultId:We,onWebGLUnavailable:j},M){let Ge=(0,E.useRef)(null),Ke=(0,E.useRef)(null),qe=(0,E.useRef)(null),Je=(0,E.useMemo)(()=>A??we(),[A]),Ye=(0,E.useRef)(e),Xe=(0,E.useRef)(t),Ze=(0,E.useRef)(o),Qe=(0,E.useRef)(S),$e=(0,E.useRef)(C),et=(0,E.useRef)(Ee),tt=(0,E.useRef)(De),nt=(0,E.useRef)(Oe),rt=(0,E.useRef)(We),N=(0,E.useRef)(Je),P=(0,E.useRef)(w),F=(0,E.useRef)(T),it=(0,E.useRef)(j);Ye.current=e,Xe.current=t,Ze.current=o,Qe.current=S,$e.current=C,et.current=Ee,tt.current=De,nt.current=Oe,rt.current=We,N.current=Je,P.current=w,F.current=T,it.current=j;let at=(0,E.useRef)(null),ot=(0,E.useRef)(null),st=(0,E.useRef)(null),ct=(0,E.useRef)(null),lt=(0,E.useRef)(null),ut=(0,E.useRef)(null),dt=(0,E.useRef)(null),ft=(0,E.useRef)(null),pt=(0,E.useRef)(null),mt=(0,E.useRef)(null),ht=(0,E.useRef)(0);(0,E.useImperativeHandle)(M,()=>({triggerHeroStrike:(e=!1)=>{at.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{ot.current?.(e,t)},triggerPeerWave:()=>{st.current?.()},triggerRemotePeerStrike:e=>{ct.current?.(e)},updateRemotePeers:e=>{lt.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{ut.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{dt.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{ft.current?.(e)},reset:()=>{pt.current?.()}}),[]);let gt=(0,E.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&Ge.current){let n=Ge.current.getBoundingClientRect();mt.current?.(e-n.left,t-n.top)}(Qe.current===`playing`||Qe.current===`title`)&&P.current?.(!1)},[]),_t=(0,E.useCallback)(e=>{ht.current=performance.now();let t=e.touches[0]||e.changedTouches[0];gt(t?.clientX,t?.clientY)},[gt]),vt=(0,E.useCallback)(e=>{performance.now()-ht.current<450||gt(e.clientX,e.clientY)},[gt]);return(0,E.useEffect)(()=>{let e=Ge.current,t=Ke.current,o=qe.current;if(!e||!t||!o)return;if(!ge()){it.current?.();return}let S=Te[N.current],C;try{C=new ie({canvas:t,antialias:N.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{it.current?.();return}let w=o.getContext(`2d`),T=!1,he=!1,we=0,Ee=e=>{e.preventDefault(),he=!0,it.current?.()};t.addEventListener(`webglcontextlost`,Ee),C.outputColorSpace=se,C.toneMapping=4,C.toneMappingExposure=1.16;let E=`./`.endsWith(`/`)?`./`:`.//`,De=`./`.endsWith(`/`)?`./`:`.//`,Oe=()=>{let e=rt.current??fe.find(e=>e.maxHp===Xe.current)?.id??1;return ye(e)},D=Oe(),A=new c,We=new ae(D.fogHex,.017);A.fog=We;let j=Math.max(320,e.clientWidth||window.innerWidth),M=Math.max(320,e.clientHeight||window.innerHeight),Je=new v(0,1.35,11.2),P=new v(0,2.35,-2),F=new le(36,j/M,.1,200);F.position.copy(Je),F.lookAt(P);let ht=()=>{if(!e||he)return;j=Math.max(320,e.clientWidth||window.innerWidth),M=Math.max(320,e.clientHeight||window.innerHeight);let t=Te[N.current].maxDpr,n=Math.min(t,window.devicePixelRatio||1);C.setPixelRatio(n),C.setSize(j,M,!1),F.aspect=j/M,F.updateProjectionMatrix(),(o.width!==Math.floor(j*n)||o.height!==Math.floor(M*n))&&(o.width=Math.floor(j*n),o.height=Math.floor(M*n))};ht();let gt=new ResizeObserver(ht);gt.observe(e);let _t=new y,vt=[],I=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=_t.load(`${E}${r}`,e=>{T||n?.(e)});return i.colorSpace=t?se:``,i.anisotropy=N.current===`high`?4:1,vt.push(i),i},yt={uTime:{value:0},uPrimaryColor:{value:new u(D.skyPrimaryHex)},uSecondaryColor:{value:new u(D.skySecondaryHex)},uCrackColor:{value:new u(D.crackHex)},uCrackProgress:{value:0},uFlash:{value:0}},bt=new i(58,48,32),xt=new a({uniforms:yt,vertexShader:Fe,fragmentShader:Ie,side:1,depthWrite:!1,fog:!1}),St=new g(bt,xt);St.renderOrder=-4,A.add(St);let L=ke();L.group.position.set(0,1.2,-9.5),L.group.scale.setScalar(1.55),L.domeMesh.renderOrder=3,A.add(L.group);let Ct=new d(42,18),wt=I(`assets/art/sky_aurora_nebula.webp`,!0),Tt=new h({map:wt,transparent:!0,opacity:.62,blending:2,depthWrite:!1,fog:!1}),Et=new g(Ct,Tt);Et.position.set(0,7.6,-29),Et.renderOrder=-3,A.add(Et);let Dt=[`pristine`,`incipient`,`spreading`,`severe`,`cataclysm`,`shattered`],Ot=new h({transparent:!0,opacity:.4,depthWrite:!1,fog:!1,blending:2}),kt=new g(new d(26,234/16),Ot);kt.position.set(0,5.2,-25),kt.renderOrder=-2,kt.visible=!1,A.add(kt);let At=-1,jt=[.15,.35,.55,.75,.95];function Mt(e){let t=0;for(;t<jt.length&&e>=jt[t];)t++;if(t===At)return;At=t;let n=`sky_state_`+(t+1)+`_`+Dt[t]+`.webp`;_t.load(E+`assets/art/sky_states/`+n,e=>{T||At!==t?e.dispose():(e.colorSpace=se,e.repeat.set(2/3,2/3),e.offset.set(1/6,1/6),Ot.map?.dispose(),Ot.map=e,Ot.opacity=t===0?.26:.72,Ot.needsUpdate=!0,kt.visible=!0)})}let Nt=new d(66.4/9,4.15),Pt=I(`assets/art/sky_celestial_moon.webp`,!0),Ft=new h({map:Pt,transparent:!0,opacity:.92,blending:2,depthWrite:!1,fog:!1}),It=new g(Nt,Ft);It.position.set(8.5,7.6,-27),It.renderOrder=-2,A.add(It);let Lt=new d(15.5,139.5/16),Rt=I(`assets/art/bg_floating_temple.webp`,!0),zt=new h({map:Rt,transparent:!0,opacity:.65,depthWrite:!1}),Bt=new g(Lt,zt);Bt.position.set(-7.2,5.2,-23),Bt.renderOrder=-1,A.add(Bt);let Vt=new d(40,14),Ht=I(`assets/art/sky_drifting_clouds.webp`,!0),Ut=new h({map:Ht,transparent:!0,opacity:.24,blending:2,depthWrite:!1}),Wt=new g(Vt,Ut);Wt.position.set(0,3.6,-15),Wt.renderOrder=0,A.add(Wt);let Gt=new m(15919317,2235157,1.55);A.add(Gt);let Kt=new f(D.directionalHex,1.3);Kt.position.set(1.5,9.5,4.5),A.add(Kt);let qt=new f(16774108,1.38);qt.position.set(.35,2.2,6.5),A.add(qt);let Jt=new ce(15039546,2.8,14,1.4);Jt.position.set(-2.05,1.15,.95),A.add(Jt);let Yt=new ce(14726506,.55,10,1.5);Yt.position.set(.46,1.1,1.2),A.add(Yt);let Xt=new d(36,18),Zt=I(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&$t.scale.set(1,36*(t.height/t.width)/18,1)}),Qt=new h({map:Zt,transparent:!0,alphaTest:.05,depthWrite:!1}),$t=new g(Xt,Qt);$t.position.set(0,2.25,-18),$t.renderOrder=1,A.add($t);let en=new d(22,12.28),tn=I(`assets/art/grand_amphitheater_terraces.webp`,!0),nn=new h({map:tn,transparent:!0,alphaTest:.05}),rn=new g(en,nn);rn.position.set(0,1.15,-8),rn.renderOrder=2,A.add(rn);let an=new p;an.position.set(0,0,0),A.add(an);let on=new d(4.8,2.4),sn=I(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&ln.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),cn=new h({map:sn,transparent:!0,alphaTest:.05}),ln=new g(on,cn);ln.position.set(0,-.58,-.06),ln.rotation.x=-.14,ln.renderOrder=3,an.add(ln);let un=new r(.45,.92,48),dn=new h({color:61695,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),fn=new g(un,dn);fn.position.set(.08,.02,.25),fn.rotation.x=-Math.PI*.44,fn.renderOrder=4,an.add(fn);let pn=new d(1.15,1.35),mn=I(`assets/art/celestial_furnace.webp`,!0,e=>{let t=e.image;if(t&&t.width>0&&t.height>0){let e=1.15*(t.height/t.width)/1.35;for(let t of[gn,_n])t.scale.set(1,e,1),t.position.y=-.28+1.35*e/2}}),hn=new h({map:mn,transparent:!0,alphaTest:.05}),gn=new g(pn,hn);gn.position.set(-2.05,.48,.12),gn.renderOrder=5,A.add(gn);let _n=new g(pn,hn);_n.position.set(2.05,.48,.12),_n.renderOrder=5,A.add(_n);let vn={lightning:I(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:I(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:I(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},yn=new d(1.18,1.18),bn=new l({map:vn.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),xn=new g(yn,bn);xn.position.set(.46,.48,.26),xn.renderOrder=8,A.add(xn);let Sn=ze(),R=new Float32Array(O).fill(-1),Cn=new Map,wn=null,Tn=I(`assets/art/atlases/forge_actors_atlas.webp`,!0),En=S.enableNormalMaps?I(`assets/art/atlases/forge_actors_atlas_n.webp`,!1):null,Dn=new d(1.15,.96);Dn.translate(0,.46,0);let On=new Float32Array(96),kn=new Float32Array(O).fill(1),An=new Float32Array(O).fill(0),jn=new te(On,4);jn.setUsage(b);let Mn=new te(kn,1);Mn.setUsage(b);let Nn=new te(An,1);Nn.setUsage(b),Dn.setAttribute(`aUvRect`,jn),Dn.setAttribute(`aFacing`,Mn),Dn.setAttribute(`aAlpha`,Nn);let Pn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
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
            diffuseColor.a *= vPeerAlpha;`)}},Fn=S.enableNormalMaps?new l({map:Tn,normalMap:En,normalScale:new n(1,1),transparent:!0,alphaTest:.05,roughness:.62,metalness:.22,side:2}):new h({map:Tn,transparent:!0,alphaTest:.05,side:2});Pn(Fn);let z=new ee(Dn,Fn,O);z.instanceMatrix.setUsage(b),z.frustumCulled=!1,z.renderOrder=7;let B=new oe;B.scale.set(0,0,0),B.updateMatrix();for(let e=0;e<O;e++)z.setMatrixAt(e,B.matrix);z.instanceMatrix.needsUpdate=!0,A.add(z),(async()=>{try{let e=await fetch(`${E}assets/art/atlases/forge_actors_atlas.json`);if(!e.ok||T)return;let t=await e.json();!T&&t?.frames&&(wn=t)}catch{}})();let In=new p;In.position.set(-.34,.04,.3),A.add(In);let V={manifest:null,material:null,torsoGroup:null,backCapeGroup:null,headGroup:null,hammerArmGroup:null,weaponSocketGroup:null,weapons:{},ready:!1};(async()=>{try{let e=await fetch(`${E}assets/art/skins/skin_default/cutout_manifest.json`);if(!e.ok||T)return;let t=await e.json();if(T||!t?.regions)return;let r=t.atlas||`cutout_atlas.webp`,i=t.normalMap||`cutout_normal.webp`,a=I(`assets/art/skins/skin_default/${r}`,!0),o=S.enableNormalMaps?I(`assets/art/skins/skin_default/${i}`,!1):null,s=S.enableNormalMaps?new l({map:a,normalMap:o,normalScale:new n(.32,.32),transparent:!0,alphaTest:.05,roughness:.74,metalness:.06,emissive:new u(1446156),emissiveIntensity:.1,side:2}):new h({map:a,transparent:!0,alphaTest:.05,side:2}),c=t.width||1024,d=t.height||1024,f=t.regions,m=new p;In.add(m);let _=(e,t)=>{let n=Ve(e,c,d,k),r=new g(n,s);return r.renderOrder=10+t,r};if(f.shadow){let e=_(f.shadow,0);e.position.set(f.shadow.offsetX*k,-f.shadow.offsetY*k,-.01),m.add(e)}let v=new p;m.add(v);let y=new p;if(f.back_cape&&(y.position.set(f.back_cape.offsetX*k,-f.back_cape.offsetY*k,.008),y.add(_(f.back_cape,1)),v.add(y)),f.torso){let e=_(f.torso,2);e.position.set(f.torso.offsetX*k,-f.torso.offsetY*k,.016),v.add(e)}let b=new p;f.head&&(b.position.set(f.head.offsetX*k,-f.head.offsetY*k,.024),b.add(_(f.head,3)),v.add(b));let ee=new p,x=new p;if(f.hammer_arm){ee.position.set(f.hammer_arm.offsetX*k,-f.hammer_arm.offsetY*k,.032),ee.add(_(f.hammer_arm,4));let e=(f.hammer_arm.weaponSocket?.offsetX??145.2)*k,t=-(f.hammer_arm.weaponSocket?.offsetY??137.4)*k;x.position.set(e,t,.008),ee.add(x),[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=f[e];if(t){let n=_(t,5);n.visible=e===tt.current,x.add(n),V.weapons[e]=n}}),v.add(ee)}V.manifest=t,V.material=s,V.torsoGroup=v,V.backCapeGroup=y,V.headGroup=b,V.hammerArmGroup=ee,V.weaponSocketGroup=x,V.ready=!0}catch{}})();let Ln=new Map,Rn=new d(1.584,2.112);Rn.translate(0,.8799999999999999,0);let zn=I(me.skin_default.spritesheetPath,!0);zn.repeat.set(1/6,1),Ln.set(`skin_default`,zn);let H=new l({map:zn,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),Bn=new g(Rn,H);Bn.position.set(0,.04,.02),Bn.renderOrder=12,Bn.visible=!1,In.add(Bn);let Vn=e=>{let t=Ln.get(e);if(t)return t;let n=me[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261105_v3`,r=n.startsWith(`/`)?n.slice(1):n,i=_t.load(`${De}${r}`);return i.colorSpace=se,i.repeat.set(1/6,1),i.wrapS=_,i.wrapT=_,Ln.set(e,i),vt.push(i),i},U=new p;U.position.set(1.28,.92,.42),U.visible=nt.current,A.add(U);let Hn=new d(.46,.46),Un=I(`assets/art/props/prop_altar_daoist_marker.webp`,!0),Wn=new h({map:Un,color:8246268,transparent:!0,opacity:.92,blending:2,depthWrite:!1,side:2}),Gn=new g(Hn,Wn);U.add(Gn);let Kn=new r(.24,.29,32),qn=new h({color:16498468,transparent:!0,opacity:.75,blending:2,depthWrite:!1,side:2}),Jn=new g(Kn,qn);U.add(Jn);let Yn=new p,Xn=new d(.32,.32),Zn=I(`assets/art/items/item_hammer.webp`,!0),Qn=new h({map:Zn,blending:2,depthWrite:!1,color:12248829,transparent:!0,opacity:.95,side:2}),$n=new g(Xn,Qn);$n.position.set(-.08,.14,.02),Yn.add($n),Yn.position.set(-.14,.02,.05),U.add(Yn);let W=xe(S.sparkCount),er=new ne,tr=new x(W.positions,3),nr=new x(W.velocities,3),rr=new x(W.lifetimes,2),ir=new x(W.colors,3),ar=new x(W.sizes,1);tr.setUsage(b),nr.setUsage(b),rr.setUsage(b),ir.setUsage(b),ar.setUsage(b),er.setAttribute(`position`,tr),er.setAttribute(`aVelocity`,nr),er.setAttribute(`aLifetime`,rr),er.setAttribute(`aColor`,ir),er.setAttribute(`aSize`,ar);let or={uTime:{value:0},uGravity:{value:ue},uPixelRatio:{value:Math.min(S.maxDpr,window.devicePixelRatio||1)}},sr=new a({uniforms:or,vertexShader:Le,fragmentShader:Re,transparent:!0,depthWrite:!1,blending:2}),cr=new s(er,sr);cr.frustumCulled=!1,cr.renderOrder=16,A.add(cr);let lr=new re(.06,.14,1,10,1,!0),ur=new re(.24,.42,1,8,6,!0),dr=new v(0,1,0),fr=[];for(let e=0;e<Ae;e++){let e=new p;e.visible=!1;let t=new h({color:15138559,transparent:!0,opacity:.95,blending:2,depthWrite:!1,side:2}),n=new h({color:61695,transparent:!0,opacity:.28,blending:2,depthWrite:!1,side:2}),r=new g(lr,t),i=new g(ur,n);e.add(r,i),e.renderOrder=15,A.add(e),fr.push({group:e,coreMat:t,outerMat:n,active:!1,ageSec:0,durationSec:je})}let pr=0,mr=(e,t,n,r=1)=>{let i=fr[pr];pr=(pr+1)%Ae;let a=new v().subVectors(t,e),o=Math.max(.5,a.length()),s=new v().addVectors(e,t).multiplyScalar(.5);i.group.position.copy(s),i.group.quaternion.setFromUnitVectors(dr,a.normalize()),i.group.scale.set(r,o,r),i.coreMat.color.set(`#FFFFFF`),i.outerMat.color.set(n),i.active=!0,i.ageSec=0,i.durationSec=je,i.group.visible=!0},hr=new Image,gr=!1;hr.onload=()=>{gr=!0},hr.src=`${E}assets/art/ui/badge_hoang_kim.webp`;let _r=new Image,vr=!1;_r.onload=()=>{vr=!0},_r.src=`${E}assets/art/ui/badge_bao_kich.webp`;let G=[],yr=[],br=[],xr=1,Sr=0,Cr=0,wr=new v,Tr=(e,t)=>(wr.copy(e).project(F),wr.z>1?!1:(t.x=(wr.x*.5+.5)*j,t.y=(-wr.y*.5+.5)*M,!0)),K=0,q=-1,Er=!1,J=-1,Y=0,X=0,Z=0,Dr=`#00F0FF`,Q=0,Or=0,kr=0,Ar=0,jr=0,Mr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,j)-.5)*2,i=((t.clientY-n.top)/Math.max(1,M)-.5)*2;Or=Math.max(-1,Math.min(1,r)),kr=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,Mr);let $=new v(.46,.52,.28),Nr=new v(0,7.6,-8.5),Pr=new v(-.34,2.78,.3),Fr=(e,t,n,r)=>{if(W.count<=0)return;let i=Se(W,{origin:e,quality:t,currentTime:K,customCount:r});if(i.count<=0)return;let a=n??$;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%W.count*3;W.positions[t]+=a.x,W.positions[t+1]+=a.y-.37,W.positions[t+2]+=a.z}Ue(tr,i.startIndex,i.count,W.count),Ue(nr,i.startIndex,i.count,W.count),Ue(rr,i.startIndex,i.count,W.count),Ue(ir,i.startIndex,i.count,W.count),Ue(ar,i.startIndex,i.count,W.count)},Ir=e=>Pe[Ne[e]||`thunder`]||Pe.thunder;mt.current=(e,t)=>{let n=Ir(Ze.current);br.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),ve.playStrike()},at.current=(e=!1)=>{let t=Ir(Ze.current),n=!!e;q=0,Er=n,Y=Math.max(Y,n?.38:.16),X=Math.max(X,n?.85:.25),Z=Me,Dr=n?`#e8bd76`:`#d4a24c`,Q=n?1:.55,Fr(`SELF`,n?`PERFECT`:`GREAT`,$);let r=Nr.clone().add(new v((Math.random()-.5)*2.2,(Math.random()-.5)*.8,0));if(mr($,r,t.glow,n?1.35:.85),n){let e=Nr.clone().add(new v((Math.random()-.5)*3.4,.4,0));mr($,e,t.light,1.05)}let i={x:j*.5,y:M*.65};Tr($,i),yr.push({x:i.x,y:i.y,radius:12,maxRadius:n?98:74,alpha:1,color:t.light})},ot.current=(e=4,t=1.6)=>{let n=Ir(Ze.current);Y=Math.max(Y,.44),X=1,Z=Me,Dr=`#00F0FF`,Q=1.6,Fr(`SELF`,`PERFECT`,$,Math.min(220,W.count));let r=Math.min(5,Math.max(1,e));for(let e=0;e<r;e++){let r=$.clone().add(new v((Math.random()-.5)*1.4,0,(Math.random()-.5)*.5)),i=Nr.clone().add(new v((Math.random()-.5)*5,(Math.random()-.5)*1.5,0));mr(r,i,e%2==0?`#00F0FF`:n.glow,Math.min(1.6,t*.75))}},st.current=()=>{let e=!1;Sn.forEach((t,n)=>{if(!t.isReal)return;e=!0,R[n]=0;let r=Ir(t.stance),i=new v(t.x,t.y+.35,t.z);Fr(`PEER`,`GREAT`,i,24),mr(i,Nr.clone().add(new v(t.x*.45,0,0)),r.glow,.7)}),e&&(Y=Math.max(Y,.22),Q=Math.max(Q,.85))},lt.current=e=>{Cn.clear();for(let t of e){let e=(Math.floor(t.slotIndex)%O+O)%O;Cn.set(e,t)}Sn.forEach((e,t)=>{let n=Cn.get(t);n?(e.isReal=!0,e.name=`★ ${n.name}`,e.stance=n.stance):(e.isReal=!1,e.name=``)})},ct.current=e=>{let t=(Math.floor(e.slotIndex)%O+O)%O;R[t]=0;let n=Sn[t],r=Ir(e.stance),i=new v(n.x+n.facing*.22,n.y+.35,n.z);Fr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,i,20),mr(i,Nr.clone().add(new v(n.x*.4,0,0)),r.glow,.65)},ut.current=(e,t,n,r,i,a)=>{let o={x:j*.5,y:M*.65};Tr($,o);let s=t===`GLANCING`,c=s?`#da5f4b`:r?`#e8bd76`:`#f6f0e4`,l=s?`#b84231`:r?`#c8a25a`:`rgba(236, 229, 216, 0.35)`,u=r?1.24:s?.92:1.02,d;r?d=`BẠO KÍCH x${n}`:s&&(d=`DỘI BÚA`);let f=performance.now();Sr=f-Cr<650?(Sr+1)%6:0,Cr=f;let p=Sr%2==0?-1:1,m=Math.floor(Sr/2),h=(Math.random()-.5)*14,g=(Math.random()-.5)*6,_=o.x+p*(46+m*36)+h,v=o.y-(32+Sr*24)+g;for(let e=G.length-1;e>=0;e--){let t=G[e];t.kind!==`damage`||t.ageSec>.42||Math.abs(_-t.x)<56&&Math.abs(v-t.y)<28&&(v-=30,_+=p*24)}let y=p*(64+m*38+(Math.random()-.5)*14),b=-136-Sr%3*26-Math.random()*14;G.push({id:xr++,kind:`damage`,valueText:`-${e}`,badgeText:d,isGolden:i,isCrit:r,x:_,y:v,vx:y,vy:b,color:c,glowColor:l,ageSec:0,durationSec:1.15,scale:u})},dt.current=(e,t,n,r,i)=>{G.push({id:xr++,kind:`skill`,valueText:e,badgeText:t,x:j*.5,y:Math.max(80,M*.28),vx:0,vy:-18,color:n,glowColor:r,ageSec:0,durationSec:1.8,scale:i?1.15:1})},ft.current=e=>{J=0,Z=Math.max(Z,Me*.75),Dr=`#38BDF8`,Fr(`PEER`,`GREAT`,$,22);let t={x:j*.55,y:M*.65};Tr($,t),yr.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#38BDF8`}),e>0&&G.length<22&&G.push({id:xr++,kind:`damage`,valueText:`-${Math.round(e)}`,badgeText:`KHÔI LỖI`,isGolden:!1,isCrit:!1,x:t.x+(Math.random()-.5)*18,y:t.y-18,vx:25+Math.random()*25,vy:-85-Math.random()*20,color:`#38BDF8`,glowColor:`#0284C7`,ageSec:0,durationSec:.85,scale:.78})},pt.current=()=>{q=-1,Er=!1,J=-1,Y=0,X=0,Z=0,Q=0,G.length=0,yr.length=0,br.length=0,L.resetSkyDome();for(let e of fr)e.active=!1,e.group.visible=!1;for(let e=0;e<W.count;e++)W.lifetimes[e*2]=-100;rr.needsUpdate=!0};let Lr=performance.now(),Rr=N.current,zr=new u,Br=new u,Vr=new u,Hr={x:0,y:0},Ur=new v,Wr=e=>{if(T||he)return;N.current!==Rr&&(Rr=N.current,ht());let t=Math.min(.05,Math.max(.001,(e-Lr)/1e3));if(Lr=e,Qe.current===`paused`){we=requestAnimationFrame(Wr);return}let n=t;K+=n;let r=Te[N.current],i=Ze.current,a=pe[i]||pe.Q,o=Oe(),s=Math.max(1,Xe.current),c=Math.max(0,Math.min(1,1-Ye.current/s));Mt(c),Br.set(o.fogHex),We.color.lerp(Br,.08),yt.uTime.value=K,yt.uPrimaryColor.value.lerp(Vr.set(o.skyPrimaryHex),.08),yt.uSecondaryColor.value.lerp(Vr.set(o.skySecondaryHex),.08),yt.uCrackColor.value.lerp(Vr.set(o.crackHex),.08),yt.uCrackProgress.value=c,yt.uFlash.value=Q,c<.95&&L.isShattered()&&L.resetSkyDome(),L.update(K,n,c),Ar+=(Or-Ar)*.06,jr+=(kr-jr)*.06,Y=Math.max(0,Y-n*1.9),X=Math.max(0,X-n*3.8),Q=Math.max(0,Q-n*4.5);let u=Y>.002?(Math.random()-.5)*Y:0,d=Y>.002?(Math.random()-.5)*Y:0;F.position.set(Je.x+Ar*.45+u,Je.y-jr*.22+d,Je.z-X*.55),F.lookAt(P.x+Ar*.14,P.y-jr*.08,P.z);let f=36-X*2.4;if(Math.abs(F.fov-f)>.05&&(F.fov=f,F.updateProjectionMatrix()),Wt.position.x=Math.sin(K*.08)*1.4,Tt.opacity=.56+Math.sin(K*.6)*.08+Q*.16,Ft.opacity=c>=.72?.35:.68,zr.set(o.directionalHex).lerp(Vr.set(a.rimHex),.35),Kt.color.lerp(zr,.1),Kt.intensity=1.45+Q*.85,Jt.intensity=3.2+Math.sin(K*9.3)*.45+Math.sin(K*21.7)*.25,Z>0){Z=Math.max(0,Z-n);let e=Z/Me;Yt.color.set(Dr),Yt.intensity=.45+(Er?3.2:2.1)*e}else Yt.color.lerp(Vr.set(`#c8a25a`),.12),Yt.intensity=.42+Math.sin(K*3.5)*.08;let p=i===`W`?vn.fire:i===`E`?vn.mountain:vn.lightning;bn.map!==p&&(bn.map=p,bn.needsUpdate=!0),dn.color.set(a.rimHex),dn.opacity=.28+Math.sin(K*3.2)*.1+Q*.35,q>=0&&(q+=n,q>.42&&(q=-1));let m=et.current||`skin_default`,h=m===`skin_default`&&V.ready;if(V.torsoGroup&&(V.torsoGroup.parent.visible=h),Bn.visible=!h,h&&V.manifest){let e=_e({timeSec:K,strikeTimerSec:q,strikeDurationSec:de,isCrit:Er,stance:i}),t=V.manifest.regions;V.torsoGroup&&(V.torsoGroup.position.y=-e.torsoOffsetY*k,V.torsoGroup.scale.set(e.scaleX,e.scaleY,1)),V.backCapeGroup&&t.back_cape&&(V.backCapeGroup.rotation.z=-e.capeAngleRad),V.headGroup&&t.head&&(V.headGroup.position.y=-(t.head.offsetY+(e.headOffsetY-e.torsoOffsetY))*k,V.headGroup.rotation.z=-e.headAngleRad),V.hammerArmGroup&&(V.hammerArmGroup.rotation.z=-e.armAngleRad),V.weaponSocketGroup&&(V.weaponSocketGroup.rotation.z=-e.weaponAngleRad);let n=tt.current;[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=V.weapons[e];t&&(t.visible=e===n)}),V.material instanceof l&&(r.enableRimGlow&&(e.phase===`IMPACT`||e.isHitstop)?(V.material.emissive.setHex(14198869),V.material.emissiveIntensity=Math.min(.24,.08+e.rimIntensity*.12)):(V.material.emissive.setHex(1446156),V.material.emissiveIntensity=.1))}else{let e=Vn(m);H.map!==e&&(H.map=e,H.needsUpdate=!0);let t=0;if(q>=0){let e=Math.min(1,q/de);t=e<.18?1:e<.38?2:e<.62?3:e<.82?4:5}e.offset.set(t/6,0),t===3?(H.emissive.setHex(14198869),H.emissiveIntensity=.2):(H.emissive.setHex(1446156),H.emissiveIntensity=.06)}let g=nt.current;if(U.visible=g,J>=0&&(J+=n,J>.35&&(J=-1)),g){U.position.y=.92+Math.sin(K*3.8)*.06,Gn.rotation.z=K*.9,Jn.rotation.z=-K*1.3;let e=J>=0?Math.min(1,J/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(K*3)*.08;Yn.rotation.z=t,Wn.opacity=e>=0?1:.82}if(wn){let e=!1,t=!1;for(let r=0;r<O;r++){let i=Sn[r];if(R[r]>=0&&(R[r]+=n,R[r]>.45&&(R[r]=-1)),!i.isReal){An[r]!==0&&(An[r]=0,B.position.set(0,-100,0),B.scale.set(0,0,0),B.updateMatrix(),z.setMatrixAt(r,B.matrix),e=!0,t=!0);continue}let a=0;if(R[r]>=0){let e=Math.min(1,R[r]/.45);a=Math.min(5,Math.floor(e*6))}else{let e=1.15/i.speed,t=(K+i.phase*10)%e/e;a=t<.25?0:t<.45?1:t<.62?2:t<.78?3:t<.9?4:5}let o=Ce(wn,be(a));if(o){let n=r*4;On[n]=o.u0,On[n+1]=o.v0,On[n+2]=o.u1,On[n+3]=o.v1,kn[r]=i.facing,An[r]=1;let a=o.w/Math.max(1,o.h);B.position.set(i.x,i.y,i.z),B.scale.set(i.scale*a,i.scale,1),B.updateMatrix(),z.setMatrixAt(r,B.matrix),e=!0,t=!0}}e&&(z.instanceMatrix.needsUpdate=!0),t&&(jn.needsUpdate=!0,Mn.needsUpdate=!0,Nn.needsUpdate=!0)}or.uTime.value=K,or.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1);for(let e=0;e<Ae;e++){let t=fr[e];if(!t.active)continue;if(t.ageSec+=n,t.ageSec>=t.durationSec){t.active=!1,t.group.visible=!1;continue}let r=(1-t.ageSec/t.durationSec)**1.5;t.coreMat.opacity=.95*r,t.outerMat.opacity=.28*r,t.group.rotation.y+=n*14}if(C.render(A,F),w){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);if(w.save(),w.setTransform(e,0,0,e,0,0),w.clearRect(0,0,j,M),Tr(Pr,Hr)){let e=$e.current.trim()||`Thợ Rèn Chính`;Be(w,Hr.x,Hr.y,`${e} · [${a.nameVn}]`,i,!0,!0)}let t=0;for(let e=0;e<O;e++){let n=Sn[e];if(n.isReal&&n.name&&(Ur.set(n.x,n.y+1.15*n.scale,n.z),Tr(Ur,Hr))){if(j<600){let e=Hr.x,n=e<j/2?1:2;if(e<76||e>j-76||Math.abs(e-j/2)<116||t&n)continue;t|=n}Be(w,Hr.x,Hr.y,j<600&&n.name.length>14?n.name.slice(0,13)+`…`:n.name,n.stance,!1,!0)}}for(let e=yr.length-1;e>=0;e--){let t=yr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?yr.splice(e,1):(w.save(),w.globalCompositeOperation=`lighter`,w.globalAlpha=Math.max(0,t.alpha),w.strokeStyle=t.color,w.lineWidth=3.2*t.alpha,w.beginPath(),w.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),w.stroke(),w.restore())}for(let e=br.length-1;e>=0;e--){let t=br[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?br.splice(e,1):(w.save(),w.globalCompositeOperation=`lighter`,w.globalAlpha=Math.max(0,t.alpha),w.strokeStyle=t.color,w.lineWidth=2.4,w.beginPath(),w.arc(t.x,t.y,t.radius,0,Math.PI*2),w.stroke(),w.restore())}for(let e=G.length-1;e>=0;e--){let t=G[e];if(t.ageSec+=n,t.ageSec>=t.durationSec){G.splice(e,1);continue}t.x+=t.vx*n,t.y+=t.vy*n,t.kind===`damage`&&(t.vy+=290*n);let r=t.ageSec/t.durationSec,i=r<.65?1:Math.max(0,1-(r-.65)/.35),a=t.scale;if(r<.12)a=t.scale*(.6+r/.12*.75);else if(r<.24){let e=(r-.12)/.12;a=t.scale*(1.35-e*.35)}if(w.save(),w.translate(t.x,t.y),w.scale(a,a),w.globalAlpha=Math.max(0,Math.min(1,i)),w.textAlign=`center`,w.textBaseline=`middle`,t.kind===`damage`){if(t.isGolden&&gr){let e=76*(hr.height/Math.max(1,hr.width));w.drawImage(hr,-38,-e-6,76,e)}else if(t.isCrit&&vr){let e=70*(_r.height/Math.max(1,_r.width));w.drawImage(_r,-35,-e-6,70,e)}else if(t.badgeText){w.font=`700 11px "Saira", sans-serif`;let e=w.measureText(t.badgeText).width+14;w.fillStyle=`rgba(13, 11, 9, 0.90)`,w.strokeStyle=t.color,w.lineWidth=1,w.beginPath(),w.roundRect(-e*.5,-29,e,17,5),w.fill(),w.stroke(),w.fillStyle=t.color,w.fillText(t.badgeText,0,-20)}w.font=`900 29px "Saira", sans-serif`,w.lineWidth=4.5,w.strokeStyle=`#0d0b09`,w.strokeText(t.valueText,0,4),w.fillStyle=t.color,w.fillText(t.valueText,0,4)}else w.font=`900 20px "Playfair Display", serif`,w.lineWidth=4,w.strokeStyle=`#0d0b09`,w.strokeText(t.valueText,0,0),w.fillStyle=t.color,w.fillText(t.valueText,0,0),t.badgeText&&(w.font=`700 12px "Saira", sans-serif`,w.lineWidth=3,w.strokeStyle=`#0d0b09`,w.strokeText(t.badgeText,0,18),w.fillStyle=`#ece5d8`,w.fillText(t.badgeText,0,18));w.restore()}w.restore()}we=requestAnimationFrame(Wr)};return we=requestAnimationFrame(Wr),()=>{T=!0,cancelAnimationFrame(we),gt.disconnect(),window.removeEventListener(`mousemove`,Mr),t.removeEventListener(`webglcontextlost`,Ee),hr.onload=null,_r.onload=null,L.dispose(),He(A),vt.forEach(e=>e.dispose()),C.dispose()}},[]),(0,D.jsxs)(`div`,{ref:Ge,tabIndex:0,onTouchStart:_t,onClick:vt,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),P.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${he}`,children:[(0,D.jsx)(`canvas`,{ref:Ke,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,onTouchStart:_t,onClick:vt,className:`block w-full h-full cursor-pointer outline-none`}),(0,D.jsx)(`canvas`,{ref:qe,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{We as CelestialForgeStage25D};