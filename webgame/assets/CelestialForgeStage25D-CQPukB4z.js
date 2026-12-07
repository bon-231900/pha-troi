import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{z as t}from"./vendor-icons-D8-T5AZy.js";import{A as n,C as r,D as i,E as a,M as o,N as s,O as c,P as l,S as u,T as d,_ as f,a as p,b as m,c as h,d as g,f as _,g as v,h as y,i as ee,j as te,k as ne,l as re,m as ie,n as ae,o as b,p as oe,r as se,s as x,t as ce,u as S,v as C,w as le,x as ue,y as de}from"./vendor-three-Unnr7_v5.js";import{C as fe,I as w,L as T,O as E,a as pe,b as me,d as he,f as ge,h as _e,i as ve,j as ye,k as D,n as be,o as xe,p as Se,r as Ce,t as we,w as Te,y as Ee}from"./index--NFvdIsZ.js";import{t as De}from"./vendor-react-CVp0T9BZ.js";var O=e(t(),1),Oe=`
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
    vec3 dir = normalize(vUnitDir);

    // 1. BASE METALLIC DARK IRON CLOUDS (Drifting with uTime even when uCrackProgress = 0.0)
    vec3 cloudSample1 = voronoi3D(dir * 2.6 + vec3(uTime * 0.055, -uTime * 0.02, uTime * 0.04));
    vec3 cloudSample2 = voronoi3D(dir * 5.2 - vec3(uTime * 0.08, uTime * 0.03, -uTime * 0.05));
    float cloudVeins = smoothstep(0.15, 0.75, cloudSample1.x * 0.65 + cloudSample2.x * 0.35);
    float metallicSheen = pow(max(0.0, 1.0 - (cloudSample1.y - cloudSample1.x)), 3.0) * 0.35;

    vec3 darkObsidianSky = vec3(0.035, 0.048, 0.082);
    vec3 ironCloudRidge = vec3(0.11, 0.155, 0.255);
    vec3 steelHighlight = vec3(0.22, 0.31, 0.46);

    vec3 skyColor = mix(darkObsidianSky, ironCloudRidge, cloudVeins);
    skyColor += steelHighlight * metallicSheen;

    // Subtle horizon atmospheric rim
    float horizonFade = smoothstep(0.0, 0.35, max(0.0, dir.y));
    skyColor *= (0.55 + 0.45 * horizonFade);

    // 2. 3D VORONOI CELLULAR CRACKS (Triggered when uCrackProgress > 0.3)
    if (uCrackProgress > 0.3) {
      // In local hemisphere space (theta = 0..PI/2), the zenith pole is at dir.y = 1.0 (length(dir.xz) = 0.0)
      vec2 zenithOffset = dir.xz - vec2(0.0, 0.12);
      float distFromZenith = clamp(length(zenithOffset) * 1.35, 0.0, 1.0);

      // Crack reach expands from zenith (0.0) outward to the dome edges as uCrackProgress rises from 0.3 -> 0.85
      float crackPhase = clamp((uCrackProgress - 0.3) / 0.55, 0.0, 1.0);
      float maxReach = mix(0.28, 1.25, crackPhase);
      float radialMask = smoothstep(maxReach, max(0.0, maxReach - 0.28), distFromZenith);

      // Multi-scale 3D Voronoi cellular fractures
      vec3 vPrimary = voronoi3D(dir * 5.2);
      vec3 vSecondary = voronoi3D(dir * 11.0 + vec3(1.7));

      float edgePrimary = vPrimary.y - vPrimary.x;
      float edgeSecondary = vSecondary.y - vSecondary.x;

      // Cracks widen dramatically when uCrackProgress > 0.8
      float cataclysm = clamp((uCrackProgress - 0.8) / 0.2, 0.0, 1.0);
      float primaryWidth = mix(0.032, 0.155, pow(crackPhase, 1.25)) + cataclysm * 0.07;
      float secondaryWidth = mix(0.015, 0.085, crackPhase * crackPhase) + cataclysm * 0.04;

      float primaryCrack = smoothstep(primaryWidth, primaryWidth * 0.12, edgePrimary) * radialMask;
      float secondaryCrack = smoothstep(secondaryWidth, secondaryWidth * 0.15, edgeSecondary) * radialMask * crackPhase;
      float crackIntensity = clamp(primaryCrack + secondaryCrack * 0.75, 0.0, 1.0);

      // Heated cellular rim halo around the fractures
      float crackHalo = exp(-edgePrimary * mix(20.0, 8.0, crackPhase)) * radialMask * (0.5 + 0.5 * crackPhase);

      // Colors: Golden/Orange (#FFA000 / #FFD23F) for 0.3..0.8, blazing Magma + Cyan Lightning (#00F0FF / #FFF9D6) for > 0.8
      vec3 deepMagmaOrange = vec3(1.0, 0.32, 0.05);
      vec3 brightDivineGold = vec3(1.0, 0.84, 0.25);
      vec3 whiteHotCore = vec3(1.0, 0.98, 0.88);
      vec3 lightningCyan = vec3(0.0, 0.95, 1.0);

      vec3 fissureColor = mix(deepMagmaOrange, brightDivineGold, crackIntensity);
      fissureColor = mix(fissureColor, whiteHotCore, pow(crackIntensity, 2.5));

      if (cataclysm > 0.0) {
        // High-voltage lightning arcs surging through the widened Voronoi cells
        float lightningArc = step(0.62, sin(vPrimary.z * 32.0 + uTime * 22.0)) * cataclysm;
        fissureColor = mix(fissureColor, lightningCyan, lightningArc * 0.72);
        fissureColor += whiteHotCore * cataclysm * 0.55;
      }

      // Apply glowing cracks & heated magma halo onto the metallic sky dome
      skyColor += deepMagmaOrange * crackHalo * (0.85 + cataclysm * 1.1);
      skyColor = mix(skyColor, fissureColor * (1.5 + cataclysm * 1.2), crackIntensity);
    }

    gl_FragColor = vec4(skyColor, 0.96);
  }
`;function Ae(){let e=new _,t=new ne(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new c({uniforms:n,vertexShader:Oe,fragmentShader:ke,side:2,transparent:!0,depthWrite:!1,fog:!1}),i=new v(t,r);i.position.set(0,.2,.5),i.rotation.x=-1.42,i.renderOrder=0,e.add(i);let a=new x(.42,.14,3);a.rotateX(Math.PI/2);let o=new C({color:1976635,metalness:.88,roughness:.25,emissive:new b(16749824),emissiveIntensity:2.2,side:2,fog:!1}),s=new y(a,o,D);s.instanceMatrix.setUsage(S),s.visible=!1,s.frustumCulled=!1,s.renderOrder=4,e.add(s);let l=new b;for(let e=0;e<D;e++){let t=e%5;t===0?l.setHex(16765503):t===1?l.setHex(16733440):t===2?l.setHex(61695):l.setHex(3359061),s.setColorAt(e,l)}s.instanceColor&&(s.instanceColor.needsUpdate=!0);let u=w(D,9.2),d=!1,f=0,p=new de,m=e=>{for(let t=0;t<D;t++){let n=T(u,t,e,E);p.position.set(n.x,n.y,n.z),p.rotation.set(n.rx,n.ry,n.rz),p.scale.setScalar(n.scale),p.updateMatrix(),s.setMatrixAt(t,p.matrix)}s.instanceMatrix.needsUpdate=!0},h=()=>{u=w(D,9.2),d=!0,f=0,i.visible=!1,s.visible=!0,m(0)};return{group:e,domeMesh:i,shatterInstancedMesh:s,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!d&&h(),d&&(f+=t,m(f),f>=2.4&&(s.visible=!1))},triggerSkyShatter:h,resetSkyDome:()=>{d=!1,f=0,i.visible=!0,s.visible=!1,n.uCrackProgress.value=0},isShattered:()=>d,getFragmentCount:()=>D,dispose:()=>{t.dispose(),r.dispose(),a.dispose(),o.dispose(),s.dispose()}}}var k=De(),A=24,je=8,Me=.35,Ne=.15,j=.003,Pe={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Fe={thunder:{glow:`#00F0FF`,light:`#38BDF8`,spark:`#E0F2FE`},fire:{glow:`#FF5500`,light:`#FB923C`,spark:`#FED7AA`},gravity:{glow:`#A855F7`,light:`#C084FC`,spark:`#F3E8FF`},mystic:{glow:`#10B981`,light:`#34D399`,spark:`#D1FAE5`}},M={hero:{gold:`#FFD700`,rim:`#F59E0B`,glow:`#00F0FF`,gem:`#00F0FF`,text:`#FFFFFF`,bg1:`rgba(12, 18, 36, 0.96)`,bg2:`rgba(4, 7, 16, 0.98)`},thunder:{gold:`#7DD3FC`,rim:`#00F0FF`,glow:`#00F0FF`,gem:`#38BDF8`,text:`#E0F2FE`,bg1:`rgba(8, 18, 36, 0.95)`,bg2:`rgba(3, 8, 20, 0.98)`},fire:{gold:`#FDE68A`,rim:`#FF7700`,glow:`#FF5500`,gem:`#FB923C`,text:`#FED7AA`,bg1:`rgba(28, 12, 8, 0.95)`,bg2:`rgba(12, 4, 3, 0.98)`},mystic:{gold:`#A7F3D0`,rim:`#10B981`,glow:`#10B981`,gem:`#34D399`,text:`#D1FAE5`,bg1:`rgba(6, 26, 18, 0.95)`,bg2:`rgba(2, 12, 8, 0.98)`},gravity:{gold:`#E9D5FF`,rim:`#A855F7`,glow:`#C084FC`,gem:`#C084FC`,text:`#F3E8FF`,bg1:`rgba(20, 10, 32, 0.95)`,bg2:`rgba(8, 4, 16, 0.98)`}},Ie=`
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
    vec3 col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.18, 0.85, elev));

    // Subtle cosmic aurora band across upper vault
    float aurora = sin(dir.x * 5.0 + uTime * 0.25) * cos(dir.z * 4.0 - uTime * 0.18);
    float auroraMask = smoothstep(0.05, 0.6, dir.y) * smoothstep(0.2, 0.9, aurora * 0.5 + 0.5);
    col += uCrackColor * auroraMask * (0.08 + uCrackProgress * 0.28 + uFlash * 0.22);

    // Crisp starfield
    vec3 starCell = floor(dir * 135.0);
    float starRand = hash31(starCell);
    if (starRand > 0.992 && dir.y > -0.05) {
      float twinkle = 0.55 + 0.45 * sin(uTime * 3.5 + starRand * 120.0);
      float revealBoost = 0.75 + uCrackProgress * 1.1;
      col += vec3(0.88, 0.94, 1.0) * twinkle * revealBoost;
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

    float fadeIn = smoothstep(0.0, 0.06, life);
    float fadeOut = 1.0 - smoothstep(0.35, 1.0, life);
    vAlpha = fadeIn * fadeOut;
    vColor = aColor;

    float dist = max(1.5, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (5.2 / dist) * (0.42 + 0.58 * fadeOut), 2.0, 44.0);
  }
`,ze=`
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * 11.0);
    float halo = smoothstep(0.5, 0.08, d);
    vec3 col = mix(vColor, vec3(1.0, 0.98, 0.9), core * 0.75);
    float alpha = clamp(vAlpha * (core * 1.2 + halo * 0.55), 0.0, 1.0);
    if (alpha <= 0.015) discard;

    gl_FragColor = vec4(col * (1.1 + core * 0.6), alpha);
  }
`;function Be(){let e=[],t=[-1.22,-.96,-.7,-.44,.44,.7,.96,1.22];for(let n=0;n<8;n++){let r=t[n],i=Math.sin(r)*4.6,a=-1.6-Math.cos(r)*2.4;e.push({id:n,x:i,y:.08,z:a,scale:.95,facing:i<0?1:-1,speed:.95+n%4*.08,phase:n*.17%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][n%4]})}let n=[-1.42,-1.24,-1.06,-.88,-.68,-.48,.48,.68,.88,1.06,1.24,1.42];for(let t=0;t<12;t++){let r=n[t],i=Math.sin(r)*6.6,a=-4.2-Math.cos(r)*3.2;e.push({id:8+t,x:i,y:.75+t%2*.25,z:a,scale:.82,facing:i<0?1:-1,speed:.92+t%5*.07,phase:t*.23%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}let r=[-1.3,-.95,.95,1.3];for(let t=0;t<4;t++){let n=r[t],i=Math.sin(n)*7.4,a=-6.6-Math.cos(n)*2.6;e.push({id:20+t,x:i,y:1.95+(t===1||t===2?.2:0),z:a,scale:.72,facing:i<0?1:-1,speed:1+t%3*.06,phase:t*.31%1,isReal:!1,name:``,stance:[`Q`,`W`,`E`,`R`][t%4]})}return e}function Ve(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=Pe[i]||`thunder`,c=a?M.hero:M[s]||M.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(148, 163, 184, 0.4)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(148, 163, 184, 0.75)`,e.fillText(r,0,1),e.restore(),e.restore()}function He(e,t,n,r){let i=e.scale??1,a=e.w*i*r,o=e.h*i*r,s=new u(a,o);s.translate((.5-e.pivotX)*a,(e.pivotY-.5)*o,0);let c=e.x/t,l=(e.x+e.w)/t,d=1-e.y/n,f=1-(e.y+e.h)/n,p=s.attributes.uv;for(let e=0;e<p.count;e++){let t=p.getX(e),n=p.getY(e);p.setXY(e,c+t*(l-c),f+n*(d-f))}return p.needsUpdate=!0,s}function Ue(e){let t=new Set,r=new Set,i=new Set;e.traverse(e=>{let n=e;n.geometry&&t.add(n.geometry);let i=n.material;Array.isArray(i)?i.forEach(e=>r.add(e)):i&&r.add(i)}),r.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&i.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof n&&i.add(e.value)}),e.dispose()}),i.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function We(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var Ge=(0,O.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:n,gameState:x,playerName:w=``,onHeroStrikeAction:T,onPeerAutonomousDamage:E,className:D=``,equippedSkinId:De=`skin_default`,weaponTier:Oe=`weapon_tier_1`,autoForgeGolemActive:ke=!1,qualityTier:M,vaultId:Ge,onWebGLUnavailable:N},P){let Ke=(0,O.useRef)(null),qe=(0,O.useRef)(null),Je=(0,O.useRef)(null),Ye=(0,O.useMemo)(()=>M??Ce(),[M]),Xe=(0,O.useRef)(e),Ze=(0,O.useRef)(t),Qe=(0,O.useRef)(n),$e=(0,O.useRef)(x),et=(0,O.useRef)(w),tt=(0,O.useRef)(De),nt=(0,O.useRef)(Oe),rt=(0,O.useRef)(ke),it=(0,O.useRef)(Ge),F=(0,O.useRef)(Ye),at=(0,O.useRef)(T),I=(0,O.useRef)(E),ot=(0,O.useRef)(N);Xe.current=e,Ze.current=t,Qe.current=n,$e.current=x,et.current=w,tt.current=De,nt.current=Oe,rt.current=ke,it.current=Ge,F.current=Ye,at.current=T,I.current=E,ot.current=N;let st=(0,O.useRef)(null),ct=(0,O.useRef)(null),lt=(0,O.useRef)(null),ut=(0,O.useRef)(null),dt=(0,O.useRef)(null),ft=(0,O.useRef)(null),pt=(0,O.useRef)(null),mt=(0,O.useRef)(null),ht=(0,O.useRef)(null),gt=(0,O.useRef)(null),_t=(0,O.useRef)(0);(0,O.useImperativeHandle)(P,()=>({triggerHeroStrike:(e=!1)=>{st.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{ct.current?.(e,t)},triggerPeerWave:()=>{lt.current?.()},triggerRemotePeerStrike:e=>{ut.current?.(e)},updateRemotePeers:e=>{dt.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{ft.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{pt.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{mt.current?.(e)},reset:()=>{ht.current?.()}}),[]);let vt=(0,O.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&Ke.current){let n=Ke.current.getBoundingClientRect();gt.current?.(e-n.left,t-n.top)}($e.current===`playing`||$e.current===`title`)&&at.current?.(!1)},[]),yt=(0,O.useCallback)(e=>{_t.current=performance.now();let t=e.touches[0]||e.changedTouches[0];vt(t?.clientX,t?.clientY)},[vt]),bt=(0,O.useCallback)(e=>{performance.now()-_t.current<450||vt(e.clientX,e.clientY)},[vt]);return(0,O.useEffect)(()=>{let e=Ke.current,t=qe.current,n=Je.current;if(!e||!t||!n)return;if(!pe()){ot.current?.();return}let x=we[F.current],w;try{w=new ce({canvas:t,antialias:F.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{ot.current?.();return}let T=n.getContext(`2d`),E=!1,D=!1,Ce=0,De=e=>{e.preventDefault(),D=!0,ot.current?.()};t.addEventListener(`webglcontextlost`,De),w.outputColorSpace=a,w.toneMapping=4,w.toneMappingExposure=1.16;let O=`./`.endsWith(`/`)?`./`:`.//`,Oe=`./`.endsWith(`/`)?`./`:`.//`,ke=()=>{let e=it.current??Ee.find(e=>e.maxHp===Ze.current)?.id??1;return ve(e)},k=ke(),M=new i,Ge=new g(k.fogHex,.017);M.fog=Ge;let N=Math.max(320,e.clientWidth||window.innerWidth),P=Math.max(320,e.clientHeight||window.innerHeight),Ye=new l(0,1.35,11.2),at=new l(0,2.35,-2),I=new ue(36,N/P,.1,200);I.position.copy(Ye),I.lookAt(at);let _t=()=>{if(!e||D)return;N=Math.max(320,e.clientWidth||window.innerWidth),P=Math.max(320,e.clientHeight||window.innerHeight);let t=we[F.current].maxDpr,r=Math.min(t,window.devicePixelRatio||1);w.setPixelRatio(r),w.setSize(N,P,!1),I.aspect=N/P,I.updateProjectionMatrix(),(n.width!==Math.floor(N*r)||n.height!==Math.floor(P*r))&&(n.width=Math.floor(N*r),n.height=Math.floor(P*r))};_t();let vt=new ResizeObserver(_t);vt.observe(e);let yt=new te,bt=[],L=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=yt.load(`${O}${r}`,e=>{E||n?.(e)});return i.colorSpace=t?a:``,i.anisotropy=F.current===`high`?4:1,bt.push(i),i},xt={uTime:{value:0},uPrimaryColor:{value:new b(k.skyPrimaryHex)},uSecondaryColor:{value:new b(k.skySecondaryHex)},uCrackColor:{value:new b(k.crackHex)},uCrackProgress:{value:0},uFlash:{value:0}},St=new ne(58,48,32),Ct=new c({uniforms:xt,vertexShader:Ie,fragmentShader:Le,side:1,depthWrite:!1,fog:!1}),wt=new v(St,Ct);wt.renderOrder=-4,M.add(wt);let R=Ae();R.group.position.set(0,1.2,-9.5),R.group.scale.setScalar(1.55),R.domeMesh.renderOrder=-2,M.add(R.group);let Tt=new oe(2635864,592916,.7);M.add(Tt);let Et=new re(k.directionalHex,1.55);Et.position.set(1.5,9.5,4.5),M.add(Et);let Dt=new r(16739108,3.4,15,1.5);Dt.position.set(-2.05,1.1,.85),M.add(Dt);let Ot=new r(61695,.45,13,1.4);Ot.position.set(.48,.95,1.05),M.add(Ot);let kt=new u(36,18),At=L(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&Mt.scale.set(1,36*(t.height/t.width)/18,1)}),jt=new C({map:At,transparent:!0,alphaTest:.05,roughness:.92,metalness:.08,depthWrite:!1}),Mt=new v(kt,jt);Mt.position.set(0,2.25,-18),Mt.renderOrder=1,M.add(Mt);let Nt=new u(22,12.28),Pt=L(`assets/art/grand_amphitheater_terraces.webp`,!0),Ft=new C({map:Pt,transparent:!0,alphaTest:.05,roughness:.85,metalness:.12}),It=new v(Nt,Ft);It.position.set(0,1.15,-8),It.renderOrder=2,M.add(It);let Lt=new _;Lt.position.set(0,0,0),M.add(Lt);let Rt=new u(4.8,2.4),zt=L(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&Vt.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),Bt=new C({map:zt,transparent:!0,alphaTest:.05,roughness:.72,metalness:.2}),Vt=new v(Rt,Bt);Vt.position.set(0,-.58,-.06),Vt.rotation.x=-.14,Vt.renderOrder=3,Lt.add(Vt);let Ht=new d(.45,.92,48),Ut=new f({color:61695,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),Wt=new v(Ht,Ut);Wt.position.set(.08,.02,.25),Wt.rotation.x=-Math.PI*.44,Wt.renderOrder=4,Lt.add(Wt);let Gt=new u(1.15,1.35),Kt=L(`assets/art/props/prop_furnace_bronze_brazier.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&Jt.scale.set(1,1.15*(t.height/t.width)/1.35,1)}),qt=new C({map:Kt,transparent:!0,alphaTest:.05,roughness:.48,metalness:.55}),Jt=new v(Gt,qt);Jt.position.set(-2.05,.48,.12),Jt.renderOrder=5,M.add(Jt);let Yt={lightning:L(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:L(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:L(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},Xt=new u(.95,1.25),Zt=new C({map:Yt.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),Qt=new v(Xt,Zt);Qt.position.set(.46,.48,.26),Qt.renderOrder=8,M.add(Qt);let $t=Be(),z=new Float32Array(A).fill(-1),en=new Map,tn=null,nn=L(`assets/art/atlases/forge_actors_atlas.webp`,!0),rn=x.enableNormalMaps?L(`assets/art/atlases/forge_actors_atlas_n.webp`,!1):null,an=new u(1.15,.96);an.translate(0,.46,0);let on=new Float32Array(96),sn=new Float32Array(A).fill(1),cn=new Float32Array(A).fill(0),ln=new ie(on,4);ln.setUsage(S);let un=new ie(sn,1);un.setUsage(S);let dn=new ie(cn,1);dn.setUsage(S),an.setAttribute(`aUvRect`,ln),an.setAttribute(`aFacing`,un),an.setAttribute(`aAlpha`,dn);let fn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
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
            diffuseColor.a *= vPeerAlpha;`)}},pn=x.enableNormalMaps?new C({map:nn,normalMap:rn,normalScale:new s(1,1),transparent:!0,alphaTest:.05,roughness:.62,metalness:.22,side:2}):new f({map:nn,transparent:!0,alphaTest:.05,side:2});fn(pn);let B=new y(an,pn,A);B.instanceMatrix.setUsage(S),B.frustumCulled=!1,B.renderOrder=7;let V=new de;V.scale.set(0,0,0),V.updateMatrix();for(let e=0;e<A;e++)B.setMatrixAt(e,V.matrix);B.instanceMatrix.needsUpdate=!0,M.add(B),(async()=>{try{let e=await fetch(`${O}assets/art/atlases/forge_actors_atlas.json`);if(!e.ok||E)return;let t=await e.json();!E&&t?.frames&&(tn=t)}catch{}})();let mn=new _;mn.position.set(-.34,.04,.3),M.add(mn);let H={manifest:null,material:null,torsoGroup:null,backCapeGroup:null,headGroup:null,hammerArmGroup:null,weaponSocketGroup:null,weapons:{},ready:!1};(async()=>{try{let e=await fetch(`${O}assets/art/skins/skin_default/cutout_manifest.json`);if(!e.ok||E)return;let t=await e.json();if(E||!t?.regions)return;let n=t.atlas||`cutout_atlas.webp`,r=t.normalMap||`cutout_normal.webp`,i=L(`assets/art/skins/skin_default/${n}`,!0),a=x.enableNormalMaps?L(`assets/art/skins/skin_default/${r}`,!1):null,o=x.enableNormalMaps?new C({map:i,normalMap:a,normalScale:new s(1.15,1.15),transparent:!0,alphaTest:.05,roughness:.52,metalness:.25,side:2}):new f({map:i,transparent:!0,alphaTest:.05,side:2}),c=t.width||1024,l=t.height||1024,u=t.regions,d=new _;mn.add(d);let p=(e,t)=>{let n=He(e,c,l,j),r=new v(n,o);return r.renderOrder=10+t,r};if(u.shadow){let e=p(u.shadow,0);e.position.set(u.shadow.offsetX*j,-u.shadow.offsetY*j,-.01),d.add(e)}let m=new _;d.add(m);let h=new _;if(u.back_cape&&(h.position.set(u.back_cape.offsetX*j,-u.back_cape.offsetY*j,.008),h.add(p(u.back_cape,1)),m.add(h)),u.torso){let e=p(u.torso,2);e.position.set(u.torso.offsetX*j,-u.torso.offsetY*j,.016),m.add(e)}let g=new _;u.head&&(g.position.set(u.head.offsetX*j,-u.head.offsetY*j,.024),g.add(p(u.head,3)),m.add(g));let y=new _,ee=new _;if(u.hammer_arm){y.position.set(u.hammer_arm.offsetX*j,-u.hammer_arm.offsetY*j,.032),y.add(p(u.hammer_arm,4));let e=(u.hammer_arm.weaponSocket?.offsetX??145.2)*j,t=-(u.hammer_arm.weaponSocket?.offsetY??137.4)*j;ee.position.set(e,t,.008),y.add(ee),[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=u[e];if(t){let n=p(t,5);n.visible=e===nt.current,ee.add(n),H.weapons[e]=n}}),m.add(y)}H.manifest=t,H.material=o,H.torsoGroup=m,H.backCapeGroup=h,H.headGroup=g,H.hammerArmGroup=y,H.weaponSocketGroup=ee,H.ready=!0}catch{}})();let hn=new Map,gn=new u(1.584,2.112);gn.translate(0,.8799999999999999,0);let _n=L(me.skin_default.spritesheetPath,!0);_n.repeat.set(1/6,1),hn.set(`skin_default`,_n);let vn=new C({map:_n,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),yn=new v(gn,vn);yn.position.set(0,.04,.02),yn.renderOrder=12,yn.visible=!1,mn.add(yn);let bn=e=>{let t=hn.get(e);if(t)return t;let n=me[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261105_v3`,r=n.startsWith(`/`)?n.slice(1):n,i=yt.load(`${Oe}${r}`);return i.colorSpace=a,i.repeat.set(1/6,1),i.wrapS=p,i.wrapT=p,hn.set(e,i),bt.push(i),i},U=new _;U.position.set(1.28,.85,.42),U.visible=rt.current,M.add(U);let xn=new m(.18,0),Sn=new C({color:3718648,emissive:165063,emissiveIntensity:1.8,metalness:.75,roughness:.2}),Cn=new v(xn,Sn);U.add(Cn);let wn=new o(.28,.018,8,32),Tn=new f({color:16498468,transparent:!0,opacity:.85,blending:2,depthWrite:!1}),En=new v(wn,Tn);U.add(En);let Dn=new _,On=new h(.014,.014,.34,8);On.translate(0,.17,0);let kn=new f({color:16498468}),An=new v(On,kn),jn=new ae(.16,.09,.09),Mn=new C({color:14742270,emissive:3718648,emissiveIntensity:1.4}),Nn=new v(jn,Mn);Nn.position.set(0,.34,0),Dn.add(An,Nn),Dn.position.set(-.14,.02,.05),U.add(Dn);let W=be(x.sparkCount),Pn=new ee,Fn=new se(W.positions,3),In=new se(W.velocities,3),Ln=new se(W.lifetimes,2),Rn=new se(W.colors,3),zn=new se(W.sizes,1);Fn.setUsage(S),In.setUsage(S),Ln.setUsage(S),Rn.setUsage(S),zn.setUsage(S),Pn.setAttribute(`position`,Fn),Pn.setAttribute(`aVelocity`,In),Pn.setAttribute(`aLifetime`,Ln),Pn.setAttribute(`aColor`,Rn),Pn.setAttribute(`aSize`,zn);let Bn={uTime:{value:0},uGravity:{value:ye},uPixelRatio:{value:Math.min(x.maxDpr,window.devicePixelRatio||1)}},Vn=new c({uniforms:Bn,vertexShader:Re,fragmentShader:ze,transparent:!0,depthWrite:!1,blending:2}),Hn=new le(Pn,Vn);Hn.frustumCulled=!1,Hn.renderOrder=16,M.add(Hn);let Un=new h(.06,.14,1,10,1,!0),Wn=new h(.24,.42,1,8,6,!0),Gn=new l(0,1,0),Kn=[];for(let e=0;e<je;e++){let e=new _;e.visible=!1;let t=new f({color:15138559,transparent:!0,opacity:.95,blending:2,depthWrite:!1,side:2}),n=new f({color:61695,wireframe:!0,transparent:!0,opacity:.72,blending:2,depthWrite:!1}),r=new v(Un,t),i=new v(Wn,n);e.add(r,i),e.renderOrder=15,M.add(e),Kn.push({group:e,coreMat:t,outerMat:n,active:!1,ageSec:0,durationSec:Me})}let qn=0,Jn=(e,t,n,r=1)=>{let i=Kn[qn];qn=(qn+1)%je;let a=new l().subVectors(t,e),o=Math.max(.5,a.length()),s=new l().addVectors(e,t).multiplyScalar(.5);i.group.position.copy(s),i.group.quaternion.setFromUnitVectors(Gn,a.normalize()),i.group.scale.set(r,o,r),i.coreMat.color.set(`#FFFFFF`),i.outerMat.color.set(n),i.active=!0,i.ageSec=0,i.durationSec=Me,i.group.visible=!0},Yn=new Image,Xn=!1;Yn.onload=()=>{Xn=!0},Yn.src=`${O}assets/art/ui/badge_hoang_kim.webp`;let Zn=new Image,Qn=!1;Zn.onload=()=>{Qn=!0},Zn.src=`${O}assets/art/ui/badge_bao_kich.webp`;let G=[],$n=[],er=[],tr=1,nr=(e,t)=>{let n=e.clone().project(I);return n.z>1?!1:(t.x=(n.x*.5+.5)*N,t.y=(-n.y*.5+.5)*P,!0)},K=0,q=-1,rr=!1,J=-1,Y=0,X=0,Z=0,ir=`#00F0FF`,Q=0,ar=0,or=0,sr=0,cr=0,lr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,N)-.5)*2,i=((t.clientY-n.top)/Math.max(1,P)-.5)*2;ar=Math.max(-1,Math.min(1,r)),or=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,lr);let $=new l(.46,.52,.28),ur=new l(0,7.6,-8.5),dr=new l(-.32,2.38,.3),fr=(e,t,n,r)=>{if(W.count<=0)return;let i=xe(W,{origin:e,quality:t,currentTime:K,customCount:r});if(i.count<=0)return;let a=n??$;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%W.count*3;W.positions[t]+=a.x,W.positions[t+1]+=a.y-.37,W.positions[t+2]+=a.z}We(Fn,i.startIndex,i.count,W.count),We(In,i.startIndex,i.count,W.count),We(Ln,i.startIndex,i.count,W.count),We(Rn,i.startIndex,i.count,W.count),We(zn,i.startIndex,i.count,W.count)},pr=e=>Fe[Pe[e]||`thunder`]||Fe.thunder;gt.current=(e,t)=>{let n=pr(Qe.current);er.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),_e.playStrike()},st.current=(e=!1)=>{let t=pr(Qe.current),n=!!e;q=0,rr=n,Y=Math.max(Y,n?.38:.16),X=Math.max(X,n?.85:.25),Z=Ne,ir=t.glow,Q=n?1.4:.75,fr(`SELF`,n?`PERFECT`:`GREAT`,$);let r=ur.clone().add(new l((Math.random()-.5)*2.2,(Math.random()-.5)*.8,0));if(Jn($,r,t.glow,n?1.35:.85),n){let e=ur.clone().add(new l((Math.random()-.5)*3.4,.4,0));Jn($,e,t.light,1.05)}let i={x:N*.5,y:P*.65};nr($,i),$n.push({x:i.x,y:i.y,radius:12,maxRadius:n?98:74,alpha:1,color:t.light})},ct.current=(e=4,t=1.6)=>{let n=pr(Qe.current);Y=Math.max(Y,.44),X=1,Z=Ne,ir=`#00F0FF`,Q=1.6,fr(`SELF`,`PERFECT`,$,Math.min(220,W.count));let r=Math.min(5,Math.max(1,e));for(let e=0;e<r;e++){let r=$.clone().add(new l((Math.random()-.5)*1.4,0,(Math.random()-.5)*.5)),i=ur.clone().add(new l((Math.random()-.5)*5,(Math.random()-.5)*1.5,0));Jn(r,i,e%2==0?`#00F0FF`:n.glow,Math.min(1.6,t*.75))}},lt.current=()=>{let e=!1;$t.forEach((t,n)=>{if(!t.isReal)return;e=!0,z[n]=0;let r=pr(t.stance),i=new l(t.x,t.y+.35,t.z);fr(`PEER`,`GREAT`,i,24),Jn(i,ur.clone().add(new l(t.x*.45,0,0)),r.glow,.7)}),e&&(Y=Math.max(Y,.22),Q=Math.max(Q,.85))},dt.current=e=>{en.clear();for(let t of e){let e=(Math.floor(t.slotIndex)%A+A)%A;en.set(e,t)}$t.forEach((e,t)=>{let n=en.get(t);n?(e.isReal=!0,e.name=`★ ${n.name}`,e.stance=n.stance):(e.isReal=!1,e.name=``)})},ut.current=e=>{let t=(Math.floor(e.slotIndex)%A+A)%A;z[t]=0;let n=$t[t],r=pr(e.stance),i=new l(n.x+n.facing*.22,n.y+.35,n.z);fr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,i,20),Jn(i,ur.clone().add(new l(n.x*.4,0,0)),r.glow,.65)},ft.current=(e,t,n,r,i,a)=>{let o={x:N*.5,y:P*.65};nr($,o);let s=t===`GLANCING`,c=s?`#F87171`:r?`#FFD700`:`#F8FAFC`,l=s?`#EF4444`:r?`#F59E0B`:`rgba(255, 255, 255, 0.4)`,u=r?1.3:s?.92:1.05,d;r?d=`⚡ BẠO KÍCH x${n}`:s&&(d=`DỘI BÚA`);let f=Math.random()>.5?1:-1;G.push({id:tr++,kind:`damage`,valueText:`-${e}`,badgeText:d,isGolden:i,isCrit:r,x:o.x+f*(28+Math.random()*38),y:o.y-24-Math.random()*14,vx:f*(58+Math.random()*68),vy:-125-Math.random()*35,color:c,glowColor:l,ageSec:0,durationSec:1.15,scale:u})},pt.current=(e,t,n,r,i)=>{G.push({id:tr++,kind:`skill`,valueText:e,badgeText:t,x:N*.5,y:Math.max(80,P*.28),vx:0,vy:-18,color:n,glowColor:r,ageSec:0,durationSec:1.8,scale:i?1.15:1})},mt.current=e=>{J=0,Z=Math.max(Z,Ne*.75),ir=`#38BDF8`,fr(`PEER`,`GREAT`,$,22);let t={x:N*.55,y:P*.65};nr($,t),$n.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#38BDF8`}),e>0&&G.length<22&&G.push({id:tr++,kind:`damage`,valueText:`-${Math.round(e)}`,badgeText:`🤖 KHÔI LỖI`,isGolden:!1,isCrit:!1,x:t.x+(Math.random()-.5)*18,y:t.y-18,vx:25+Math.random()*25,vy:-85-Math.random()*20,color:`#38BDF8`,glowColor:`#0284C7`,ageSec:0,durationSec:.85,scale:.78})},ht.current=()=>{q=-1,rr=!1,J=-1,Y=0,X=0,Z=0,Q=0,G.length=0,$n.length=0,er.length=0,R.resetSkyDome();for(let e of Kn)e.active=!1,e.group.visible=!1;for(let e=0;e<W.count;e++)W.lifetimes[e*2]=-100;Ln.needsUpdate=!0};let mr=performance.now(),hr=F.current,gr=new b,_r=new b,vr=new b,yr={x:0,y:0},br=new l,xr=e=>{if(E||D)return;F.current!==hr&&(hr=F.current,_t());let t=Math.min(.05,Math.max(.001,(e-mr)/1e3));if(mr=e,$e.current===`paused`){Ce=requestAnimationFrame(xr);return}let n=t;K+=n;let r=we[F.current],i=Qe.current,a=fe[i]||fe.Q,o=ke(),s=Math.max(1,Ze.current),c=Math.max(0,Math.min(1,1-Xe.current/s));_r.set(o.fogHex),Ge.color.lerp(_r,.08),xt.uTime.value=K,xt.uPrimaryColor.value.lerp(vr.set(o.skyPrimaryHex),.08),xt.uSecondaryColor.value.lerp(vr.set(o.skySecondaryHex),.08),xt.uCrackColor.value.lerp(vr.set(o.crackHex),.08),xt.uCrackProgress.value=c,xt.uFlash.value=Q,c<.95&&R.isShattered()&&R.resetSkyDome(),R.update(K,n,c),sr+=(ar-sr)*.06,cr+=(or-cr)*.06,Y=Math.max(0,Y-n*1.9),X=Math.max(0,X-n*3.8),Q=Math.max(0,Q-n*4.5);let l=Y>.002?(Math.random()-.5)*Y:0,u=Y>.002?(Math.random()-.5)*Y:0;I.position.set(Ye.x+sr*.45+l,Ye.y-cr*.22+u,Ye.z-X*.55),I.lookAt(at.x+sr*.14,at.y-cr*.08,at.z);let d=36-X*2.4;if(Math.abs(I.fov-d)>.02&&(I.fov=d,I.updateProjectionMatrix()),gr.set(o.directionalHex).lerp(vr.set(a.rimHex),.35),Et.color.lerp(gr,.1),Et.intensity=1.45+Q*.85,Dt.intensity=3.2+Math.sin(K*9.3)*.45+Math.sin(K*21.7)*.25,Z>0){Z=Math.max(0,Z-n);let e=Z/Ne;Ot.color.set(ir),Ot.intensity=.45+(rr?15:9.5)*e}else Ot.color.lerp(vr.set(a.rimHex),.15),Ot.intensity=.45+Math.sin(K*3.5)*.12;let f=i===`W`?Yt.fire:i===`E`?Yt.mountain:Yt.lightning;Zt.map!==f&&(Zt.map=f,Zt.needsUpdate=!0),Ut.color.set(a.rimHex),Ut.opacity=.28+Math.sin(K*3.2)*.1+Q*.35,q>=0&&(q+=n,q>.42&&(q=-1));let p=tt.current||`skin_default`,m=p===`skin_default`&&H.ready;if(H.torsoGroup&&(H.torsoGroup.parent.visible=m),yn.visible=!m,m&&H.manifest){let e=he({timeSec:K,strikeTimerSec:q,strikeDurationSec:Te,isCrit:rr,stance:i}),t=H.manifest.regions;H.torsoGroup&&(H.torsoGroup.position.y=-e.torsoOffsetY*j,H.torsoGroup.scale.set(e.scaleX,e.scaleY,1)),H.backCapeGroup&&t.back_cape&&(H.backCapeGroup.rotation.z=-e.capeAngleRad),H.headGroup&&t.head&&(H.headGroup.position.y=-(t.head.offsetY+(e.headOffsetY-e.torsoOffsetY))*j,H.headGroup.rotation.z=-e.headAngleRad),H.hammerArmGroup&&(H.hammerArmGroup.rotation.z=-e.armAngleRad),H.weaponSocketGroup&&(H.weaponSocketGroup.rotation.z=-e.weaponAngleRad);let n=nt.current;[`weapon_tier_1`,`weapon_tier_2`,`weapon_tier_3`].forEach(e=>{let t=H.weapons[e];t&&(t.visible=e===n)}),H.material instanceof C&&(r.enableRimGlow&&(e.phase===`IMPACT`||e.isHitstop)?(H.material.emissive.set(a.rimHex),H.material.emissiveIntensity=Math.min(.85,e.rimIntensity*.35)):H.material.emissiveIntensity=0)}else{let e=bn(p);vn.map!==e&&(vn.map=e,vn.needsUpdate=!0);let t=0;if(q>=0){let e=Math.min(1,q/Te);t=e<.18?1:e<.38?2:e<.62?3:e<.82?4:5}e.offset.set(t/6,0)}let h=rt.current;if(U.visible=h,J>=0&&(J+=n,J>.35&&(J=-1)),h){U.position.y=.85+Math.sin(K*3.8)*.08,Cn.rotation.y=K*1.4,En.rotation.x=K*1.8,En.rotation.y=K*1.1;let e=J>=0?Math.min(1,J/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(K*3)*.08;Dn.rotation.z=t,Sn.emissiveIntensity=e>=0?3.2:1.6}if(tn){let e=!1,t=!1;for(let r=0;r<A;r++){let i=$t[r];if(z[r]>=0&&(z[r]+=n,z[r]>.45&&(z[r]=-1)),!i.isReal){cn[r]!==0&&(cn[r]=0,V.position.set(0,-100,0),V.scale.set(0,0,0),V.updateMatrix(),B.setMatrixAt(r,V.matrix),e=!0,t=!0);continue}let a=0;if(z[r]>=0){let e=Math.min(1,z[r]/.45);a=Math.min(5,Math.floor(e*6))}else{let e=1.15/i.speed,t=(K+i.phase*10)%e/e;a=t<.25?0:t<.45?1:t<.62?2:t<.78?3:t<.9?4:5}let o=ge(tn,Se(a));if(o){let n=r*4;on[n]=o.u0,on[n+1]=o.v0,on[n+2]=o.u1,on[n+3]=o.v1,sn[r]=i.facing,cn[r]=1;let a=o.w/Math.max(1,o.h);V.position.set(i.x,i.y,i.z),V.scale.set(i.scale*a,i.scale,1),V.updateMatrix(),B.setMatrixAt(r,V.matrix),e=!0,t=!0}}e&&(B.instanceMatrix.needsUpdate=!0),t&&(ln.needsUpdate=!0,un.needsUpdate=!0,dn.needsUpdate=!0)}Bn.uTime.value=K,Bn.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1);for(let e=0;e<je;e++){let t=Kn[e];if(!t.active)continue;if(t.ageSec+=n,t.ageSec>=t.durationSec){t.active=!1,t.group.visible=!1;continue}let r=(1-t.ageSec/t.durationSec)**1.5;t.coreMat.opacity=.95*r,t.outerMat.opacity=.72*r,t.group.rotation.y+=n*14}if(w.render(M,I),T){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);if(T.save(),T.setTransform(e,0,0,e,0,0),T.clearRect(0,0,N,P),nr(dr,yr)){let e=et.current.trim()||`Thợ Rèn Chính`;Ve(T,yr.x,yr.y,`${e} · [${a.nameVn}]`,i,!0,!0)}for(let e=0;e<A;e++){let t=$t[e];t.isReal&&t.name&&(br.set(t.x,t.y+1.15*t.scale,t.z),nr(br,yr)&&Ve(T,yr.x,yr.y,t.name,t.stance,!1,!0))}for(let e=$n.length-1;e>=0;e--){let t=$n[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?$n.splice(e,1):(T.save(),T.globalCompositeOperation=`lighter`,T.globalAlpha=Math.max(0,t.alpha),T.strokeStyle=t.color,T.lineWidth=3.2*t.alpha,T.beginPath(),T.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),T.stroke(),T.restore())}for(let e=er.length-1;e>=0;e--){let t=er[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?er.splice(e,1):(T.save(),T.globalCompositeOperation=`lighter`,T.globalAlpha=Math.max(0,t.alpha),T.strokeStyle=t.color,T.lineWidth=2.4,T.beginPath(),T.arc(t.x,t.y,t.radius,0,Math.PI*2),T.stroke(),T.restore())}for(let e=G.length-1;e>=0;e--){let t=G[e];if(t.ageSec+=n,t.ageSec>=t.durationSec){G.splice(e,1);continue}t.x+=t.vx*n,t.y+=t.vy*n,t.kind===`damage`&&(t.vy+=290*n);let r=t.ageSec/t.durationSec,i=r<.65?1:Math.max(0,1-(r-.65)/.35),a=t.scale;if(r<.12)a=t.scale*(.6+r/.12*.75);else if(r<.24){let e=(r-.12)/.12;a=t.scale*(1.35-e*.35)}if(T.save(),T.translate(t.x,t.y),T.scale(a,a),T.globalAlpha=Math.max(0,Math.min(1,i)),T.textAlign=`center`,T.textBaseline=`middle`,t.kind===`damage`){if(t.isGolden&&Xn){let e=76*(Yn.height/Math.max(1,Yn.width));T.drawImage(Yn,-38,-e-6,76,e)}else if(t.isCrit&&Qn){let e=70*(Zn.height/Math.max(1,Zn.width));T.drawImage(Zn,-35,-e-6,70,e)}else if(t.badgeText){T.font=`700 11px "Saira", sans-serif`;let e=T.measureText(t.badgeText).width+14;T.fillStyle=`rgba(6, 9, 18, 0.88)`,T.strokeStyle=t.color,T.lineWidth=1,T.beginPath(),T.roundRect(-e*.5,-29,e,17,8),T.fill(),T.stroke(),T.fillStyle=t.color,T.fillText(t.badgeText,0,-20)}T.font=`900 29px "Saira", sans-serif`,T.lineWidth=4.5,T.strokeStyle=`#050811`,T.strokeText(t.valueText,0,4),T.fillStyle=t.color,T.fillText(t.valueText,0,4)}else T.font=`900 20px "Playfair Display", serif`,T.lineWidth=4,T.strokeStyle=`#050811`,T.strokeText(t.valueText,0,0),T.fillStyle=t.color,T.fillText(t.valueText,0,0),t.badgeText&&(T.font=`700 12px "Saira", sans-serif`,T.lineWidth=3,T.strokeStyle=`#050811`,T.strokeText(t.badgeText,0,18),T.fillStyle=`#F8FAFC`,T.fillText(t.badgeText,0,18));T.restore()}T.restore()}Ce=requestAnimationFrame(xr)};return Ce=requestAnimationFrame(xr),()=>{E=!0,cancelAnimationFrame(Ce),vt.disconnect(),window.removeEventListener(`mousemove`,lr),t.removeEventListener(`webglcontextlost`,De),Yn.onload=null,Zn.onload=null,R.dispose(),Ue(M),bt.forEach(e=>e.dispose()),w.dispose()}},[]),(0,k.jsxs)(`div`,{ref:Ke,tabIndex:0,onTouchStart:yt,onClick:bt,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),at.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${D}`,children:[(0,k.jsx)(`canvas`,{ref:qe,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,onTouchStart:yt,onClick:bt,className:`block w-full h-full cursor-pointer outline-none`}),(0,k.jsx)(`canvas`,{ref:Je,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{Ge as CelestialForgeStage25D};