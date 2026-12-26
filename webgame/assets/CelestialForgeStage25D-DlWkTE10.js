import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{R as t}from"./vendor-icons-BVdvt9xj.js";import{A as n,C as r,D as i,E as a,O as o,S as s,T as c,_ as l,a as u,b as d,c as f,d as p,f as m,g as h,h as g,i as _,j as v,k as y,l as b,m as x,n as ee,o as S,p as te,r as ne,s as re,t as ie,u as ae,v as oe,w as se,x as C,y as ce}from"./vendor-three-frMC1-HR.js";import{B as w,D as le,T,U as ue,h as de,ht as fe,o as pe,s as me,w as E}from"./rules-CgmGY5JR.js";import{a as he,c as ge,d as _e,l as ve,o as ye,s as D,u as be}from"./modularCutout-D4T0HeJw.js";import{t as O}from"./vendor-react-CPIi2DHE.js";var k=e(t(),1),xe={normal:[24,`#ece5d8`,.83],great:[28,`#f0cf88`,.9],perfect:[38,`#f7d98c`,1.16],crit:[42,`#ff7355`,1.16],double:[46,`#ff7355`,1.28],glance:[21,`#a88a7a`,.58],auto:[20,`#c8a25a`,.72]},A=`#0d0b09`,Se=new Intl.NumberFormat(`vi-VN`),j=e=>Math.max(0,Math.min(1,e));function Ce(e,t,n,r,i){let a=i<1280,o=Math.min(i-24,a?364:296),s=a?41:65,c=r?`#c8a25a`:`#da5f4b`;e.translate(-o,0);let l=e.createLinearGradient(0,0,o,0);l.addColorStop(0,`rgba(13,11,9,0.68)`),l.addColorStop(.18,A),l.addColorStop(1,`#1c1814`),e.fillStyle=l,e.beginPath(),e.moveTo(12,0);for(let[t,n]of[[o,0],[o,s],[1,s],[17,s-7],[4,s-4],[13,s*.45],[0,s*.7],[18,5],[7,8]])e.lineTo(t,n);e.fill(),e.fillStyle=c,e.fillRect(19,0,o-19,1),e.fillRect(9,s-1,o-9,1),e.fillRect(o-4,0,4,s),e.textAlign=`right`,e.textBaseline=`middle`,e.font=`bold ${a?15:19}px "Playfair Display", Georgia, serif`,e.fillStyle=r?`#f7d98c`:`#ff987d`,e.fillText(t,o-14,s*.34,o-42),e.font=`${a?10:11}px Consolas, monospace`,e.fillStyle=`#ece5d8`,e.fillText(n,o-14,s*.76,o-39)}function we(e,t,n,r){let{tier:i,age:a,amount:o,factor:s}=t,[c,l,u]=xe[i],d=i===`crit`||i===`double`,f=d||i===`perfect`,p=f?.42:i===`great`?.22:.07,m=j(a/(f?.11:.07)),h=j((a-.11)/.24),g=.5+m*(.5+p*(1-h)**2*Math.cos(h*5)),_=r?Math.min(g,1.18)*(f?.74:.9):g;e.scale(_,_),e.globalAlpha=j((u-a)/.26),e.lineJoin=`round`,e.textAlign=`center`,e.textBaseline=`middle`,e.font=`900 ${c}px Georgia, serif`;let v=Math.min(f?129:107,e.measureText(o).width);if(f){e.save(),e.globalAlpha*=j(1-a/.48),d&&e.rotate(-.44),e.fillStyle=l,e.beginPath(),e.moveTo(-84,4),e.lineTo(26,d?-8:1),e.lineTo(90,-2),e.lineTo(8,d?8:4),e.fill(),e.restore();let t=e.createLinearGradient(0,-c*.43,0,c*.4);t.addColorStop(0,d?`#ff7355`:`#fff6d4`),t.addColorStop(.53,d?`#ff985c`:l),t.addColorStop(1,d?`#f7d98c`:`#c58b38`),e.fillStyle=t,e.lineWidth=7,e.strokeStyle=`#8a6c34`,e.strokeText(o,0,0,v),n.naturalWidth&&e.drawImage(n,-60,-c/2-39,120,40)}else e.fillStyle=l;e.strokeStyle=A,e.lineWidth=f?5:3,e.strokeText(o,0,0,v),e.fillText(o,0,0,v);let y=d?s:i===`glance`?`DỘI BÚA`:i===`auto`?`KHÔI LỖI`:``;if(y){e.font=`bold 12px Consolas, monospace`;let t=e.measureText(y).width/2+6;e.translate(0,c/2+10),e.fillStyle=A,e.lineWidth=1,e.strokeStyle=l,e.beginPath(),e.roundRect(-t,-10,t*2,20,4),e.fill(),e.stroke(),e.fillStyle=d?`#f7d98c`:l,e.fillText(y,0,1)}}function Te(e){let t=new Image,n=new Image;t.src=e+`assets/art/ui/badge_hoang_kim.webp`,n.src=e+`assets/art/ui/badge_bao_kich.webp`;let r=[],i=-1,a;function o(e,t,n=1){e!==`auto`&&(i*=-1),r.unshift({tier:e,amount:Se.format(Math.round(t)),age:0,factor:`×`+Number(n.toFixed(2)),side:e===`auto`?0:i}),r.length>16&&r.pop()}let s=(e,t,n,r,i)=>{let a=i||t===`PERFECT`;o(t===`GLANCING`?`glance`:r?a?`double`:`crit`:a?`perfect`:t===`GREAT`?`great`:`normal`,e,n)},c=(e,t,n,r,i)=>{a={title:e.replace(/\.$/,``),detail:t,positive:i,age:0}};function l(e,i,o,s,c){let l=i<768,u=[1/0,1/0,1/0];for(let a=0;a<r.length;){let d=r[a],f=(d.age+=s)/xe[d.tier][2];if(f>=1){r.splice(a,1);continue}a++;let p=xe[d.tier][0]>=38,m=d.side===0,h=d.tier===`glance`?-36*f:(l?46:100)*(2*f-f*f),g=l?i*.316+10*f:Math.min(i*.276,194+82*f),_=m?i-(l?48:78):i/2+d.side*g,v=m?o*.84-26*f:o*(l?d.side>0?.69:.56:.62)-h;c&&d.side===1&&(v=Math.max(v,o*.68));let y=d.side+1,b=p?l?40:58:d.tier===`normal`||d.tier===`great`?19:33;v=Math.min(v,u[y]-b),m&&l&&v<o*.78||c&&d.side===1&&v<o*.65||v<(l?o*.44:205)+b||(u[y]=v-b-6,e.save(),e.translate(_,v),we(e,d,d.tier===`perfect`?t:n,l),e.restore())}if(a&&(a.age+=s)>2.1&&(a=void 0),a){let t=j(Math.min(a.age/.14,(2.1-a.age)/.36));e.save(),e.globalAlpha=t,e.translate(i-(l?12:22)+42*(1-t)**2,i<1280?156:146),Ce(e,a.title,a.detail,a.positive,i),e.restore()}let d=i<1280&&!!a;d!==e.canvas.hasAttribute(`data-announcing`)&&e.canvas.toggleAttribute(`data-announcing`,d)}return{spawn:s,announce:c,auto:e=>o(`auto`,e),draw:l,reset(){r.length=0,a=void 0,i=-1}}}var Ee={Q:{core:`#fff8e7`,glow:`#e3bc70`},W:{core:`#f59e0b`,glow:`#d4523b`},E:{core:`#f5db95`,glow:`#c8a25a`},R:{core:`#fff8e7`,glow:`#b84231`}};function De(e,t,n,r){if(!n){r.push(t);return}let i={x:(e.x+t.x)/2+(Math.random()-.5)*(t.y-e.y)*.31,y:(e.y+t.y)/2};De(e,i,n-1,r),De(i,t,n-1,r)}function Oe(e,t,n){let r=[{x:0,y:0}];De(r[0],{x:0,y:1},5,r);for(let t of r)t.x+=e*Math.sin(Math.PI*t.y);let i=[{points:r,ink:t,width:n}];for(let e of[7,15,21]){let a=r[e],o=[a];De(a,{x:a.x+(e===15?-1:1)*(.09+Math.random()*.12),y:a.y+.21},3,o),i.push({points:o,ink:t,width:n*.4})}return i}function M(e,t,n,r,i,a=1){let o=Math.hypot(n.x-t.x,n.y-t.y);e.beginPath(),e.lineJoin=`bevel`;for(let i of r.points){if(i.y>a)break;e.lineTo(t.x+(n.x-t.x)*i.y+o*i.x,t.y+(n.y-t.y)*i.y)}let s=e.globalAlpha;e.strokeStyle=r.ink.glow,e.globalAlpha=s*.16,e.lineWidth=6*r.width*i,e.stroke(),e.globalAlpha=s*.8,e.lineWidth=2.5*r.width*i,e.stroke(),e.globalAlpha=s,e.strokeStyle=r.ink.core,e.lineWidth=r.width*i,e.stroke()}function ke(e){let t=[],n={x:0,y:0},r={x:0,y:0},i=Oe(0,{glow:`#b84231`,core:`#ff7152`},2);function a(e,n,r=1,i=!1){let a=Oe(r>=.8?.05:0,Ee[n],2.6);i&&a.push(...Oe(-.085,Ee.R,1.65),...Oe(.19,Ee.Q,1.8)),t.length>=28&&t.shift(),t.push({from:e.clone(),paths:a,age:0,strength:r,heavy:i})}function o(a,o,s,c,l,u,d){if(e(s,n)){if(a.save(),t.some(e=>e.heavy&&e.age<.072)&&(a.fillStyle=`rgba(13,11,9,0.26)`,a.fillRect(0,0,u,d)),a.globalCompositeOperation=`lighter`,l>0&&e(c,r)){a.globalAlpha=.5+l*.5,a.strokeStyle=`#d4523b`,a.lineWidth=2.5,a.beginPath(),a.arc(n.x,n.y,30+(1-l)*55,0,Math.PI*2),a.stroke();for(let e of i)M(a,n,r,e,.85,Math.min(1,l*1.12))}for(let i=t.length-1;i>=0;i--){let s=t[i],c=s.age/.36;if(c>=1){t.splice(i,1);continue}if(s.age+=o,!e(s.from,r))continue;a.globalAlpha=Math.min(1,(1-c)*1.55)*Math.min(1,s.strength);for(let e of s.paths)M(a,r,n,e,s.strength);let l=(18+78*c)*s.strength;if(a.strokeStyle=s.paths[0].ink.glow,a.lineWidth=2.5*(1-c),a.beginPath(),a.arc(n.x,n.y,l,0,2*Math.PI),a.stroke(),s.strength<.8)continue;let u=a.createRadialGradient(n.x,n.y,0,n.x,n.y,56);u.addColorStop(0,`#fff8e7`),u.addColorStop(.36,`#e3bc70a0`),u.addColorStop(1,`#b8423100`),a.fillStyle=u,a.fillRect(n.x-56,n.y-56,112,112),a.strokeStyle=`#e3bc70`,a.beginPath();for(let e=0;e<21;e++){let t=e*2.4,r=Math.cos(t),i=Math.sin(t),o=(.55+e%6*.17)*l;a.moveTo(n.x+r*o,n.y+i*o),a.lineTo(n.x+r*(o+4+e%5*3),n.y+i*(o+4+e%5*3))}a.stroke()}a.restore()}}return{strike:a,draw:o,clear:()=>{t.length=0}}}var Ae=`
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
`,je=`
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
    float distFromZenith = length(dir.xz - vec2(0.0, 0.12));
    // Continuous stress, spreading, rupture and collapse at 100, 75, 40 and 15% HP.
    float crackPhase = 0.17 * smoothstep(0.0, 0.25, uCrackProgress)
                     + 0.30 * smoothstep(0.25, 0.60, uCrackProgress)
                     + 0.33 * smoothstep(0.60, 0.85, uCrackProgress)
                     + 0.20 * smoothstep(0.85, 1.0, uCrackProgress);
    float maxReach = mix(0.50, 1.25, crackPhase);
    float radialMask = 1.0 - smoothstep(maxReach - 0.28, maxReach, distFromZenith);
    if (radialMask <= 0.01) {
      discard;
    }

    // Single fast 3D Voronoi pass for crisp glowing fractures (saves ~60% fragment work vs dual pass)
    vec3 warp = sin(dir.yzx * 58.0 + sin(dir.zxy * 109.0)) * 0.041;
    vec3 vPrimary = voronoi3D(dir * 5.2 + warp);
    float edgePrimary = vPrimary.y - vPrimary.x;

    float cataclysm = clamp((uCrackProgress - 0.8) / 0.2, 0.0, 1.0);
    float primaryWidth = mix(0.025, 0.145, pow(crackPhase, 1.2)) + cataclysm * 0.065;

    float primaryCrack = (1.0 - smoothstep(primaryWidth * 0.12, primaryWidth, edgePrimary)) * radialMask;
    float crackHalo = exp(-edgePrimary * mix(22.0, 9.0, crackPhase)) * radialMask * (0.35 + 0.65 * crackPhase);

    vec3 deepMagmaOrange = vec3(1.0, 0.34, 0.06);
    vec3 brightDivineGold = vec3(1.0, 0.84, 0.28);
    vec3 whiteHotCore = vec3(1.0, 0.98, 0.9);
    vec3 lacquerRed = vec3(0.83, 0.32, 0.22);

    vec3 fissureColor = mix(deepMagmaOrange, brightDivineGold, primaryCrack);
    fissureColor = mix(fissureColor, whiteHotCore, pow(primaryCrack, 2.4));

    if (cataclysm > 0.0) {
      float lightningArc = step(0.62, sin(vPrimary.z * 32.0 + uTime * 22.0)) * cataclysm;
      fissureColor = mix(fissureColor, lacquerRed, lightningArc * 0.72);
    }

    vec3 outColor = deepMagmaOrange * crackHalo * (0.85 + cataclysm * 0.9) + fissureColor * primaryCrack * (1.35 + cataclysm * 0.95);
    float outAlpha = (0.16 + 0.7 * crackPhase) * clamp(primaryCrack * 0.95 + crackHalo * 0.45, 0.0, 1.0);
    if (outAlpha <= 0.02) {
      discard;
    }

    gl_FragColor = vec4(outColor, outAlpha);
  }
`;function Me(){let e=new p,t=new o(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new i({uniforms:n,vertexShader:Ae,fragmentShader:je,side:2,transparent:!0,depthWrite:!1,fog:!1}),a=new h(t,r);a.position.set(0,.2,.5),a.rotation.x=-1.42,a.renderOrder=0,e.add(a);let s=new re(.42,.14,3);s.rotateX(Math.PI/2);let c=new oe({color:3745561,metalness:.88,roughness:.25,emissive:new S(16749824),emissiveIntensity:2.2,side:2,fog:!1}),l=new x(s,c,T);l.instanceMatrix.setUsage(b),l.visible=!1,l.frustumCulled=!1,l.renderOrder=4,e.add(l);let u=new S;for(let e=0;e<T;e++){let t=e%5;t===0?u.setHex(16765503):t===1?u.setHex(16733440):t===2?u.setHex(13914683):u.setHex(4996658),l.setColorAt(e,u)}l.instanceColor&&(l.instanceColor.needsUpdate=!0);let d=w(T,9.2),f=!1,m=0,g=new ce,_=e=>{for(let t=0;t<T;t++){let n=ue(d,t,e,E);g.position.set(n.x,n.y,n.z),g.rotation.set(n.rx,n.ry,n.rz),g.scale.setScalar(n.scale),g.updateMatrix(),l.setMatrixAt(t,g.matrix)}l.instanceMatrix.needsUpdate=!0},v=()=>{d=w(T,9.2),f=!0,m=0,a.visible=!1,l.visible=!0,_(0)};return{group:e,domeMesh:a,shatterInstancedMesh:l,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!f&&v(),f&&(m+=t,_(m),m>=2.4&&(l.visible=!1))},triggerSkyShatter:v,resetSkyDome:()=>{f=!1,m=0,a.visible=!0,l.visible=!1,n.uCrackProgress.value=0},isShattered:()=>f,getFragmentCount:()=>T,dispose:()=>{t.dispose(),r.dispose(),s.dispose(),c.dispose(),l.dispose()}}}var Ne=O(),Pe=24,Fe=.15,Ie=6,N={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Le={hero:{gold:`#e0c184`,rim:`#c8a25a`,glow:`#18140f`,gem:`#e0c184`,text:`#f6f0e4`,bg1:`rgba(28, 24, 20, 0.95)`,bg2:`rgba(13, 11, 9, 0.97)`},thunder:{gold:`#d2aa69`,rim:`#9a663c`,glow:`#18140f`,gem:`#e3bc70`,text:`#ece5d8`,bg1:`rgba(26, 23, 20, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`},fire:{gold:`#e8b684`,rim:`#c86a3a`,glow:`#18140f`,gem:`#de8b5b`,text:`#f6f0e4`,bg1:`rgba(30, 20, 15, 0.94)`,bg2:`rgba(14, 10, 8, 0.97)`},mystic:{gold:`#a8ccb7`,rim:`#628d76`,glow:`#18140f`,gem:`#7eb394`,text:`#ece5d8`,bg1:`rgba(20, 24, 20, 0.94)`,bg2:`rgba(12, 11, 9, 0.97)`},gravity:{gold:`#e0c184`,rim:`#b08b46`,glow:`#18140f`,gem:`#c8a25a`,text:`#f6f0e4`,bg1:`rgba(26, 21, 16, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`}},Re=`
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,ze=`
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
      col += vec3(1.0, 0.84, 0.58) * dotAlpha * twinkle * 0.55;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`,Be=`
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
`,Ve=`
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
`;function He(){return Array.from({length:Pe},(e,t)=>{let n=Math.floor(t/2);return{facing:t%2?-1:1,x:0,y:0,z:-3-Math.floor(n/3)*1.1,scale:1,phase:n%2*.5,isReal:!1,name:``,stance:`Q`}})}function Ue(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=N[i]||`thunder`,c=a?Le.hero:Le[s]||Le.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(166, 156, 142, 0.42)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(166, 156, 142, 0.78)`,e.fillText(r,0,1),e.restore(),e.restore()}function We(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{let r=e;r.geometry&&t.add(r.geometry);let i=r.material;Array.isArray(i)?i.forEach(e=>n.add(e)):i&&n.add(i)}),n.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&r.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof y&&r.add(e.value)}),e.dispose()}),r.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function Ge(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var Ke=(0,k.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:y,gameState:re,playerName:w=``,onHeroStrikeAction:T,className:ue=``,equippedSkinId:E=`skin_default`,autoForgeGolemActive:O=!1,qualityTier:xe,vaultId:A,counterClock:Se,onWebGLUnavailable:j},Ce){let we=(0,k.useRef)(null),De=(0,k.useRef)(null),Oe=(0,k.useRef)(null),M=(0,k.useMemo)(()=>xe??D(),[xe]),Ae=(0,k.useRef)(e),je=(0,k.useRef)(t),N=(0,k.useRef)(y),Le=(0,k.useRef)(re),Ke=(0,k.useRef)(w),qe=(0,k.useRef)(E),Je=(0,k.useRef)(Se),Ye=(0,k.useRef)(O),Xe=(0,k.useRef)(A),P=(0,k.useRef)(M),F=(0,k.useRef)(T),Ze=(0,k.useRef)(j);Ae.current=e,je.current=t,N.current=y,Le.current=re,Ke.current=w,qe.current=E,Je.current=Se,Ye.current=O,Xe.current=A,P.current=M,F.current=T,Ze.current=j;let Qe=(0,k.useRef)(null),$e=(0,k.useRef)(null),et=(0,k.useRef)(null),tt=(0,k.useRef)(null),nt=(0,k.useRef)(null),rt=(0,k.useRef)(null),it=(0,k.useRef)(null),at=(0,k.useRef)(null),ot=(0,k.useRef)(null),st=(0,k.useRef)(null),I=(0,k.useRef)(0);(0,k.useImperativeHandle)(Ce,()=>({triggerHeroStrike:(e=!1)=>{Qe.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{$e.current?.(e,t)},triggerPeerWave:()=>{et.current?.()},triggerRemotePeerStrike:e=>{tt.current?.(e)},updateRemotePeers:e=>{nt.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{rt.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{it.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{at.current?.(e)},reset:()=>{ot.current?.()}}),[]);let ct=(0,k.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&we.current){let n=we.current.getBoundingClientRect();st.current?.(e-n.left,t-n.top)}(Le.current===`playing`||Le.current===`title`)&&F.current?.(!1)},[]),lt=(0,k.useCallback)(e=>{I.current=performance.now();let t=e.touches[0]||e.changedTouches[0];ct(t?.clientX,t?.clientY)},[ct]),L=(0,k.useCallback)(e=>{performance.now()-I.current<450||ct(e.clientX,e.clientY)},[ct]);return(0,k.useEffect)(()=>{let e=we.current,t=De.current,y=Oe.current;if(!e||!t||!y)return;if(!ve()){Ze.current?.();return}let re=he[P.current],w;try{w=new ie({canvas:t,antialias:P.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{Ze.current?.();return}let T=y.getContext(`2d`),ue=!1,E=!1,D=null,O=0,k=e=>{e.preventDefault(),E=!0,D!==null&&window.clearTimeout(D),D=window.setTimeout(()=>{E&&!ue&&Ze.current?.()},4e3)},xe=()=>{D!==null&&(window.clearTimeout(D),D=null),E=!1,ut(),Ir=performance.now(),O=requestAnimationFrame(Hr)};t.addEventListener(`webglcontextlost`,k),t.addEventListener(`webglcontextrestored`,xe),w.outputColorSpace=c,w.toneMapping=4,w.toneMappingExposure=1.16;let A=`./`.endsWith(`/`)?`./`:`.//`,Se=`./`.endsWith(`/`)?`./`:`.//`,j=()=>{let e=Xe.current??pe.find(e=>e.maxHp===je.current)?.id??1;return ge(e)},Ce=j(),M=new a,Ne=new ae(Ce.fogHex,.017);M.fog=Ne;let F=Math.max(320,e.clientWidth||window.innerWidth),I=Math.max(320,e.clientHeight||window.innerHeight),ct=new v(0,1.35,11.2),lt=new v(0,2.35,-2),L=new d(36,F/I,.1,200);L.position.copy(ct),L.lookAt(lt);let ut=()=>{if(!e||E)return;F=Math.max(320,e.clientWidth||window.innerWidth),I=Math.max(320,e.clientHeight||window.innerHeight);let t=he[P.current].maxDpr,n=Math.min(t,window.devicePixelRatio||1);w.setPixelRatio(n),w.setSize(F,I,!1),L.aspect=F/I,L.updateProjectionMatrix(),(y.width!==Math.floor(F*n)||y.height!==Math.floor(I*n))&&(y.width=Math.floor(F*n),y.height=Math.floor(I*n))};ut();let dt=new ResizeObserver(ut);dt.observe(e);let ft=new n,pt=[],R=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=ft.load(`${A}${r}`,e=>{ue||n?.(e)});return i.colorSpace=t?c:``,i.anisotropy=P.current===`high`?4:1,pt.push(i),i},mt={uTime:{value:0},uPrimaryColor:{value:new S(Ce.skyPrimaryHex)},uSecondaryColor:{value:new S(Ce.skySecondaryHex)},uCrackColor:{value:new S(Ce.crackHex)},uCrackProgress:{value:0},uFlash:{value:0}},ht=new o(58,48,32),gt=new i({uniforms:mt,vertexShader:Re,fragmentShader:ze,side:1,depthWrite:!1,fog:!1}),_t=new h(ht,gt);_t.renderOrder=-4,M.add(_t);let z=Me();z.group.position.set(0,1.2,-9.5),z.group.scale.setScalar(1.55),z.domeMesh.renderOrder=3,M.add(z.group);let vt=new C(42,18),yt=R(`assets/art/sky_aurora_nebula.webp`,!0),bt=new l({map:yt,transparent:!0,opacity:.62,blending:2,depthWrite:!1,fog:!1}),xt=new h(vt,bt);xt.position.set(0,7.6,-29),xt.renderOrder=-3,M.add(xt);let St=[`pristine`,`incipient`,`spreading`,`severe`,`cataclysm`,`shattered`],Ct=new l({transparent:!0,opacity:.4,depthWrite:!1,fog:!1,blending:2}),wt=new h(new C(26,234/16),Ct);wt.position.set(0,5.2,-25),wt.renderOrder=-2,wt.visible=!1,M.add(wt);let Tt=-1,Et=[.15,.35,.55,.75,.95];function Dt(e){let t=0;for(;t<Et.length&&e>=Et[t];)t++;if(t===Tt)return;Tt=t;let n=`sky_state_`+(t+1)+`_`+St[t]+`.webp`;ft.load(A+`assets/art/sky_states/`+n,e=>{ue||Tt!==t?e.dispose():(e.colorSpace=c,e.repeat.set(2/3,2/3),e.offset.set(1/6,1/6),Ct.map?.dispose(),Ct.map=e,Ct.opacity=t===0?.08:.55,Ct.needsUpdate=!0,wt.visible=!0)})}let Ot=new C(66.4/9,4.15),kt=R(`assets/art/sky_celestial_moon.webp`,!0),At=new l({map:kt,transparent:!0,opacity:.92,blending:2,depthWrite:!1,fog:!1}),jt=new h(Ot,At);jt.position.set(8.5,7.6,-27),jt.renderOrder=-2,M.add(jt);let Mt=new C(15.5,139.5/16),Nt=R(`assets/art/bg_floating_temple.webp`,!0),Pt=new l({map:Nt,transparent:!0,opacity:.65,depthWrite:!1}),Ft=new h(Mt,Pt);Ft.position.set(-7.2,5.2,-23),Ft.renderOrder=-1,M.add(Ft);let It=new C(40,14),Lt=R(`assets/art/sky_drifting_clouds.webp`,!0),Rt=new l({map:Lt,color:15318163,transparent:!0,opacity:.24,blending:2,depthWrite:!1}),zt=new h(It,Rt);zt.position.set(0,3.6,-15),zt.renderOrder=0,M.add(zt);let Bt=new m(15919317,2235157,1.55);M.add(Bt);let Vt=e=>e.vaultId===3?`#e3bc70`:e.directionalHex,Ht=new f(Vt(Ce),1.3);Ht.position.set(1.5,9.5,4.5),M.add(Ht);let Ut=new f(16774108,1.38);Ut.position.set(.35,2.2,6.5),M.add(Ut);let Wt=new s(15039546,2.8,14,1.4);Wt.position.set(-2.05,1.15,.95),M.add(Wt);let Gt=new s(14726506,.55,10,1.5);Gt.position.set(.46,1.1,1.2),M.add(Gt);let Kt=new C(36,18),qt=R(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&Yt.scale.set(1,36*(t.height/t.width)/18,1)}),Jt=new l({map:qt,color:15318934,transparent:!0,alphaTest:.05,depthWrite:!1}),Yt=new h(Kt,Jt);Yt.position.set(0,2.25,-18),Yt.renderOrder=1,M.add(Yt);let Xt=new C(22,12.28),Zt=R(`assets/art/grand_amphitheater_terraces.webp`,!0),Qt=new l({color:14725761,map:Zt,transparent:!0,alphaTest:.05}),$t=new h(Xt,Qt);$t.position.set(0,1.15,-8),$t.renderOrder=2,M.add($t);let en=new p;en.position.set(0,0,0),M.add(en);let tn=new C(4.8,2.4),nn=R(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&an.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),rn=new l({map:nn,transparent:!0,alphaTest:.05}),an=new h(tn,rn);an.position.set(0,-.58,-.06),an.rotation.x=-.14,an.renderOrder=3,en.add(an);let on=new se(.45,.92,48),sn=new l({color:13148762,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),cn=new h(on,sn);cn.position.set(.08,.02,.25),cn.rotation.x=-Math.PI*.44,cn.renderOrder=4,en.add(cn);let ln=new C(1.15,1.35),un=R(`assets/art/celestial_furnace.webp`,!0,e=>{let t=e.image;if(t&&t.width>0&&t.height>0){let e=1.15*(t.height/t.width)/1.35;for(let t of[fn,pn])t.scale.set(1,e,1),t.position.y=-.28+1.35*e/2}}),dn=new l({map:un,transparent:!0,alphaTest:.05}),fn=new h(ln,dn);fn.position.set(-2.05,.48,.12),fn.renderOrder=5,M.add(fn);let pn=new h(ln,dn);pn.position.set(2.05,.48,.12),pn.renderOrder=5,M.add(pn);let mn={lightning:R(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:R(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:R(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},hn=new C(1.14,.7),gn=new oe({map:mn.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),_n=new h(hn,gn);_n.position.set(.36,.23,.36),_n.renderOrder=13,M.add(_n);let vn=He(),yn=new Float32Array(Pe).fill(-1),bn=new Map,xn=R(`assets/art/peer_ink_forger_strip.webp`),Sn=new C(1,1);Sn.translate(0,236/256-.5,0);let Cn=new Float32Array(96),wn=new Float32Array(Pe).fill(1),Tn=new Float32Array(Pe).fill(0),En=new te(Cn,4);En.setUsage(b);let Dn=new te(wn,1);Dn.setUsage(b);let On=new te(Tn,1);On.setUsage(b),Sn.setAttribute(`aUvRect`,En),Sn.setAttribute(`aFacing`,Dn),Sn.setAttribute(`aAlpha`,On);let kn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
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
`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
            varying float vPeerAlpha;`).replace(`#include <map_fragment>`,`#include <map_fragment>
            diffuseColor.a *= vPeerAlpha;
            diffuseColor.rgb *= mix(0.68, 1.65, step(0.95, vPeerAlpha));`)}},An=new l({map:xn,transparent:!0,alphaTest:.03,depthWrite:!1});kn(An);let B=new x(Sn,An,Pe);B.instanceMatrix.setUsage(b),B.frustumCulled=!1,B.renderOrder=7;let V=new ce;V.scale.set(0,0,0),V.updateMatrix();for(let e=0;e<Pe;e++)B.setMatrixAt(e,V.matrix);B.instanceMatrix.needsUpdate=!0,M.add(B);let jn=document.createElement(`canvas`);jn.width=jn.height=128;let Mn=jn.getContext(`2d`),Nn=Mn.createRadialGradient(64,64,0,64,64,64);Nn.addColorStop(0,`#ffffff`),Nn.addColorStop(.5,`#ffffffd9`),Nn.addColorStop(1,`#ffffff00`),Mn.fillStyle=Nn,Mn.fillRect(0,0,128,128);let Pn=new _(jn),Fn=new l({map:Pn,color:854793,transparent:!0,depthWrite:!1}),In=new C(1,.16),H=new x(In,Fn,25);H.frustumCulled=!1,H.renderOrder=6,M.add(H);let Ln=new p;Ln.position.set(-.48,.04,.3),M.add(Ln);let Rn=new Map,zn=2.5872,Bn=new C(zn*.75,zn);Bn.translate(0,(442/480-.5)*zn,0);let Vn=R(me.skin_default.spritesheetPath,!0);Vn.repeat.set(1/6,1),Rn.set(`skin_default`,Vn);let U=new oe({map:Vn,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),Hn=new h(Bn,U);Hn.position.set(0,0,.02),Hn.renderOrder=12,U.emissiveMap=Vn,Ln.add(Hn);let Un=e=>{let t=Rn.get(e);if(t)return t;let n=me[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261226_v2`,r=n.startsWith(`/`)?n.slice(1):n,i=ft.load(`${Se}${r}`);return i.colorSpace=c,i.repeat.set(1/6,1),i.wrapS=u,i.wrapT=u,Rn.set(e,i),pt.push(i),i},W=new p;W.position.set(1.28,.92,.42),W.visible=Ye.current,M.add(W);let Wn=new C(.46,.46),Gn=R(`assets/art/props/prop_altar_daoist_marker.webp`,!0),Kn=new l({map:Gn,color:14924912,transparent:!0,opacity:.92,blending:2,depthWrite:!1,side:2}),qn=new h(Wn,Kn);W.add(qn);let Jn=new se(.24,.29,32),Yn=new l({color:16498468,transparent:!0,opacity:.75,blending:2,depthWrite:!1,side:2}),Xn=new h(Jn,Yn);W.add(Xn);let Zn=new p,Qn=new C(.32,.32),$n=R(`assets/art/items/item_hammer.webp`,!0),er=new l({map:$n,blending:2,depthWrite:!1,color:16769702,transparent:!0,opacity:.95,side:2}),tr=new h(Qn,er);tr.position.set(-.08,.14,.02),Zn.add(tr),Zn.position.set(-.14,.02,.05),W.add(Zn);let G=ye(re.sparkCount),nr=new ne,rr=new ee(G.positions,3),ir=new ee(G.velocities,3),ar=new ee(G.lifetimes,2),or=new ee(G.colors,3),sr=new ee(G.sizes,1);rr.setUsage(b),ir.setUsage(b),ar.setUsage(b),or.setUsage(b),sr.setUsage(b),nr.setAttribute(`position`,rr),nr.setAttribute(`aVelocity`,ir),nr.setAttribute(`aLifetime`,ar),nr.setAttribute(`aColor`,or),nr.setAttribute(`aSize`,sr);let cr={uTime:{value:0},uGravity:{value:le},uPixelRatio:{value:Math.min(re.maxDpr,window.devicePixelRatio||1)}},lr=new i({uniforms:cr,vertexShader:Be,fragmentShader:Ve,transparent:!0,depthWrite:!1,blending:2}),ur=new r(nr,lr);ur.frustumCulled=!1,ur.renderOrder=16,M.add(ur);let dr=Te(A),K=[],fr=[],pr=new v,mr=(e,t)=>(pr.copy(e).project(L),pr.z>1?!1:(t.x=(pr.x*.5+.5)*F,t.y=(-pr.y*.5+.5)*I,!0)),q=0,J=-1,hr=!1,gr=-1,Y=0,_r=0,X=0,vr=`#c8a25a`,Z=0,yr=0,br=0,xr=0,Sr=0,Cr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,F)-.5)*2,i=((t.clientY-n.top)/Math.max(1,I)-.5)*2;yr=Math.max(-1,Math.min(1,r)),br=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,Cr);let Q=new v(.18,.56,.36),wr=new v(0,4.3,-8.5),Tr=ke(mr),Er=0,Dr=new p;M.add(Dr);function Or(e,t,n,r){let i=new l({map:R(`assets/art/boss/`+e+`.webp`),transparent:!0,depthWrite:!1,fog:!1}),a=new h(new C(t,t/n),i);return a.renderOrder=r,a.position.z=(r-6)*.02,Dr.add(a),a}let kr=Or(`boss_vault1_taotie`,6.8,4/3,4),Ar=Or(`celestial_seal_ring`,1.86,1,5),jr=Or(`boss_core_emblem`,1.04,1,6),Mr=new h(new C(8.2,6),new l({map:Pn,blending:2,transparent:!0,depthWrite:!1,fog:!1}));Mr.position.y=1.45,Mr.renderOrder=3,Dr.add(Mr);let Nr=(e,t,n,r)=>{if(G.count<=0)return;let i=be(G,{origin:e,quality:t,currentTime:q,customCount:r});if(i.count<=0)return;let a=n??Q;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%G.count*3;G.positions[t]+=a.x,G.positions[t+1]+=a.y-.37,G.positions[t+2]+=a.z}Ge(rr,i.startIndex,i.count,G.count),Ge(ir,i.startIndex,i.count,G.count),Ge(ar,i.startIndex,i.count,G.count),Ge(or,i.startIndex,i.count,G.count),Ge(sr,i.startIndex,i.count,G.count)},Pr=e=>Ee[e]||Ee.Q;function Fr(e,t,n,r=!1){Tr.strike(e,Object.hasOwn(Ee,t)?t:`Q`,n,r),Er=Math.max(Er,n),Z=Math.max(Z,n*.45)}st.current=(e,t)=>{let n=Pr(N.current);fr.length>=8&&fr.shift(),fr.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),_e.playStrike()},Qe.current=(e=!1)=>{let t=Pr(N.current),n=e||N.current===`R`;J=0,hr=n,Y=Math.max(Y,n?.38:.16),_r=Math.max(_r,n?.85:.25),X=Fe,vr=n?Ee.R.glow:t.glow,Z=n?1:.55,Nr(`SELF`,n?`PERFECT`:`GREAT`,Q),Fr(Q,N.current,n?1.2:1,n);let r={x:F*.5,y:I*.65};mr(Q,r),K.length>=10&&K.shift(),K.push({x:r.x,y:r.y,radius:12,maxRadius:N.current===`E`?136:n?98:74,alpha:1,color:t.glow})},$e.current=(e=4,t=1.6)=>{J=0,Y=Math.max(Y,.44),_r=1,X=Fe,vr=`#c8a25a`,Z=1.6,Nr(`SELF`,`PERFECT`,Q,Math.min(220,G.count)),Fr(Q,N.current,Math.min(1.5,t*.8),e>1)},et.current=()=>{let e=!1;vn.forEach((t,n)=>{if(!t.isReal)return;e=!0,yn[n]=0;let r=new v(t.x,t.y+.35,t.z);Nr(`PEER`,`GREAT`,r,24),Fr(r,t.stance,.64)}),e&&(Y=Math.max(Y,.22),Z=Math.max(Z,.85))},nt.current=e=>{bn.clear(),vn.forEach((t,n)=>{let r=e[n];r?(bn.set(r.peerId,n),t.isReal=!0,t.name=`★ ${r.name}`,t.stance=r.stance):(t.isReal=!1,t.name=``)})},tt.current=e=>{let t=bn.get(e.peerId);if(t===void 0)return;yn[t]=0;let n=vn[t],r=new v(n.x+n.facing*.22,n.y+.35,n.z);Nr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,r,20),Fr(r,e.stance,e.isCrit?.75:.58)},rt.current=dr.spawn,it.current=dr.announce,at.current=e=>{gr=0,Fr(Q,`E`,.52),X=Math.max(X,Fe*.75),vr=`#e3bc70`,Nr(`PEER`,`GREAT`,Q,22);let t={x:F*.55,y:I*.65};mr(Q,t),K.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#e3bc70`}),e>0&&dr.auto(e)},ot.current=()=>{J=-1,hr=!1,gr=-1,Y=0,_r=0,X=0,Z=0,dr.reset(),K.length=0,fr.length=0,z.resetSkyDome(),Tr.clear(),Er=0;for(let e=0;e<G.count;e++)G.lifetimes[e*2]=-100;ar.needsUpdate=!0};let Ir=performance.now(),Lr=P.current,Rr=new S,zr=new S,Br=new S,$={x:0,y:0},Vr=new v,Hr=e=>{if(ue||E)return;if(typeof document<`u`&&document.hidden){Ir=e,O=requestAnimationFrame(Hr);return}P.current!==Lr&&(Lr=P.current,ut());let t=Math.min(.05,Math.max(.001,(e-Ir)/1e3));if(Ir=e,Le.current===`paused`){O=requestAnimationFrame(Hr);return}let n=t;q+=n;let r=he[P.current],i=N.current,a=j(),o=Math.max(1,je.current),s=Math.max(0,Math.min(1,1-Ae.current/o));Dt(s),zr.set(a.fogHex),Ne.color.lerp(zr,.08),mt.uTime.value=q,mt.uPrimaryColor.value.lerp(Br.set(a.skyPrimaryHex),.08),mt.uSecondaryColor.value.lerp(Br.set(a.skySecondaryHex),.08),mt.uCrackColor.value.lerp(Br.set(a.crackHex),.08),mt.uCrackProgress.value=s,mt.uFlash.value=Z,s<.95&&z.isShattered()&&z.resetSkyDome(),z.update(q,n,s),xr+=(yr-xr)*.06,Sr+=(br-Sr)*.06,Y=Math.max(0,Y-n*1.9),_r=Math.max(0,_r-n*3.8),Z=Math.max(0,Z-n*4.5);let c=Y>.002?(Math.random()-.5)*Y:0,l=Y>.002?(Math.random()-.5)*Y*.44:0;L.position.set(ct.x+xr*.45+c,ct.y-Sr*.22+l,ct.z-_r*.55),L.lookAt(lt.x+xr*.14,lt.y-Sr*.08,lt.z);let u=36-_r*1.2;if(Math.abs(L.fov-u)>.05&&(L.fov=u,L.updateProjectionMatrix()),zt.position.x=Math.sin(q*.08)*1.4,jt.visible=Ft.visible=a.vaultId!==1,bt.color.set(`#efb777`),bt.opacity=.4+Math.sin(q*.6)*.04+Z*.1,At.opacity=s>=.72?.35:.68,Rr.set(Vt(a)).lerp(Br.set(Pr(i).glow),.35),Ht.color.lerp(Rr,.1),Ht.intensity=1.45+Z*.85,Wt.intensity=3.2+Math.sin(q*9.3)*.45+Math.sin(q*21.7)*.25,X>0){X=Math.max(0,X-n);let e=X/Fe;Gt.color.set(vr),Gt.intensity=.45+(hr?3.2:2.1)*e}else Gt.color.lerp(Br.set(`#c8a25a`),.12),Gt.intensity=.42+Math.sin(q*3.5)*.08;let d=i===`W`?mn.fire:i===`E`?mn.mountain:mn.lightning;gn.map!==d&&(gn.map=d,gn.needsUpdate=!0),sn.color.set(Pr(i).glow),sn.opacity=.28+Math.sin(q*3.2)*.1+Z*.35;let f=F/I<.85,p=Math.sin(q*1.45),m=Je.current?.current?.counter??1/0,h=g.clamp(1-m/fe,0,1);Er=Math.max(0,Er-n*3.2);let _=Er*Er,v=F<1280,y=v?Math.min(.7,F/I*1.26,Math.max(.42,(I-400)/470)):.91;$t.scale.set(f?F/I*.68:1,f?.54:1,1),$t.position.y=f?1.42:1.15,wr.y=(v?3.65:4.19)+p*.055+_*.21,Dr.position.copy(wr),Dr.scale.setScalar(y*(1-_*.045)),kr.position.y=1.29+p*.035,kr.scale.set(1+p*.012,.78+p*.014,1),kr.material.color.setRGB(1+_,1+_*.54,1+_*.25),Ar.rotation.z=q*.125-_*.12,jr.rotation.z=-q*.08,jr.scale.setScalar(1+p*.035+h*.18+_*.12),Mr.material.color.set(h?`#b84231`:a.crackHex),Mr.material.opacity=.3+.045*p+_*.24+h*.5,J>=0&&(J+=n,J>.42&&(J=-1));let b=Un(qe.current||`skin_default`);U.map!==b&&(U.map=U.emissiveMap=b,U.needsUpdate=!0);let x=J/de,ee=x<0?0:x<.14?1:x<.28?2:x<.59?3:x<.8?4:5;b.offset.set(ee/6,0),U.emissive.setHex(16759394),U.emissiveIntensity=ee===3?.36:.06,Ln.scale.setScalar(f?.93:1.12);let S=Ye.current;if(W.visible=S,gr>=0&&(gr+=n,gr>.35&&(gr=-1)),S){W.position.y=.92+Math.sin(q*3.8)*.06,qn.rotation.z=q*.9,Xn.rotation.z=-q*1.3;let e=gr>=0?Math.min(1,gr/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(q*3)*.08;Zn.rotation.z=t,Kn.opacity=e>=0?1:.82}let te=f?4:Ie,ne=Math.max(te,bn.size);B.count=ne,H.count=ne+1;let re=e/600;for(let e=0;e<ne;e++){let t=vn[e],r=Math.floor(e/2),i=Math.floor(r/3),a=r%3;t.scale=(f?1:1.55)-a*.095-i*.1,t.x=-t.facing*(f?F/I*(3.03+a*.6+i*.08):3.18+a*1.53+i*.33),t.y=(f?.65+a*.58:.1+a*.28)+i*.78,yn[e]>=0&&(yn[e]+=n,yn[e]>.45&&(yn[e]=-1));let o=t.isReal?Math.max(0,yn[e])/.45:(re+t.phase+.5)%1,s=Math.min(5,Math.floor(o*6)),c=e*4;Cn[c]=s/6,Cn[c+2]=(s+1)/6,Cn[c+3]=1,wn[e]=t.facing,Tn[e]=t.isReal?1:.9-a*.07,V.position.set(t.x,t.y,t.z),V.scale.set(t.scale,t.scale,1),V.updateMatrix(),B.setMatrixAt(e,V.matrix),H.setMatrixAt(e,V.matrix)}if(V.position.copy(Ln.position),V.scale.set(1.96,2,1),V.updateMatrix(),H.setMatrixAt(ne,V.matrix),H.instanceMatrix.needsUpdate=B.instanceMatrix.needsUpdate=!0,En.needsUpdate=Dn.needsUpdate=On.needsUpdate=!0,cr.uTime.value=q,cr.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1),w.render(M,L),T){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);T.save(),T.setTransform(e,0,0,e,0,0),T.clearRect(0,0,F,I),mr(wr,$);let t=$.x,a=$.y;for(let e=0;e<te;e++){let n=vn[e];if(n.isReal)continue;let r=(re+n.phase)%1;Vr.set(n.x+n.facing*.24,n.y+.12,n.z),mr(Vr,$);let{x:i,y:o}=$;T.strokeStyle=`rgba(227,188,112,`+(.6-r*.4)+`)`,T.lineWidth=1.3,T.beginPath(),T.moveTo(i+(t-i)*r,o+(a-o)*r),T.lineTo(i+(t-i)*(r+.026),o+(a-o)*(r+.026)),T.stroke()}if(Tr.draw(T,n,wr,Q,h,F,I),!f){let e=F<960?.82:1,t=F<900?I*.785:I*.862;T.save(),T.translate(F/2,t),T.scale(e,e),Ue(T,0,0,Ke.current.slice(0,25)||`Thợ Rèn Chính`,i,!0),T.restore()}let o=0;for(let e=0;e<Pe;e++){let t=vn[e];if(t.isReal&&t.name&&(Vr.set(t.x,t.y+1.15*t.scale,t.z),mr(Vr,$))){if(F<600){let e=$.x,t=e<F/2?1:2;if(o&t)continue;$.x=Math.max(55,Math.min(F-55,e)),o|=t}let e=f?.72:.86;T.save(),T.scale(e,e),Ue(T,$.x/e,$.y/e,t.name.length>13?t.name.slice(0,12)+`…`:t.name,t.stance,!1,!0),T.restore()}}for(let e=K.length-1;e>=0;e--){let t=K[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?K.splice(e,1):(T.save(),T.globalCompositeOperation=`lighter`,T.globalAlpha=Math.max(0,t.alpha),T.strokeStyle=t.color,T.lineWidth=3.2*t.alpha,T.beginPath(),T.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),T.stroke(),T.restore())}for(let e=fr.length-1;e>=0;e--){let t=fr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?fr.splice(e,1):(T.save(),T.globalCompositeOperation=`lighter`,T.globalAlpha=Math.max(0,t.alpha),T.strokeStyle=t.color,T.lineWidth=2.4,T.beginPath(),T.arc(t.x,t.y,t.radius,0,Math.PI*2),T.stroke(),T.restore())}dr.draw(T,F,I,n,h),T.restore()}O=requestAnimationFrame(Hr)};return O=requestAnimationFrame(Hr),()=>{ue=!0,cancelAnimationFrame(O),dt.disconnect(),window.removeEventListener(`mousemove`,Cr),D!==null&&(window.clearTimeout(D),D=null),t.removeEventListener(`webglcontextlost`,k),t.removeEventListener(`webglcontextrestored`,xe),z.dispose(),H.dispose(),B.dispose(),We(M),pt.forEach(e=>e.dispose()),w.dispose()}},[]),(0,Ne.jsxs)(`div`,{ref:we,tabIndex:0,onTouchStart:lt,onClick:L,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),F.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${ue}`,children:[(0,Ne.jsx)(`canvas`,{ref:De,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,className:`block w-full h-full cursor-pointer outline-none`}),(0,Ne.jsx)(`canvas`,{ref:Oe,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{Ke as CelestialForgeStage25D};