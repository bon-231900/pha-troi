import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{G as t}from"./vendor-icons-wSY2RNj0.js";import{A as n,C as r,D as i,E as a,O as o,S as s,T as c,_ as l,a as u,b as d,c as f,d as p,f as m,g as h,h as g,i as _,j as v,k as ee,l as y,m as te,n as b,o as x,p as ne,r as re,s as ie,t as ae,u as oe,v as se,w as ce,x as le,y as ue}from"./vendor-three-Cu0yp_nA.js";import{B as S,D as de,T as C,U as w,h as fe,o as pe,p as me,s as he,w as ge}from"./rules-BOoyj35D.js";import{a as _e,c as ve,d as ye,l as be,n as xe,o as Se,r as Ce,s as T,t as we,u as Te}from"./modularCutout-AUv2rOXS.js";import{t as E}from"./vendor-react-CLJl6XWd.js";var D=e(t(),1),Ee=`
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
`,O=`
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
`;function De(){let e=new p,t=new i(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new a({uniforms:n,vertexShader:Ee,fragmentShader:O,side:2,transparent:!0,depthWrite:!1,fog:!1}),o=new g(t,r);o.position.set(0,.2,.5),o.rotation.x=-1.42,o.renderOrder=0,e.add(o);let s=new x(.42,.14,3);s.rotateX(Math.PI/2);let c=new l({color:1976635,metalness:.88,roughness:.25,emissive:new u(16749824),emissiveIntensity:2.2,side:2,fog:!1}),d=new te(s,c,C);d.instanceMatrix.setUsage(y),d.visible=!1,d.frustumCulled=!1,d.renderOrder=4,e.add(d);let f=new u;for(let e=0;e<C;e++){let t=e%5;t===0?f.setHex(16765503):t===1?f.setHex(16733440):t===2?f.setHex(61695):f.setHex(3359061),d.setColorAt(e,f)}d.instanceColor&&(d.instanceColor.needsUpdate=!0);let m=S(C,9.2),h=!1,_=0,v=new se,ee=e=>{for(let t=0;t<C;t++){let n=w(m,t,e,ge);v.position.set(n.x,n.y,n.z),v.rotation.set(n.rx,n.ry,n.rz),v.scale.setScalar(n.scale),v.updateMatrix(),d.setMatrixAt(t,v.matrix)}d.instanceMatrix.needsUpdate=!0},b=()=>{m=S(C,9.2),h=!0,_=0,o.visible=!1,d.visible=!0,ee(0)};return{group:e,domeMesh:o,shatterInstancedMesh:d,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!h&&b(),h&&(_+=t,ee(_),_>=2.4&&(d.visible=!1))},triggerSkyShatter:b,resetSkyDome:()=>{h=!1,_=0,o.visible=!0,d.visible=!1,n.uCrackProgress.value=0},isShattered:()=>h,getFragmentCount:()=>C,dispose:()=>{t.dispose(),r.dispose(),s.dispose(),c.dispose(),d.dispose()}}}var Oe=E(),k=24,ke=8,Ae=.35,je=.15,A=.003,Me={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Ne={thunder:{glow:`#00F0FF`,light:`#38BDF8`,spark:`#E0F2FE`},fire:{glow:`#FF5500`,light:`#FB923C`,spark:`#FED7AA`},gravity:{glow:`#A855F7`,light:`#C084FC`,spark:`#F3E8FF`},mystic:{glow:`#10B981`,light:`#34D399`,spark:`#D1FAE5`}},Pe={hero:{gold:`#e0c184`,rim:`#c8a25a`,glow:`#18140f`,gem:`#e0c184`,text:`#f6f0e4`,bg1:`rgba(28, 24, 20, 0.95)`,bg2:`rgba(13, 11, 9, 0.97)`},thunder:{gold:`#a8cedb`,rim:`#7eaec0`,glow:`#18140f`,gem:`#9bc4d1`,text:`#ece5d8`,bg1:`rgba(26, 23, 20, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`},fire:{gold:`#e8b684`,rim:`#c86a3a`,glow:`#18140f`,gem:`#de8b5b`,text:`#f6f0e4`,bg1:`rgba(30, 20, 15, 0.94)`,bg2:`rgba(14, 10, 8, 0.97)`},mystic:{gold:`#a8ccb7`,rim:`#628d76`,glow:`#18140f`,gem:`#7eb394`,text:`#ece5d8`,bg1:`rgba(20, 24, 20, 0.94)`,bg2:`rgba(12, 11, 9, 0.97)`},gravity:{gold:`#e0c184`,rim:`#b08b46`,glow:`#18140f`,gem:`#c8a25a`,text:`#f6f0e4`,bg1:`rgba(26, 21, 16, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`}},Fe=`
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
`;function ze(){let e=[],t=[-1.22,-.96,-.7,-.44,.44,.7,.96,1.22];for(let n=0;n<8;n++){let r=t[n],i=Math.sin(r)*4.6,a=-1.6-Math.cos(r)*2.4;e.push({id:n,x:i,y:.08,z:a,scale:.95,facing:i<0?1:-1,speed:.95+n%4*.08,phase:n*.17%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][n%4]})}let n=[-1.42,-1.24,-1.06,-.88,-.68,-.48,.48,.68,.88,1.06,1.24,1.42];for(let t=0;t<12;t++){let r=n[t],i=Math.sin(r)*6.6,a=-4.2-Math.cos(r)*3.2;e.push({id:8+t,x:i,y:.75+t%2*.25,z:a,scale:.82,facing:i<0?1:-1,speed:.92+t%5*.07,phase:t*.23%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}let r=[-1.3,-.95,.95,1.3];for(let t=0;t<4;t++){let n=r[t],i=Math.sin(n)*7.4,a=-6.6-Math.cos(n)*2.6;e.push({id:20+t,x:i,y:1.95+(t===1||t===2?.2:0),z:a,scale:.72,facing:i<0?1:-1,speed:1+t%3*.06,phase:t*.31%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}return e}function Be(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=Me[i]||`thunder`,c=a?Pe.hero:Pe[s]||Pe.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(166, 156, 142, 0.42)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(166, 156, 142, 0.78)`,e.fillText(r,0,1),e.restore(),e.restore()}function Ve(e,t,n,r){let i=e.scale??1,a=e.w*i*r,o=e.h*i*r,s=new d(a,o);s.translate((.5-e.pivotX)*a,(e.pivotY-.5)*o,0);let c=e.x/t,l=(e.x+e.w)/t,u=1-e.y/n,f=1-(e.y+e.h)/n,p=s.attributes.uv;for(let e=0;e<p.count;e++){let t=p.getX(e),n=p.getY(e);p.setXY(e,c+t*(l-c),f+n*(u-f))}return p.needsUpdate=!0,s}function He(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{let r=e;r.geometry&&t.add(r.geometry);let i=r.material;Array.isArray(i)?i.forEach(e=>n.add(e)):i&&n.add(i)}),n.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&r.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof o&&r.add(e.value)}),e.dispose()}),r.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function Ue(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var j=(0,D.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:o,gameState:x,playerName:S=``,onHeroStrikeAction:C,onPeerAutonomousDamage:w,className:ge=``,equippedSkinId:E=`skin_default`,weaponTier:Ee=`weapon_tier_1`,autoForgeGolemActive:O=!1,qualityTier:Pe,vaultId:j,onWebGLUnavailable:M},We){let Ge=(0,D.useRef)(null),Ke=(0,D.useRef)(null),qe=(0,D.useRef)(null),N=(0,D.useMemo)(()=>Pe??T(),[Pe]),Je=(0,D.useRef)(e),Ye=(0,D.useRef)(t),Xe=(0,D.useRef)(o),Ze=(0,D.useRef)(x),Qe=(0,D.useRef)(S),$e=(0,D.useRef)(E),et=(0,D.useRef)(Ee),tt=(0,D.useRef)(O),nt=(0,D.useRef)(j),P=(0,D.useRef)(N),F=(0,D.useRef)(C),rt=(0,D.useRef)(w),it=(0,D.useRef)(M);Je.current=e,Ye.current=t,Xe.current=o,Ze.current=x,Qe.current=S,$e.current=E,et.current=Ee,tt.current=O,nt.current=j,P.current=N,F.current=C,rt.current=w,it.current=M;let at=(0,D.useRef)(null),ot=(0,D.useRef)(null),st=(0,D.useRef)(null),ct=(0,D.useRef)(null),lt=(0,D.useRef)(null),ut=(0,D.useRef)(null),dt=(0,D.useRef)(null),ft=(0,D.useRef)(null),pt=(0,D.useRef)(null),mt=(0,D.useRef)(null),ht=(0,D.useRef)(0);(0,D.useImperativeHandle)(We,()=>({triggerHeroStrike:(e=!1)=>{at.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{ot.current?.(e,t)},triggerPeerWave:()=>{st.current?.()},triggerRemotePeerStrike:e=>{ct.current?.(e)},updateRemotePeers:e=>{lt.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{ut.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{dt.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{ft.current?.(e)},reset:()=>{pt.current?.()}}),[]);let I=(0,D.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&Ge.current){let n=Ge.current.getBoundingClientRect();mt.current?.(e-n.left,t-n.top)}(Ze.current===`playing`||Ze.current===`title`)&&F.current?.(!1)},[]),gt=(0,D.useCallback)(e=>{ht.current=performance.now();let t=e.touches[0]||e.changedTouches[0];I(t?.clientX,t?.clientY)},[I]),_t=(0,D.useCallback)(e=>{performance.now()-ht.current<450||I(e.clientX,e.clientY)},[I]);return(0,D.useEffect)(()=>{let e=Ge.current,t=Ke.current,o=qe.current;if(!e||!t||!o)return;if(!be()){it.current?.();return}let x=_e[P.current],S;try{S=new ae({canvas:t,antialias:P.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{it.current?.();return}let C=o.getContext(`2d`),w=!1,ge=!1,T=null,E=0,D=e=>{e.preventDefault(),ge=!0,T!==null&&window.clearTimeout(T),T=window.setTimeout(()=>{ge&&!w&&it.current?.()},4e3)},Ee=()=>{T!==null&&(window.clearTimeout(T),T=null),ge=!1,gt(),zr=performance.now(),E=requestAnimationFrame(Kr)};t.addEventListener(`webglcontextlost`,D),t.addEventListener(`webglcontextrestored`,Ee),S.outputColorSpace=ce,S.toneMapping=4,S.toneMappingExposure=1.16;let O=`./`.endsWith(`/`)?`./`:`.//`,Oe=`./`.endsWith(`/`)?`./`:`.//`,Pe=()=>{let e=nt.current??pe.find(e=>e.maxHp===Ye.current)?.id??1;return ve(e)},j=Pe(),M=new c,We=new oe(j.fogHex,.017);M.fog=We;let N=Math.max(320,e.clientWidth||window.innerWidth),F=Math.max(320,e.clientHeight||window.innerHeight),rt=new v(0,1.35,11.2),ht=new v(0,2.35,-2),I=new ue(36,N/F,.1,200);I.position.copy(rt),I.lookAt(ht);let gt=()=>{if(!e||ge)return;N=Math.max(320,e.clientWidth||window.innerWidth),F=Math.max(320,e.clientHeight||window.innerHeight);let t=_e[P.current].maxDpr,n=Math.min(t,window.devicePixelRatio||1);S.setPixelRatio(n),S.setSize(N,F,!1),I.aspect=N/F,I.updateProjectionMatrix(),(o.width!==Math.floor(N*n)||o.height!==Math.floor(F*n))&&(o.width=Math.floor(N*n),o.height=Math.floor(F*n))};gt();let _t=new ResizeObserver(gt);_t.observe(e);let vt=new ee,yt=[],L=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=vt.load(`${O}${r}`,e=>{w||n?.(e)});return i.colorSpace=t?ce:``,i.anisotropy=P.current===`high`?4:1,yt.push(i),i},bt={uTime:{value:0},uPrimaryColor:{value:new u(j.skyPrimaryHex)},uSecondaryColor:{value:new u(j.skySecondaryHex)},uCrackColor:{value:new u(j.crackHex)},uCrackProgress:{value:0},uFlash:{value:0}},xt=new i(58,48,32),St=new a({uniforms:bt,vertexShader:Fe,fragmentShader:Ie,side:1,depthWrite:!1,fog:!1}),Ct=new g(xt,St);Ct.renderOrder=-4,M.add(Ct);let R=De();R.group.position.set(0,1.2,-9.5),R.group.scale.setScalar(1.55),R.domeMesh.renderOrder=3,M.add(R.group);let wt=new d(42,18),Tt=L(`assets/art/sky_aurora_nebula.webp`,!0),Et=new h({map:Tt,transparent:!0,opacity:.62,blending:2,depthWrite:!1,fog:!1}),Dt=new g(wt,Et);Dt.position.set(0,7.6,-29),Dt.renderOrder=-3,M.add(Dt);let Ot=[`pristine`,`incipient`,`spreading`,`severe`,`cataclysm`,`shattered`],kt=new h({transparent:!0,opacity:.4,depthWrite:!1,fog:!1,blending:2}),At=new g(new d(26,234/16),kt);At.position.set(0,5.2,-25),At.renderOrder=-2,At.visible=!1,M.add(At);let jt=-1,Mt=[.15,.35,.55,.75,.95];function Nt(e){let t=0;for(;t<Mt.length&&e>=Mt[t];)t++;if(t===jt)return;jt=t;let n=`sky_state_`+(t+1)+`_`+Ot[t]+`.webp`;vt.load(O+`assets/art/sky_states/`+n,e=>{w||jt!==t?e.dispose():(e.colorSpace=ce,e.repeat.set(2/3,2/3),e.offset.set(1/6,1/6),kt.map?.dispose(),kt.map=e,kt.opacity=t===0?.26:.72,kt.needsUpdate=!0,At.visible=!0)})}let Pt=new d(66.4/9,4.15),Ft=L(`assets/art/sky_celestial_moon.webp`,!0),It=new h({map:Ft,transparent:!0,opacity:.92,blending:2,depthWrite:!1,fog:!1}),Lt=new g(Pt,It);Lt.position.set(8.5,7.6,-27),Lt.renderOrder=-2,M.add(Lt);let Rt=new d(15.5,139.5/16),zt=L(`assets/art/bg_floating_temple.webp`,!0),Bt=new h({map:zt,transparent:!0,opacity:.65,depthWrite:!1}),Vt=new g(Rt,Bt);Vt.position.set(-7.2,5.2,-23),Vt.renderOrder=-1,M.add(Vt);let Ht=new d(40,14),Ut=L(`assets/art/sky_drifting_clouds.webp`,!0),Wt=new h({map:Ut,transparent:!0,opacity:.24,blending:2,depthWrite:!1}),Gt=new g(Ht,Wt);Gt.position.set(0,3.6,-15),Gt.renderOrder=0,M.add(Gt);let Kt=new m(15919317,2235157,1.55);M.add(Kt);let qt=new f(j.directionalHex,1.3);qt.position.set(1.5,9.5,4.5),M.add(qt);let Jt=new f(16774108,1.38);Jt.position.set(.35,2.2,6.5),M.add(Jt);let Yt=new le(15039546,2.8,14,1.4);Yt.position.set(-2.05,1.15,.95),M.add(Yt);let Xt=new le(14726506,.55,10,1.5);Xt.position.set(.46,1.1,1.2),M.add(Xt);let Zt=new d(36,18),Qt=L(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&en.scale.set(1,36*(t.height/t.width)/18,1)}),$t=new h({map:Qt,transparent:!0,alphaTest:.05,depthWrite:!1}),en=new g(Zt,$t);en.position.set(0,2.25,-18),en.renderOrder=1,M.add(en);let tn=new d(22,12.28),nn=L(`assets/art/grand_amphitheater_terraces.webp`,!0),rn=new h({map:nn,transparent:!0,alphaTest:.05}),an=new g(tn,rn);an.position.set(0,1.15,-8),an.renderOrder=2,M.add(an);let on=new p;on.position.set(0,0,0),M.add(on);let sn=new d(4.8,2.4),cn=L(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&un.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),ln=new h({map:cn,transparent:!0,alphaTest:.05}),un=new g(sn,ln);un.position.set(0,-.58,-.06),un.rotation.x=-.14,un.renderOrder=3,on.add(un);let dn=new r(.45,.92,48),fn=new h({color:61695,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),pn=new g(dn,fn);pn.position.set(.08,.02,.25),pn.rotation.x=-Math.PI*.44,pn.renderOrder=4,on.add(pn);let mn=new d(1.15,1.35),hn=L(`assets/art/celestial_furnace.webp`,!0,e=>{let t=e.image;if(t&&t.width>0&&t.height>0){let e=1.15*(t.height/t.width)/1.35;for(let t of[_n,vn])t.scale.set(1,e,1),t.position.y=-.28+1.35*e/2}}),gn=new h({map:hn,transparent:!0,alphaTest:.05}),_n=new g(mn,gn);_n.position.set(-2.05,.48,.12),_n.renderOrder=5,M.add(_n);let vn=new g(mn,gn);vn.position.set(2.05,.48,.12),vn.renderOrder=5,M.add(vn);let yn={lightning:L(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:L(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:L(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},bn=new d(1.18,1.18),xn=new l({map:yn.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),Sn=new g(bn,xn);Sn.position.set(.46,.48,.26),Sn.renderOrder=8,M.add(Sn);let Cn=ze(),z=new Float32Array(k).fill(-1),wn=new Map,Tn=null,En=L(`assets/art/atlases/forge_actors_atlas.webp`,!0),Dn=x.enableNormalMaps?L(`assets/art/atlases/forge_actors_atlas_n.webp`,!1):null,On=new d(1.15,.96);On.translate(0,.46,0);let kn=new Float32Array(96),An=new Float32Array(k).fill(1),jn=new Float32Array(k).fill(0),Mn=new ne(kn,4);Mn.setUsage(y);let Nn=new ne(An,1);Nn.setUsage(y);let Pn=new ne(jn,1);Pn.setUsage(y),On.setAttribute(`aUvRect`,Mn),On.setAttribute(`aFacing`,Nn),On.setAttribute(`aAlpha`,Pn);let Fn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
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
            diffuseColor.a *= vPeerAlpha;`)}},In=x.enableNormalMaps?new l({map:En,normalMap:Dn,normalScale:new n(1,1),transparent:!0,alphaTest:.05,roughness:.62,metalness:.22,side:2}):new h({map:En,transparent:!0,alphaTest:.05,side:2});Fn(In);let B=new te(On,In,k);B.instanceMatrix.setUsage(y),B.frustumCulled=!1,B.renderOrder=7;let V=new se;V.scale.set(0,0,0),V.updateMatrix();for(let e=0;e<k;e++)B.setMatrixAt(e,V.matrix);B.instanceMatrix.needsUpdate=!0,M.add(B),(async()=>{try{let e=await fetch(`${O}assets/art/atlases/forge_actors_atlas.json`);if(!e.ok||w)return;let t=await e.json();!w&&t?.frames&&(Tn=t)}catch{}})();let Ln=new p;Ln.position.set(-.34,.04,.3),M.add(Ln);let H={manifest:null,material:null,torsoGroup:null,backCapeGroup:null,headGroup:null,hammerArmGroup:null,weaponSocketGroup:null,weapons:{},ready:!1};(async()=>{try{let e=await fetch(`${O}assets/art/skins/skin_default/cutout_manifest.json`);if(!e.ok||w)return;let t=await e.json();if(w||!t?.regions)return;let r=t.atlas||`cutout_atlas.webp`,i=t.normalMap||`cutout_normal.webp`,a=L(`assets/art/skins/skin_default/${r}`,!0),o=x.enableNormalMaps?L(`assets/art/skins/skin_default/${i}`,!1):null,s=x.enableNormalMaps?new l({map:a,normalMap:o,normalScale:new n(.32,.32),transparent:!0,alphaTest:.05,roughness:.74,metalness:.06,emissive:new u(1446156),emissiveIntensity:.1,side:2}):new h({map:a,transparent:!0,alphaTest:.05,side:2}),c=t.width||1024,d=t.height||1024,f=t.regions,m=new p;Ln.add(m);let _=(e,t)=>{let n=Ve(e,c,d,A),r=new g(n,s);return r.renderOrder=10+t,r};if(f.shadow){let e=_(f.shadow,0);e.position.set(f.shadow.offsetX*A,-f.shadow.offsetY*A,-.01),m.add(e)}let v=new p;m.add(v);let ee=new p;if(f.back_cape&&(ee.position.set(f.back_cape.offsetX*A,-f.back_cape.offsetY*A,.008),ee.add(_(f.back_cape,1)),v.add(ee)),f.torso){let e=_(f.torso,2);e.position.set(f.torso.offsetX*A,-f.torso.offsetY*A,.016),v.add(e)}let y=new p;f.head&&(y.position.set(f.head.offsetX*A,-f.head.offsetY*A,.024),y.add(_(f.head,3)),v.add(y));let te=new p,b=new p;if(f.hammer_arm){te.position.set(f.hammer_arm.offsetX*A,-f.hammer_arm.offsetY*A,.032),te.add(_(f.hammer_arm,4));let e=(f.hammer_arm.weaponSocket?.offsetX??145.2)*A,t=-(f.hammer_arm.weaponSocket?.offsetY??137.4)*A;b.position.set(e,t,.008),te.add(b),[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=f[e];if(t){let n=_(t,5);n.visible=e===et.current,b.add(n),H.weapons[e]=n}}),v.add(te)}H.manifest=t,H.material=s,H.torsoGroup=v,H.backCapeGroup=ee,H.headGroup=y,H.hammerArmGroup=te,H.weaponSocketGroup=b,H.ready=!0}catch{}})();let Rn=new Map,zn=new d(1.584,2.112);zn.translate(0,.8799999999999999,0);let Bn=L(he.skin_default.spritesheetPath,!0);Bn.repeat.set(1/6,1),Rn.set(`skin_default`,Bn);let U=new l({map:Bn,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),Vn=new g(zn,U);Vn.position.set(0,.04,.02),Vn.renderOrder=12,Vn.visible=!1,Ln.add(Vn);let Hn=e=>{let t=Rn.get(e);if(t)return t;let n=he[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261105_v3`,r=n.startsWith(`/`)?n.slice(1):n,i=vt.load(`${Oe}${r}`);return i.colorSpace=ce,i.repeat.set(1/6,1),i.wrapS=_,i.wrapT=_,Rn.set(e,i),yt.push(i),i},W=new p;W.position.set(1.28,.92,.42),W.visible=tt.current,M.add(W);let Un=new d(.46,.46),Wn=L(`assets/art/props/prop_altar_daoist_marker.webp`,!0),Gn=new h({map:Wn,color:8246268,transparent:!0,opacity:.92,blending:2,depthWrite:!1,side:2}),Kn=new g(Un,Gn);W.add(Kn);let qn=new r(.24,.29,32),Jn=new h({color:16498468,transparent:!0,opacity:.75,blending:2,depthWrite:!1,side:2}),Yn=new g(qn,Jn);W.add(Yn);let Xn=new p,Zn=new d(.32,.32),Qn=L(`assets/art/items/item_hammer.webp`,!0),$n=new h({map:Qn,blending:2,depthWrite:!1,color:12248829,transparent:!0,opacity:.95,side:2}),er=new g(Zn,$n);er.position.set(-.08,.14,.02),Xn.add(er),Xn.position.set(-.14,.02,.05),W.add(Xn);let G=Se(x.sparkCount),tr=new re,nr=new b(G.positions,3),rr=new b(G.velocities,3),ir=new b(G.lifetimes,2),ar=new b(G.colors,3),or=new b(G.sizes,1);nr.setUsage(y),rr.setUsage(y),ir.setUsage(y),ar.setUsage(y),or.setUsage(y),tr.setAttribute(`position`,nr),tr.setAttribute(`aVelocity`,rr),tr.setAttribute(`aLifetime`,ir),tr.setAttribute(`aColor`,ar),tr.setAttribute(`aSize`,or);let sr={uTime:{value:0},uGravity:{value:de},uPixelRatio:{value:Math.min(x.maxDpr,window.devicePixelRatio||1)}},cr=new a({uniforms:sr,vertexShader:Le,fragmentShader:Re,transparent:!0,depthWrite:!1,blending:2}),lr=new s(tr,cr);lr.frustumCulled=!1,lr.renderOrder=16,M.add(lr);let ur=new ie(.06,.14,1,10,1,!0),dr=new ie(.24,.42,1,8,6,!0),fr=new v(0,1,0),pr=[];for(let e=0;e<ke;e++){let e=new p;e.visible=!1;let t=new h({color:15138559,transparent:!0,opacity:.95,blending:2,depthWrite:!1,side:2}),n=new h({color:61695,transparent:!0,opacity:.28,blending:2,depthWrite:!1,side:2}),r=new g(ur,t),i=new g(dr,n);e.add(r,i),e.renderOrder=15,M.add(e),pr.push({group:e,coreMat:t,outerMat:n,active:!1,ageSec:0,durationSec:Ae})}let mr=0,hr=(e,t,n,r=1)=>{let i=pr[mr];mr=(mr+1)%ke;let a=new v().subVectors(t,e),o=Math.max(.5,a.length()),s=new v().addVectors(e,t).multiplyScalar(.5);i.group.position.copy(s),i.group.quaternion.setFromUnitVectors(fr,a.normalize()),i.group.scale.set(r,o,r),i.coreMat.color.set(`#FFFFFF`),i.outerMat.color.set(n),i.active=!0,i.ageSec=0,i.durationSec=Ae,i.group.visible=!0},gr=new Image,_r=!1;gr.onload=()=>{_r=!0},gr.src=`${O}assets/art/ui/badge_hoang_kim.webp`;let vr=new Image,yr=!1;vr.onload=()=>{yr=!0},vr.src=`${O}assets/art/ui/badge_bao_kich.webp`;let K=[],q=[],br=[],xr=1,Sr=0,Cr=0,wr=new v,Tr=(e,t)=>(wr.copy(e).project(I),wr.z>1?!1:(t.x=(wr.x*.5+.5)*N,t.y=(-wr.y*.5+.5)*F,!0)),J=0,Y=-1,Er=!1,Dr=-1,X=0,Or=0,Z=0,kr=`#00F0FF`,Q=0,Ar=0,jr=0,Mr=0,Nr=0,Pr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,N)-.5)*2,i=((t.clientY-n.top)/Math.max(1,F)-.5)*2;Ar=Math.max(-1,Math.min(1,r)),jr=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,Pr);let $=new v(.46,.52,.28),Fr=new v(0,7.6,-8.5),Ir=new v(-.34,2.78,.3),Lr=(e,t,n,r)=>{if(G.count<=0)return;let i=Te(G,{origin:e,quality:t,currentTime:J,customCount:r});if(i.count<=0)return;let a=n??$;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%G.count*3;G.positions[t]+=a.x,G.positions[t+1]+=a.y-.37,G.positions[t+2]+=a.z}Ue(nr,i.startIndex,i.count,G.count),Ue(rr,i.startIndex,i.count,G.count),Ue(ir,i.startIndex,i.count,G.count),Ue(ar,i.startIndex,i.count,G.count),Ue(or,i.startIndex,i.count,G.count)},Rr=e=>Ne[Me[e]||`thunder`]||Ne.thunder;mt.current=(e,t)=>{let n=Rr(Xe.current);br.length>=8&&br.shift(),br.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),ye.playStrike()},at.current=(e=!1)=>{let t=Rr(Xe.current),n=!!e;Y=0,Er=n,X=Math.max(X,n?.38:.16),Or=Math.max(Or,n?.85:.25),Z=je,kr=n?`#e8bd76`:`#d4a24c`,Q=n?1:.55,Lr(`SELF`,n?`PERFECT`:`GREAT`,$);let r=Fr.clone().add(new v((Math.random()-.5)*2.2,(Math.random()-.5)*.8,0));if(hr($,r,t.glow,n?1.35:.85),n){let e=Fr.clone().add(new v((Math.random()-.5)*3.4,.4,0));hr($,e,t.light,1.05)}let i={x:N*.5,y:F*.65};Tr($,i),q.length>=10&&q.shift(),q.push({x:i.x,y:i.y,radius:12,maxRadius:n?98:74,alpha:1,color:t.light})},ot.current=(e=4,t=1.6)=>{let n=Rr(Xe.current);X=Math.max(X,.44),Or=1,Z=je,kr=`#00F0FF`,Q=1.6,Lr(`SELF`,`PERFECT`,$,Math.min(220,G.count));let r=Math.min(5,Math.max(1,e));for(let e=0;e<r;e++){let r=$.clone().add(new v((Math.random()-.5)*1.4,0,(Math.random()-.5)*.5)),i=Fr.clone().add(new v((Math.random()-.5)*5,(Math.random()-.5)*1.5,0));hr(r,i,e%2==0?`#00F0FF`:n.glow,Math.min(1.6,t*.75))}},st.current=()=>{let e=!1;Cn.forEach((t,n)=>{if(!t.isReal)return;e=!0,z[n]=0;let r=Rr(t.stance),i=new v(t.x,t.y+.35,t.z);Lr(`PEER`,`GREAT`,i,24),hr(i,Fr.clone().add(new v(t.x*.45,0,0)),r.glow,.7)}),e&&(X=Math.max(X,.22),Q=Math.max(Q,.85))},lt.current=e=>{wn.clear();for(let t of e){let e=(Math.floor(t.slotIndex)%k+k)%k;wn.set(e,t)}Cn.forEach((e,t)=>{let n=wn.get(t);n?(e.isReal=!0,e.name=`★ ${n.name}`,e.stance=n.stance):(e.isReal=!1,e.name=``)})},ct.current=e=>{let t=(Math.floor(e.slotIndex)%k+k)%k;z[t]=0;let n=Cn[t],r=Rr(e.stance),i=new v(n.x+n.facing*.22,n.y+.35,n.z);Lr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,i,20),hr(i,Fr.clone().add(new v(n.x*.4,0,0)),r.glow,.65)},ut.current=(e,t,n,r,i,a)=>{let o={x:N*.5,y:F*.65};Tr($,o);let s=t===`GLANCING`,c=s?`#da5f4b`:r?`#e8bd76`:`#f6f0e4`,l=s?`#b84231`:r?`#c8a25a`:`rgba(236, 229, 216, 0.35)`,u=r?1.24:s?.92:1.02,d;r?d=`BẠO KÍCH x${n}`:s&&(d=`DỘI BÚA`);let f=performance.now();Sr=f-Cr<650?(Sr+1)%6:0,Cr=f;let p=Sr%2==0?-1:1,m=Math.floor(Sr/2),h=(Math.random()-.5)*14,g=(Math.random()-.5)*6,_=o.x+p*(46+m*36)+h,v=o.y-(32+Sr*24)+g;for(let e=K.length-1;e>=0;e--){let t=K[e];t.kind!==`damage`||t.ageSec>.42||Math.abs(_-t.x)<56&&Math.abs(v-t.y)<28&&(v-=30,_+=p*24)}let ee=p*(64+m*38+(Math.random()-.5)*14),y=-136-Sr%3*26-Math.random()*14;K.length>=24&&K.shift(),K.push({id:xr++,kind:`damage`,valueText:`-${e}`,badgeText:d,isGolden:i,isCrit:r,x:_,y:v,vx:ee,vy:y,color:c,glowColor:l,ageSec:0,durationSec:1.15,scale:u})},dt.current=(e,t,n,r,i)=>{K.push({id:xr++,kind:`skill`,valueText:e,badgeText:t,x:N*.5,y:Math.max(80,F*.28),vx:0,vy:-18,color:n,glowColor:r,ageSec:0,durationSec:1.8,scale:i?1.15:1})},ft.current=e=>{Dr=0,Z=Math.max(Z,je*.75),kr=`#38BDF8`,Lr(`PEER`,`GREAT`,$,22);let t={x:N*.55,y:F*.65};Tr($,t),q.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#38BDF8`}),e>0&&K.length<22&&K.push({id:xr++,kind:`damage`,valueText:`-${Math.round(e)}`,badgeText:`KHÔI LỖI`,isGolden:!1,isCrit:!1,x:t.x+(Math.random()-.5)*18,y:t.y-18,vx:25+Math.random()*25,vy:-85-Math.random()*20,color:`#38BDF8`,glowColor:`#0284C7`,ageSec:0,durationSec:.85,scale:.78})},pt.current=()=>{Y=-1,Er=!1,Dr=-1,X=0,Or=0,Z=0,Q=0,K.length=0,q.length=0,br.length=0,R.resetSkyDome();for(let e of pr)e.active=!1,e.group.visible=!1;for(let e=0;e<G.count;e++)G.lifetimes[e*2]=-100;ir.needsUpdate=!0};let zr=performance.now(),Br=P.current,Vr=new u,Hr=new u,Ur=new u,Wr={x:0,y:0},Gr=new v,Kr=e=>{if(w||ge)return;if(typeof document<`u`&&document.hidden){zr=e,E=requestAnimationFrame(Kr);return}P.current!==Br&&(Br=P.current,gt());let t=Math.min(.05,Math.max(.001,(e-zr)/1e3));if(zr=e,Ze.current===`paused`){E=requestAnimationFrame(Kr);return}let n=t;J+=n;let r=_e[P.current],i=Xe.current,a=me[i]||me.Q,o=Pe(),s=Math.max(1,Ye.current),c=Math.max(0,Math.min(1,1-Je.current/s));Nt(c),Hr.set(o.fogHex),We.color.lerp(Hr,.08),bt.uTime.value=J,bt.uPrimaryColor.value.lerp(Ur.set(o.skyPrimaryHex),.08),bt.uSecondaryColor.value.lerp(Ur.set(o.skySecondaryHex),.08),bt.uCrackColor.value.lerp(Ur.set(o.crackHex),.08),bt.uCrackProgress.value=c,bt.uFlash.value=Q,c<.95&&R.isShattered()&&R.resetSkyDome(),R.update(J,n,c),Mr+=(Ar-Mr)*.06,Nr+=(jr-Nr)*.06,X=Math.max(0,X-n*1.9),Or=Math.max(0,Or-n*3.8),Q=Math.max(0,Q-n*4.5);let u=X>.002?(Math.random()-.5)*X:0,d=X>.002?(Math.random()-.5)*X:0;I.position.set(rt.x+Mr*.45+u,rt.y-Nr*.22+d,rt.z-Or*.55),I.lookAt(ht.x+Mr*.14,ht.y-Nr*.08,ht.z);let f=36-Or*2.4;if(Math.abs(I.fov-f)>.05&&(I.fov=f,I.updateProjectionMatrix()),Gt.position.x=Math.sin(J*.08)*1.4,Et.opacity=.56+Math.sin(J*.6)*.08+Q*.16,It.opacity=c>=.72?.35:.68,Vr.set(o.directionalHex).lerp(Ur.set(a.rimHex),.35),qt.color.lerp(Vr,.1),qt.intensity=1.45+Q*.85,Yt.intensity=3.2+Math.sin(J*9.3)*.45+Math.sin(J*21.7)*.25,Z>0){Z=Math.max(0,Z-n);let e=Z/je;Xt.color.set(kr),Xt.intensity=.45+(Er?3.2:2.1)*e}else Xt.color.lerp(Ur.set(`#c8a25a`),.12),Xt.intensity=.42+Math.sin(J*3.5)*.08;let p=i===`W`?yn.fire:i===`E`?yn.mountain:yn.lightning;xn.map!==p&&(xn.map=p,xn.needsUpdate=!0),fn.color.set(a.rimHex),fn.opacity=.28+Math.sin(J*3.2)*.1+Q*.35,Y>=0&&(Y+=n,Y>.42&&(Y=-1));let m=$e.current||`skin_default`,h=m===`skin_default`&&H.ready;if(H.torsoGroup&&(H.torsoGroup.parent.visible=h),Vn.visible=!h,h&&H.manifest){let e=we({timeSec:J,strikeTimerSec:Y,strikeDurationSec:fe,isCrit:Er,stance:i}),t=H.manifest.regions;H.torsoGroup&&(H.torsoGroup.position.y=-e.torsoOffsetY*A,H.torsoGroup.scale.set(e.scaleX,e.scaleY,1)),H.backCapeGroup&&t.back_cape&&(H.backCapeGroup.rotation.z=-e.capeAngleRad),H.headGroup&&t.head&&(H.headGroup.position.y=-(t.head.offsetY+(e.headOffsetY-e.torsoOffsetY))*A,H.headGroup.rotation.z=-e.headAngleRad),H.hammerArmGroup&&(H.hammerArmGroup.rotation.z=-e.armAngleRad),H.weaponSocketGroup&&(H.weaponSocketGroup.rotation.z=-e.weaponAngleRad);let n=et.current;[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=H.weapons[e];t&&(t.visible=e===n)}),H.material instanceof l&&(r.enableRimGlow&&(e.phase===`IMPACT`||e.isHitstop)?(H.material.emissive.setHex(14198869),H.material.emissiveIntensity=Math.min(.24,.08+e.rimIntensity*.12)):(H.material.emissive.setHex(1446156),H.material.emissiveIntensity=.1))}else{let e=Hn(m);U.map!==e&&(U.map=e,U.needsUpdate=!0);let t=0;if(Y>=0){let e=Math.min(1,Y/fe);t=e<.18?1:e<.38?2:e<.62?3:e<.82?4:5}e.offset.set(t/6,0),t===3?(U.emissive.setHex(14198869),U.emissiveIntensity=.2):(U.emissive.setHex(1446156),U.emissiveIntensity=.06)}let g=tt.current;if(W.visible=g,Dr>=0&&(Dr+=n,Dr>.35&&(Dr=-1)),g){W.position.y=.92+Math.sin(J*3.8)*.06,Kn.rotation.z=J*.9,Yn.rotation.z=-J*1.3;let e=Dr>=0?Math.min(1,Dr/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(J*3)*.08;Xn.rotation.z=t,Gn.opacity=e>=0?1:.82}if(Tn){let e=!1,t=!1;for(let r=0;r<k;r++){let i=Cn[r];if(z[r]>=0&&(z[r]+=n,z[r]>.45&&(z[r]=-1)),!i.isReal){jn[r]!==0&&(jn[r]=0,V.position.set(0,-100,0),V.scale.set(0,0,0),V.updateMatrix(),B.setMatrixAt(r,V.matrix),e=!0,t=!0);continue}let a=0;if(z[r]>=0){let e=Math.min(1,z[r]/.45);a=Math.min(5,Math.floor(e*6))}else{let e=1.15/i.speed,t=(J+i.phase*10)%e/e;a=t<.25?0:t<.45?1:t<.62?2:t<.78?3:t<.9?4:5}let o=xe(Tn,Ce(a));if(o){let n=r*4;kn[n]=o.u0,kn[n+1]=o.v0,kn[n+2]=o.u1,kn[n+3]=o.v1,An[r]=i.facing,jn[r]=1;let a=o.w/Math.max(1,o.h);V.position.set(i.x,i.y,i.z),V.scale.set(i.scale*a,i.scale,1),V.updateMatrix(),B.setMatrixAt(r,V.matrix),e=!0,t=!0}}e&&(B.instanceMatrix.needsUpdate=!0),t&&(Mn.needsUpdate=!0,Nn.needsUpdate=!0,Pn.needsUpdate=!0)}sr.uTime.value=J,sr.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1);for(let e=0;e<ke;e++){let t=pr[e];if(!t.active)continue;if(t.ageSec+=n,t.ageSec>=t.durationSec){t.active=!1,t.group.visible=!1;continue}let r=(1-t.ageSec/t.durationSec)**1.5;t.coreMat.opacity=.95*r,t.outerMat.opacity=.28*r,t.group.rotation.y+=n*14}if(S.render(M,I),C){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);if(C.save(),C.setTransform(e,0,0,e,0,0),C.clearRect(0,0,N,F),Tr(Ir,Wr)){let e=Qe.current.trim()||`Thợ Rèn Chính`;Be(C,Wr.x,Wr.y,`${e} · [${a.nameVn}]`,i,!0,!0)}let t=0;for(let e=0;e<k;e++){let n=Cn[e];if(n.isReal&&n.name&&(Gr.set(n.x,n.y+1.15*n.scale,n.z),Tr(Gr,Wr))){if(N<600){let e=Wr.x,n=e<N/2?1:2;if(e<76||e>N-76||Math.abs(e-N/2)<116||t&n)continue;t|=n}Be(C,Wr.x,Wr.y,N<600&&n.name.length>14?n.name.slice(0,13)+`…`:n.name,n.stance,!1,!0)}}for(let e=q.length-1;e>=0;e--){let t=q[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?q.splice(e,1):(C.save(),C.globalCompositeOperation=`lighter`,C.globalAlpha=Math.max(0,t.alpha),C.strokeStyle=t.color,C.lineWidth=3.2*t.alpha,C.beginPath(),C.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),C.stroke(),C.restore())}for(let e=br.length-1;e>=0;e--){let t=br[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?br.splice(e,1):(C.save(),C.globalCompositeOperation=`lighter`,C.globalAlpha=Math.max(0,t.alpha),C.strokeStyle=t.color,C.lineWidth=2.4,C.beginPath(),C.arc(t.x,t.y,t.radius,0,Math.PI*2),C.stroke(),C.restore())}for(let e=K.length-1;e>=0;e--){let t=K[e];if(t.ageSec+=n,t.ageSec>=t.durationSec){K.splice(e,1);continue}t.x+=t.vx*n,t.y+=t.vy*n,t.kind===`damage`&&(t.vy+=290*n);let r=t.ageSec/t.durationSec,i=r<.65?1:Math.max(0,1-(r-.65)/.35),a=t.scale;if(r<.12)a=t.scale*(.6+r/.12*.75);else if(r<.24){let e=(r-.12)/.12;a=t.scale*(1.35-e*.35)}if(C.save(),C.translate(t.x,t.y),C.scale(a,a),C.globalAlpha=Math.max(0,Math.min(1,i)),C.textAlign=`center`,C.textBaseline=`middle`,t.kind===`damage`){if(t.isGolden&&_r){let e=76*(gr.height/Math.max(1,gr.width));C.drawImage(gr,-38,-e-6,76,e)}else if(t.isCrit&&yr){let e=70*(vr.height/Math.max(1,vr.width));C.drawImage(vr,-35,-e-6,70,e)}else if(t.badgeText){C.font=`700 11px "Saira", sans-serif`;let e=C.measureText(t.badgeText).width+14;C.fillStyle=`rgba(13, 11, 9, 0.90)`,C.strokeStyle=t.color,C.lineWidth=1,C.beginPath(),C.roundRect(-e*.5,-29,e,17,5),C.fill(),C.stroke(),C.fillStyle=t.color,C.fillText(t.badgeText,0,-20)}C.font=`900 29px "Saira", sans-serif`,C.lineWidth=4.5,C.strokeStyle=`#0d0b09`,C.strokeText(t.valueText,0,4),C.fillStyle=t.color,C.fillText(t.valueText,0,4)}else C.font=`900 20px "Playfair Display", serif`,C.lineWidth=4,C.strokeStyle=`#0d0b09`,C.strokeText(t.valueText,0,0),C.fillStyle=t.color,C.fillText(t.valueText,0,0),t.badgeText&&(C.font=`700 12px "Saira", sans-serif`,C.lineWidth=3,C.strokeStyle=`#0d0b09`,C.strokeText(t.badgeText,0,18),C.fillStyle=`#ece5d8`,C.fillText(t.badgeText,0,18));C.restore()}C.restore()}E=requestAnimationFrame(Kr)};return E=requestAnimationFrame(Kr),()=>{w=!0,cancelAnimationFrame(E),_t.disconnect(),window.removeEventListener(`mousemove`,Pr),T!==null&&(window.clearTimeout(T),T=null),t.removeEventListener(`webglcontextlost`,D),t.removeEventListener(`webglcontextrestored`,Ee),gr.onload=null,vr.onload=null,R.dispose(),He(M),yt.forEach(e=>e.dispose()),S.dispose()}},[]),(0,Oe.jsxs)(`div`,{ref:Ge,tabIndex:0,onTouchStart:gt,onClick:_t,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),F.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${ge}`,children:[(0,Oe.jsx)(`canvas`,{ref:Ke,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,onTouchStart:gt,onClick:_t,className:`block w-full h-full cursor-pointer outline-none`}),(0,Oe.jsx)(`canvas`,{ref:qe,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{j as CelestialForgeStage25D};