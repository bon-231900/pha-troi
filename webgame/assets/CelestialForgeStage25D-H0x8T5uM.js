import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{R as t}from"./vendor-icons-BVdvt9xj.js";import{A as n,C as r,D as i,E as a,O as o,S as s,T as c,_ as l,a as u,b as d,c as f,d as p,f as m,g as h,h as g,i as _,j as v,k as y,l as b,m as ee,n as te,o as x,p as ne,r as re,s as S,t as ie,u as ae,v as C,w as oe,x as w,y as se}from"./vendor-three-frMC1-HR.js";import{B as T,D as ce,T as E,U as le,h as ue,ht as de,o as fe,s as pe,w as me}from"./rules-CgmGY5JR.js";import{a as he,c as ge,d as _e,l as ve,o as ye,s as D,u as be}from"./modularCutout-D4T0HeJw.js";import{t as O}from"./vendor-react-CPIi2DHE.js";var k=e(t(),1),xe={normal:[24,`#ece5d8`,.83],great:[28,`#f0cf88`,.9],perfect:[38,`#f7d98c`,1.16],crit:[42,`#ff7355`,1.16],double:[46,`#ff7355`,1.28],glance:[21,`#a88a7a`,.58],auto:[20,`#c8a25a`,.72]},A=`#0d0b09`,Se=new Intl.NumberFormat(`vi-VN`),j=e=>Math.max(0,Math.min(1,e));function Ce(e,t,n,r,i){let a=i<1280,o=Math.min(i-24,a?364:296),s=a?41:65,c=r?`#c8a25a`:`#da5f4b`;e.translate(-o,0);let l=e.createLinearGradient(0,0,o,0);l.addColorStop(0,`rgba(13,11,9,0.68)`),l.addColorStop(.18,A),l.addColorStop(1,`#1c1814`),e.fillStyle=l,e.beginPath(),e.moveTo(12,0);for(let[t,n]of[[o,0],[o,s],[1,s],[17,s-7],[4,s-4],[13,s*.45],[0,s*.7],[18,5],[7,8]])e.lineTo(t,n);e.fill(),e.fillStyle=c,e.fillRect(19,0,o-19,1),e.fillRect(9,s-1,o-9,1),e.fillRect(o-4,0,4,s),e.textAlign=`right`,e.textBaseline=`middle`,e.font=`bold ${a?15:19}px "Playfair Display", Georgia, serif`,e.fillStyle=r?`#f7d98c`:`#ff987d`,e.fillText(t,o-14,s*.34,o-42),e.font=`${a?10:11}px Consolas, monospace`,e.fillStyle=`#ece5d8`,e.fillText(n,o-14,s*.76,o-39)}function we(e,t,n,r){let{tier:i,age:a,amount:o,factor:s}=t,[c,l,u]=xe[i],d=i===`crit`||i===`double`,f=d||i===`perfect`,p=f?.42:i===`great`?.22:.07,m=j(a/(f?.11:.07)),h=j((a-.11)/.24),g=.5+m*(.5+p*(1-h)**2*Math.cos(h*5)),_=r?Math.min(g,1.18)*(f?.74:.9):g;e.scale(_,_),e.globalAlpha=j((u-a)/.26),e.lineJoin=`round`,e.textAlign=`center`,e.textBaseline=`middle`,e.font=`900 ${c}px Georgia, serif`;let v=Math.min(f?129:107,e.measureText(o).width);if(f){e.save(),e.globalAlpha*=j(1-a/.48),d&&e.rotate(-.44),e.fillStyle=l,e.beginPath(),e.moveTo(-84,4),e.lineTo(26,d?-8:1),e.lineTo(90,-2),e.lineTo(8,d?8:4),e.fill(),e.restore();let t=e.createLinearGradient(0,-c*.43,0,c*.4);t.addColorStop(0,d?`#ff7355`:`#fff6d4`),t.addColorStop(.53,d?`#ff985c`:l),t.addColorStop(1,d?`#f7d98c`:`#c58b38`),e.fillStyle=t,e.lineWidth=7,e.strokeStyle=`#8a6c34`,e.strokeText(o,0,0,v),n.naturalWidth&&e.drawImage(n,-60,-c/2-39,120,40)}else e.fillStyle=l;e.strokeStyle=A,e.lineWidth=f?5:3,e.strokeText(o,0,0,v),e.fillText(o,0,0,v);let y=d?s:i===`glance`?`DỘI BÚA`:i===`auto`?`KHÔI LỖI`:``;if(y){e.font=`bold 12px Consolas, monospace`;let t=e.measureText(y).width/2+6;e.translate(0,c/2+10),e.fillStyle=A,e.lineWidth=1,e.strokeStyle=l,e.beginPath(),e.roundRect(-t,-10,t*2,20,4),e.fill(),e.stroke(),e.fillStyle=d?`#f7d98c`:l,e.fillText(y,0,1)}}function Te(e){let t=new Image,n=new Image;t.src=e+`assets/art/ui/badge_hoang_kim.webp`,n.src=e+`assets/art/ui/badge_bao_kich.webp`;let r=[],i=-1,a;function o(e,t,n=1){e!==`auto`&&(i*=-1),r.unshift({tier:e,amount:Se.format(Math.round(t)),age:0,factor:`×`+Number(n.toFixed(2)),side:e===`auto`?0:i}),r.length>16&&r.pop()}let s=(e,t,n,r,i)=>{let a=i||t===`PERFECT`;o(t===`GLANCING`?`glance`:r?a?`double`:`crit`:a?`perfect`:t===`GREAT`?`great`:`normal`,e,n)},c=(e,t,n,r,i)=>{a={title:e.replace(/\.$/,``),detail:t,positive:i,age:0}};function l(e,i,o,s,c){let l=i<768,u=[1/0,1/0,1/0];for(let a=0;a<r.length;){let d=r[a],f=(d.age+=s)/xe[d.tier][2];if(f>=1){r.splice(a,1);continue}a++;let p=xe[d.tier][0]>=38,m=d.side===0,h=d.tier===`glance`?-36*f:(l?46:100)*(2*f-f*f),g=l?i*.316+10*f:Math.min(i*.276,194+82*f),_=m?i-(l?48:78):i/2+d.side*g,v=m?o*.84-26*f:o*(l?d.side>0?.69:.56:.62)-h;c&&d.side===1&&(v=Math.max(v,o*.68));let y=d.side+1,b=p?l?40:58:d.tier===`normal`||d.tier===`great`?19:33;v=Math.min(v,u[y]-b),m&&l&&v<o*.78||c&&d.side===1&&v<o*.65||v<(l?o*.44:205)+b||(u[y]=v-b-6,e.save(),e.translate(_,v),we(e,d,d.tier===`perfect`?t:n,l),e.restore())}if(a&&(a.age+=s)>2.1&&(a=void 0),a){let t=j(Math.min(a.age/.14,(2.1-a.age)/.36));e.save(),e.globalAlpha=t,e.translate(i-(l?12:22)+42*(1-t)**2,i<1280?156:146),Ce(e,a.title,a.detail,a.positive,i),e.restore()}let d=i<1280&&!!a;d!==e.canvas.hasAttribute(`data-announcing`)&&e.canvas.toggleAttribute(`data-announcing`,d)}return{spawn:s,announce:c,auto:e=>o(`auto`,e),draw:l,reset(){r.length=0,a=void 0,i=-1}}}var Ee={Q:{core:`#fff8e7`,glow:`#e3bc70`},W:{core:`#f59e0b`,glow:`#d4523b`},E:{core:`#f5db95`,glow:`#c8a25a`},R:{core:`#fff8e7`,glow:`#b84231`}};function De(e,t,n,r){if(!n){r.push(t);return}let i={x:(e.x+t.x)/2+(Math.random()-.5)*(t.y-e.y)*.31,y:(e.y+t.y)/2};De(e,i,n-1,r),De(i,t,n-1,r)}function Oe(e,t,n){let r=[{x:0,y:0}];De(r[0],{x:0,y:1},5,r);for(let t of r)t.x+=e*Math.sin(Math.PI*t.y);let i=[{points:r,ink:t,width:n}];for(let e of[7,15,21]){let a=r[e],o=[a];De(a,{x:a.x+(e===15?-1:1)*(.09+Math.random()*.12),y:a.y+.21},3,o),i.push({points:o,ink:t,width:n*.4})}return i}function M(e,t,n,r,i,a=1){let o=Math.hypot(n.x-t.x,n.y-t.y);e.beginPath(),e.lineJoin=`bevel`;for(let i of r.points){if(i.y>a)break;e.lineTo(t.x+(n.x-t.x)*i.y+o*i.x,t.y+(n.y-t.y)*i.y)}let s=e.globalAlpha;e.strokeStyle=r.ink.glow,e.globalAlpha=s*.16,e.lineWidth=6*r.width*i,e.stroke(),e.globalAlpha=s*.8,e.lineWidth=2.5*r.width*i,e.stroke(),e.globalAlpha=s,e.strokeStyle=r.ink.core,e.lineWidth=r.width*i,e.stroke()}function ke(e){let t=[],n={x:0,y:0},r={x:0,y:0},i=Oe(0,{glow:`#b84231`,core:`#ff7152`},2);function a(e,n,r=1,i=!1){let a=Oe(r>=.8?.05:0,Ee[n],2.6);i&&a.push(...Oe(-.085,Ee.R,1.65),...Oe(.19,Ee.Q,1.8)),t.length>=28&&t.shift(),t.push({from:e.clone(),paths:a,age:0,strength:r,heavy:i})}function o(a,o,s,c,l,u,d){if(e(s,n)){if(a.save(),t.some(e=>e.heavy&&e.age<.072)&&(a.fillStyle=`rgba(13,11,9,0.26)`,a.fillRect(0,0,u,d)),a.globalCompositeOperation=`lighter`,l>0&&e(c,r)){a.globalAlpha=.5+l*.5,a.strokeStyle=`#d4523b`,a.lineWidth=2.5,a.beginPath(),a.arc(n.x,n.y,30+(1-l)*55,0,Math.PI*2),a.stroke();for(let e of i)M(a,n,r,e,.85,Math.min(1,l*1.12))}for(let i=t.length-1;i>=0;i--){let s=t[i],c=s.age/.36;if(c>=1){t.splice(i,1);continue}if(s.age+=o,!e(s.from,r))continue;a.globalAlpha=Math.min(1,(1-c)*1.55)*Math.min(1,s.strength);for(let e of s.paths)M(a,r,n,e,s.strength);let l=(18+78*c)*s.strength;if(a.strokeStyle=s.paths[0].ink.glow,a.lineWidth=2.5*(1-c),a.beginPath(),a.arc(n.x,n.y,l,0,2*Math.PI),a.stroke(),s.strength<.8)continue;let u=a.createRadialGradient(n.x,n.y,0,n.x,n.y,56);u.addColorStop(0,`#fff8e7`),u.addColorStop(.36,`#e3bc70a0`),u.addColorStop(1,`#b8423100`),a.fillStyle=u,a.fillRect(n.x-56,n.y-56,112,112),a.strokeStyle=`#e3bc70`,a.beginPath();for(let e=0;e<21;e++){let t=e*2.4,r=Math.cos(t),i=Math.sin(t),o=(.55+e%6*.17)*l;a.moveTo(n.x+r*o,n.y+i*o),a.lineTo(n.x+r*(o+4+e%5*3),n.y+i*(o+4+e%5*3))}a.stroke()}a.restore()}}return{strike:a,draw:o,clear:()=>{t.length=0}}}var Ae=`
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
`;function Me(){let e=new p,t=new o(11.5,64,36,0,Math.PI*2,0,Math.PI/2),n={uTime:{value:0},uCrackProgress:{value:0}},r=new i({uniforms:n,vertexShader:Ae,fragmentShader:je,side:2,transparent:!0,depthWrite:!1,fog:!1}),a=new h(t,r);a.position.set(0,.2,.5),a.rotation.x=-1.42,a.renderOrder=0,e.add(a);let s=new S(.42,.14,3);s.rotateX(Math.PI/2);let c=new C({color:3745561,metalness:.88,roughness:.25,emissive:new x(16749824),emissiveIntensity:2.2,side:2,fog:!1}),l=new ee(s,c,E);l.instanceMatrix.setUsage(b),l.visible=!1,l.frustumCulled=!1,l.renderOrder=4,e.add(l);let u=new x;for(let e=0;e<E;e++){let t=e%5;t===0?u.setHex(16765503):t===1?u.setHex(16733440):t===2?u.setHex(13914683):u.setHex(4996658),l.setColorAt(e,u)}l.instanceColor&&(l.instanceColor.needsUpdate=!0);let d=T(E,9.2),f=!1,m=0,g=new se,_=e=>{for(let t=0;t<E;t++){let n=le(d,t,e,me);g.position.set(n.x,n.y,n.z),g.rotation.set(n.rx,n.ry,n.rz),g.scale.setScalar(n.scale),g.updateMatrix(),l.setMatrixAt(t,g.matrix)}l.instanceMatrix.needsUpdate=!0},v=()=>{d=T(E,9.2),f=!0,m=0,a.visible=!1,l.visible=!0,_(0)};return{group:e,domeMesh:a,shatterInstancedMesh:l,update:(e,t,r)=>{n.uTime.value=e;let i=Math.max(0,Math.min(1,r));n.uCrackProgress.value=i,i>=1&&!f&&v(),f&&(m+=t,_(m),m>=2.4&&(l.visible=!1))},triggerSkyShatter:v,resetSkyDome:()=>{f=!1,m=0,a.visible=!0,l.visible=!1,n.uCrackProgress.value=0},isShattered:()=>f,getFragmentCount:()=>E,dispose:()=>{t.dispose(),r.dispose(),s.dispose(),c.dispose(),l.dispose()}}}var Ne=O(),Pe=24,Fe=.15,Ie=6,N={Q:`thunder`,W:`fire`,E:`gravity`,R:`mystic`,thunder:`thunder`,fire:`fire`,gravity:`gravity`,mystic:`mystic`},Le={hero:{gold:`#e0c184`,rim:`#c8a25a`,glow:`#18140f`,gem:`#e0c184`,text:`#f6f0e4`,bg1:`rgba(28, 24, 20, 0.95)`,bg2:`rgba(13, 11, 9, 0.97)`},thunder:{gold:`#d2aa69`,rim:`#9a663c`,glow:`#18140f`,gem:`#e3bc70`,text:`#ece5d8`,bg1:`rgba(26, 23, 20, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`},fire:{gold:`#e8b684`,rim:`#c86a3a`,glow:`#18140f`,gem:`#de8b5b`,text:`#f6f0e4`,bg1:`rgba(30, 20, 15, 0.94)`,bg2:`rgba(14, 10, 8, 0.97)`},mystic:{gold:`#a8ccb7`,rim:`#628d76`,glow:`#18140f`,gem:`#7eb394`,text:`#ece5d8`,bg1:`rgba(20, 24, 20, 0.94)`,bg2:`rgba(12, 11, 9, 0.97)`},gravity:{gold:`#e0c184`,rim:`#b08b46`,glow:`#18140f`,gem:`#c8a25a`,text:`#f6f0e4`,bg1:`rgba(26, 21, 16, 0.94)`,bg2:`rgba(13, 11, 9, 0.97)`}},Re={Q:{skyPrimary:`#142042`,skySecondary:`#234c88`,crack:`#38d9ff`,aurora:`#7ce8ff`,cloud:`#9edbff`,dirLight:`#8ee6ff`,fog:`#141e38`,ember:`#ffd166`,furnaceGlow:`#e88b3c`},W:{skyPrimary:`#34110c`,skySecondary:`#732314`,crack:`#ff7b29`,aurora:`#ff964f`,cloud:`#ffb078`,dirLight:`#ff8d47`,fog:`#2b110d`,ember:`#ff8a3d`,furnaceGlow:`#ff5d2a`},E:{skyPrimary:`#291c0c`,skySecondary:`#5e4016`,crack:`#fbbf24`,aurora:`#ffd46b`,cloud:`#ffe096`,dirLight:`#ffd270`,fog:`#24190c`,ember:`#fbbf24`,furnaceGlow:`#e59a2e`},R:{skyPrimary:`#0d2822`,skySecondary:`#1c5446`,crack:`#5eead4`,aurora:`#8cf0c8`,cloud:`#a8f0d8`,dirLight:`#94ebca`,fog:`#0f241f`,ember:`#7cf2c4`,furnaceGlow:`#d99848`}},ze=`
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Be=`
  uniform float uTime;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uCrackColor;
  uniform float uCrackProgress;
  uniform float uFlash;
  uniform float uPortraitBoost;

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

    // Portrait 9:16 luminous sky ribbons & warm lower furnace horizon (zero dead black zones)
    if (uPortraitBoost > 0.01) {
      float band1 = sin(dir.x * 5.6 + dir.y * 3.2 + uTime * 0.42) * 0.5 + 0.5;
      float band2 = cos(dir.x * 8.4 - dir.y * 5.0 - uTime * 0.31) * 0.5 + 0.5;
      float upperSkyMask = smoothstep(0.02, 0.58, dir.y);
      float ribbon = pow(band1 * 0.62 + band2 * 0.38, 1.45);
      col += mix(uSecondaryColor, uCrackColor, 0.62) * upperSkyMask * (0.24 + ribbon * 0.42 + uFlash * 0.28) * uPortraitBoost;

      // Subtle high-sky celestial lightning sheen
      float boltPulse = pow(max(0.0, sin(uTime * 1.9 + dir.x * 3.0) * sin(uTime * 3.7 - dir.y * 4.5)), 6.0);
      col += mix(uCrackColor, vec3(1.0, 0.95, 0.82), 0.5) * smoothstep(0.16, 0.62, dir.y) * boltPulse * 0.32 * uPortraitBoost;

      // Warm illuminated furnace hearth glow across the lower 65%-100% amphitheater zone
      float lowerMask = smoothstep(0.14, -0.45, dir.y);
      float hearthWave = 0.82 + 0.18 * sin(uTime * 2.6 + dir.x * 4.0);
      vec3 furnaceWarmth = mix(vec3(0.36, 0.15, 0.06), uCrackColor * 0.45 + vec3(0.24, 0.11, 0.05), 0.35);
      col += furnaceWarmth * lowerMask * hearthWave * uPortraitBoost;
    }

    // Crisp pinpoint stars high in night sky (never cluttering the mountains)
    vec3 grid = dir * 165.0;
    vec3 cell = floor(grid);
    vec3 local = fract(grid) - 0.5;
    float starRand = hash31(cell);
    if (starRand > 0.986 && dir.y > 0.14) {
      float d = length(local);
      float dotAlpha = smoothstep(0.11, 0.015, d);
      float twinkle = 0.5 + 0.5 * sin(uTime * 2.4 + starRand * 120.0);
      col += vec3(1.0, 0.84, 0.58) * dotAlpha * twinkle * (0.55 + 0.35 * uPortraitBoost);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`,Ve=`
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
`,He=`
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
`;function Ue(){return Array.from({length:Pe},(e,t)=>{let n=Math.floor(t/2);return{facing:t%2?-1:1,x:0,y:0,z:-3-Math.floor(n/3)*1.1,scale:1,phase:n%2*.5,isReal:!1,name:``,stance:`Q`}})}function We(e,t,n,r,i=`thunder`,a=!1,o=!0){if(!r||!r.trim())return;e.save(),e.translate(t,n);let s=N[i]||`thunder`,c=a?Le.hero:Le[s]||Le.thunder;e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`;let l=e.measureText(r).width,u=Math.max(a?144:114,l+(a?18:14)*2),d=a?24:21,f=u*.5,p=d*.5;o||(e.globalAlpha=.55);let m=a?8:6,h=a?7:5;e.save();let g=e.createLinearGradient(0,-p,0,p);g.addColorStop(0,c.bg1),g.addColorStop(1,c.bg2),e.fillStyle=g,e.beginPath(),e.moveTo(-f+m,-p),e.lineTo(f-m,-p),e.lineTo(f,-p+m),e.lineTo(f+h,0),e.lineTo(f,p-m),e.lineTo(f-m,p),e.lineTo(-f+m,p),e.lineTo(-f,p-m),e.lineTo(-f-h,0),e.lineTo(-f,-p+m),e.closePath(),e.fill(),e.strokeStyle=o?c.rim:`rgba(166, 156, 142, 0.42)`,e.lineWidth=a?1.6:1.1,e.stroke(),e.restore(),o&&(e.save(),e.fillStyle=c.gold,e.beginPath(),e.moveTo(0,-p-(a?4.5:3.5)),e.lineTo(a?4:3,-p),e.lineTo(0,-p+(a?4:3)),e.lineTo(-(a?4:3),-p),e.closePath(),e.fill(),e.fillStyle=c.gem,e.beginPath(),e.arc(-f-1.5,0,a?2.2:1.8,0,Math.PI*2),e.arc(f+1.5,0,a?2.2:1.8,0,Math.PI*2),e.fill(),e.restore()),e.save(),e.font=a?`700 14.5px "Lora", serif`:`700 12.5px "Lora", serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=o?c.text:`rgba(166, 156, 142, 0.78)`,e.fillText(r,0,1),e.restore(),e.restore()}function Ge(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{let r=e;r.geometry&&t.add(r.geometry);let i=r.material;Array.isArray(i)?i.forEach(e=>n.add(e)):i&&n.add(i)}),n.forEach(e=>{let t=e;[t.map,t.normalMap,t.roughnessMap,t.metalnessMap,t.emissiveMap,t.alphaMap].forEach(e=>{e&&r.add(e)}),t.uniforms&&Object.values(t.uniforms).forEach(e=>{e?.value instanceof y&&r.add(e.value)}),e.dispose()}),r.forEach(e=>e.dispose()),t.forEach(e=>e.dispose())}function Ke(e,t,n,r){if(n<=0||r<=0){e.needsUpdate=!0;return}let i=e.itemSize;e.clearUpdateRanges();let a=Math.min(n,r-t);a>0&&e.addUpdateRange(t*i,a*i);let o=n-a;o>0&&e.addUpdateRange(0,o*i),e.needsUpdate=!0}var qe=(0,k.forwardRef)(function({bossHp:e,bossMaxHp:t,activeStance:y,gameState:S,playerName:T=``,onHeroStrikeAction:E,className:le=``,equippedSkinId:me=`skin_default`,autoForgeGolemActive:O=!1,qualityTier:xe,vaultId:A,counterClock:Se,onWebGLUnavailable:j},Ce){let we=(0,k.useRef)(null),De=(0,k.useRef)(null),Oe=(0,k.useRef)(null),M=(0,k.useMemo)(()=>xe??D(),[xe]),Ae=(0,k.useRef)(e),je=(0,k.useRef)(t),N=(0,k.useRef)(y),Le=(0,k.useRef)(S),qe=(0,k.useRef)(T),Je=(0,k.useRef)(me),Ye=(0,k.useRef)(Se),Xe=(0,k.useRef)(O),Ze=(0,k.useRef)(A),P=(0,k.useRef)(M),F=(0,k.useRef)(E),Qe=(0,k.useRef)(j);Ae.current=e,je.current=t,N.current=y,Le.current=S,qe.current=T,Je.current=me,Ye.current=Se,Xe.current=O,Ze.current=A,P.current=M,F.current=E,Qe.current=j;let $e=(0,k.useRef)(null),et=(0,k.useRef)(null),tt=(0,k.useRef)(null),nt=(0,k.useRef)(null),rt=(0,k.useRef)(null),it=(0,k.useRef)(null),at=(0,k.useRef)(null),ot=(0,k.useRef)(null),st=(0,k.useRef)(null),ct=(0,k.useRef)(null),I=(0,k.useRef)(0);(0,k.useImperativeHandle)(Ce,()=>({triggerHeroStrike:(e=!1)=>{$e.current?.(e)},triggerThunderStorm:(e=6,t=2)=>{et.current?.(e,t)},triggerPeerWave:()=>{tt.current?.()},triggerRemotePeerStrike:e=>{nt.current?.(e)},updateRemotePeers:e=>{rt.current?.(e)},spawnCombatNumber:(e,t,n,r,i,a)=>{it.current?.(e,t,n,r,i,a)},spawnCombatText:(e,t,n,r,i)=>{at.current?.(e,t,n,r,i)},triggerAutoForgeStrike:e=>{ot.current?.(e)},reset:()=>{st.current?.()}}),[]);let lt=(0,k.useCallback)((e,t)=>{if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body&&document.activeElement.blur(),typeof e==`number`&&typeof t==`number`&&we.current){let n=we.current.getBoundingClientRect();ct.current?.(e-n.left,t-n.top)}(Le.current===`playing`||Le.current===`title`)&&F.current?.(!1)},[]),ut=(0,k.useCallback)(e=>{I.current=performance.now();let t=e.touches[0]||e.changedTouches[0];lt(t?.clientX,t?.clientY)},[lt]),dt=(0,k.useCallback)(e=>{performance.now()-I.current<450||lt(e.clientX,e.clientY)},[lt]);return(0,k.useEffect)(()=>{let e=we.current,t=De.current,y=Oe.current;if(!e||!t||!y)return;if(!ve()){Qe.current?.();return}let S=he[P.current],T;try{T=new ie({canvas:t,antialias:P.current===`high`,alpha:!1,powerPreference:`high-performance`})}catch{Qe.current?.();return}let E=y.getContext(`2d`),le=!1,me=!1,D=null,O=0,k=e=>{e.preventDefault(),me=!0,D!==null&&window.clearTimeout(D),D=window.setTimeout(()=>{me&&!le&&Qe.current?.()},4e3)},xe=()=>{D!==null&&(window.clearTimeout(D),D=null),me=!1,pt(),Gr=performance.now(),O=requestAnimationFrame(Zr)};t.addEventListener(`webglcontextlost`,k),t.addEventListener(`webglcontextrestored`,xe),T.outputColorSpace=c,T.toneMapping=4,T.toneMappingExposure=1.16;let A=`./`.endsWith(`/`)?`./`:`.//`,Se=`./`.endsWith(`/`)?`./`:`.//`,j=()=>{let e=Ze.current??fe.find(e=>e.maxHp===je.current)?.id??1;return ge(e)},Ce=j(),M=new a,Ne=new ae(Ce.fogHex,.017);M.fog=Ne;let F=Math.max(320,e.clientWidth||window.innerWidth),I=Math.max(320,e.clientHeight||window.innerHeight),lt=new v(0,1.35,11.2),ut=new v(0,2.35,-2),dt=new v(.24,.94,12.2),ft=new v(.24,1.56,-2),L=new d(36,F/I,.1,200);L.position.copy(lt),L.lookAt(ut);let pt=()=>{if(!e||me)return;F=Math.max(320,e.clientWidth||window.innerWidth),I=Math.max(320,e.clientHeight||window.innerHeight);let t=he[P.current].maxDpr,n=Math.min(t,window.devicePixelRatio||1);T.setPixelRatio(n),T.setSize(F,I,!1),L.aspect=F/I,L.updateProjectionMatrix(),(y.width!==Math.floor(F*n)||y.height!==Math.floor(I*n))&&(y.width=Math.floor(F*n),y.height=Math.floor(I*n))};pt();let mt=new ResizeObserver(pt);mt.observe(e);let ht=new n,gt=[],R=(e,t=!0,n)=>{let r=e.startsWith(`/`)?e.slice(1):e,i=ht.load(`${A}${r}`,e=>{le||n?.(e)});return i.colorSpace=t?c:``,i.anisotropy=P.current===`high`?4:1,gt.push(i),i},z={uTime:{value:0},uPrimaryColor:{value:new x(Ce.skyPrimaryHex)},uSecondaryColor:{value:new x(Ce.skySecondaryHex)},uCrackColor:{value:new x(Ce.crackHex)},uCrackProgress:{value:0},uFlash:{value:0},uPortraitBoost:{value:0}},_t=new o(58,48,32),vt=new i({uniforms:z,vertexShader:ze,fragmentShader:Be,side:1,depthWrite:!1,fog:!1}),yt=new h(_t,vt);yt.renderOrder=-4,M.add(yt);let B=Me();B.group.position.set(0,1.2,-9.5),B.group.scale.setScalar(1.55),B.domeMesh.renderOrder=3,M.add(B.group);let bt=new w(42,18),xt=R(`assets/art/sky_aurora_nebula.webp`,!0),St=new l({map:xt,transparent:!0,opacity:.62,blending:2,depthWrite:!1,fog:!1}),Ct=new h(bt,St);Ct.position.set(0,7.6,-29),Ct.renderOrder=-3,M.add(Ct);let wt=[`pristine`,`incipient`,`spreading`,`severe`,`cataclysm`,`shattered`],Tt=new l({transparent:!0,opacity:.4,depthWrite:!1,fog:!1,blending:2}),V=new h(new w(26,234/16),Tt);V.position.set(0,5.2,-25),V.renderOrder=-2,V.visible=!1,M.add(V);let Et=-1,Dt=[.15,.35,.55,.75,.95];function Ot(e){let t=0;for(;t<Dt.length&&e>=Dt[t];)t++;if(t===Et)return;Et=t;let n=`sky_state_`+(t+1)+`_`+wt[t]+`.webp`;ht.load(A+`assets/art/sky_states/`+n,e=>{le||Et!==t?e.dispose():(e.colorSpace=c,e.repeat.set(2/3,2/3),e.offset.set(1/6,1/6),Tt.map?.dispose(),Tt.map=e,Tt.opacity=t===0?.08:.55,Tt.needsUpdate=!0,V.visible=!0)})}let kt=new w(66.4/9,4.15),At=R(`assets/art/sky_celestial_moon.webp`,!0),jt=new l({map:At,transparent:!0,opacity:.92,blending:2,depthWrite:!1,fog:!1}),Mt=new h(kt,jt);Mt.position.set(8.5,7.6,-27),Mt.renderOrder=-2,M.add(Mt);let Nt=new w(15.5,139.5/16),Pt=R(`assets/art/bg_floating_temple.webp`,!0),Ft=new l({map:Pt,transparent:!0,opacity:.65,depthWrite:!1}),It=new h(Nt,Ft);It.position.set(-7.2,5.2,-23),It.renderOrder=-1,M.add(It);let Lt=new w(40,14),Rt=R(`assets/art/sky_drifting_clouds.webp`,!0),zt=new l({map:Rt,color:15318163,transparent:!0,opacity:.24,blending:2,depthWrite:!1}),Bt=new h(Lt,zt);Bt.position.set(0,3.6,-15),Bt.renderOrder=0,M.add(Bt);let Vt=new m(15919317,2235157,1.55);M.add(Vt);let Ht=e=>e.vaultId===3?`#e3bc70`:e.directionalHex,Ut=new f(Ht(Ce),1.3);Ut.position.set(1.5,9.5,4.5),M.add(Ut);let Wt=new f(16774108,1.38);Wt.position.set(.35,2.2,6.5),M.add(Wt);let Gt=new s(15039546,2.8,14,1.4);Gt.position.set(-2.05,1.15,.95),M.add(Gt);let Kt=new s(14726506,.55,10,1.5);Kt.position.set(.46,1.1,1.2),M.add(Kt);let qt=new w(36,18),Jt=1,Yt=R(`assets/art/bg_distant_mountains_clean.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&(Jt=36*(t.height/t.width)/18,H.scale.set(1,Jt,1))}),Xt=new l({map:Yt,color:15318934,transparent:!0,alphaTest:.05,depthWrite:!1}),H=new h(qt,Xt);H.position.set(0,2.25,-18),H.renderOrder=1,M.add(H);let Zt=new w(22,12.28),Qt=R(`assets/art/grand_amphitheater_terraces.webp`,!0),$t=new l({color:14725761,map:Qt,transparent:!0,alphaTest:.05}),en=new h(Zt,$t);en.position.set(0,1.15,-8),en.renderOrder=2,M.add(en);let tn=new p;tn.position.set(0,0,0),M.add(tn);let nn=new w(4.8,2.4),rn=R(`assets/art/altar_platform.webp`,!0,e=>{let t=e.image;t&&t.width>0&&t.height>0&&on.scale.set(1,4.8*(t.height/t.width)/2.4,1)}),an=new l({map:rn,transparent:!0,alphaTest:.05}),on=new h(nn,an);on.position.set(0,-.58,-.06),on.rotation.x=-.14,on.renderOrder=3,tn.add(on);let sn=new oe(.45,.92,48),cn=new l({color:13148762,transparent:!0,opacity:.35,blending:2,depthWrite:!1,side:2}),ln=new h(sn,cn);ln.position.set(.08,.02,.25),ln.rotation.x=-Math.PI*.44,ln.renderOrder=4,tn.add(ln);let un=new w(1.15,1.35),dn=1,fn=R(`assets/art/celestial_furnace.webp`,!0,e=>{let t=e.image;if(t&&t.width>0&&t.height>0){dn=1.15*(t.height/t.width)/1.35;for(let e of[mn,hn])e.scale.set(1,dn,1),e.position.y=-.28+1.35*dn/2}}),pn=new l({map:fn,transparent:!0,alphaTest:.05}),mn=new h(un,pn);mn.position.set(-2.05,.48,.12),mn.renderOrder=5,M.add(mn);let hn=new h(un,pn);hn.position.set(2.05,.48,.12),hn.renderOrder=5,M.add(hn);let gn={lightning:R(`assets/art/props/prop_anvil_lightning_dragon.webp`,!0),fire:R(`assets/art/props/prop_anvil_fire_bagua.webp`,!0),mountain:R(`assets/art/props/prop_anvil_mountain_stone.webp`,!0)},_n=new w(1.14,.7),vn=new C({map:gn.lightning,transparent:!0,alphaTest:.05,roughness:.34,metalness:.62}),yn=new h(_n,vn);yn.position.set(.36,.23,.36),yn.renderOrder=13,M.add(yn);let bn=Ue(),xn=new Float32Array(Pe).fill(-1),Sn=new Map,Cn=R(`assets/art/peer_ink_forger_strip.webp`),wn=new w(1,1);wn.translate(0,236/256-.5,0);let Tn=new Float32Array(96),En=new Float32Array(Pe).fill(1),Dn=new Float32Array(Pe).fill(0),On=new ne(Tn,4);On.setUsage(b);let kn=new ne(En,1);kn.setUsage(b);let An=new ne(Dn,1);An.setUsage(b),wn.setAttribute(`aUvRect`,On),wn.setAttribute(`aFacing`,kn),wn.setAttribute(`aAlpha`,An);let jn=e=>{e.customProgramCacheKey=()=>`celestial-forge-peer-instanced-v1`,e.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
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
            diffuseColor.rgb *= mix(0.68, 1.65, step(0.95, vPeerAlpha));`)}},Mn=new l({map:Cn,transparent:!0,alphaTest:.03,depthWrite:!1});jn(Mn);let U=new ee(wn,Mn,Pe);U.instanceMatrix.setUsage(b),U.frustumCulled=!1,U.renderOrder=7;let W=new se;W.scale.set(0,0,0),W.updateMatrix();for(let e=0;e<Pe;e++)U.setMatrixAt(e,W.matrix);U.instanceMatrix.needsUpdate=!0,M.add(U);let Nn=document.createElement(`canvas`);Nn.width=Nn.height=128;let Pn=Nn.getContext(`2d`),Fn=Pn.createRadialGradient(64,64,0,64,64,64);Fn.addColorStop(0,`#ffffff`),Fn.addColorStop(.5,`#ffffffd9`),Fn.addColorStop(1,`#ffffff00`),Pn.fillStyle=Fn,Pn.fillRect(0,0,128,128);let In=new _(Nn),Ln=new l({map:In,color:854793,transparent:!0,depthWrite:!1}),Rn=new w(1,.16),G=new ee(Rn,Ln,25);G.frustumCulled=!1,G.renderOrder=6,M.add(G);let zn=new l({map:In,color:15239996,transparent:!0,opacity:.34,blending:2,depthWrite:!1,fog:!1}),Bn=new h(new w(11.5,8.8),zn);Bn.position.set(.2,-2.55,-2.4),Bn.renderOrder=3,Bn.visible=!1,M.add(Bn);let Vn=new p;Vn.position.set(-.48,.04,.3),M.add(Vn);let Hn=new Map,Un=2.5872,Wn=new w(Un*.75,Un);Wn.translate(0,(442/480-.5)*Un,0);let Gn=R(pe.skin_default.spritesheetPath,!0);Gn.repeat.set(1/6,1),Hn.set(`skin_default`,Gn);let Kn=new C({map:Gn,transparent:!0,alphaTest:.05,roughness:.6,metalness:.15,side:2}),qn=new h(Wn,Kn);qn.position.set(0,0,.02),qn.renderOrder=12,Kn.emissiveMap=Gn,Vn.add(qn);let Jn=e=>{let t=Hn.get(e);if(t)return t;let n=pe[e]?.spritesheetPath??`assets/art/skins/${e}/spritesheet_strip.webp?v=20261226_v2`,r=n.startsWith(`/`)?n.slice(1):n,i=ht.load(`${Se}${r}`);return i.colorSpace=c,i.repeat.set(1/6,1),i.wrapS=u,i.wrapT=u,Hn.set(e,i),gt.push(i),i},Yn=new p;Yn.position.set(1.28,.92,.42),Yn.visible=Xe.current,M.add(Yn);let Xn=new w(.46,.46),Zn=R(`assets/art/props/prop_altar_daoist_marker.webp`,!0),Qn=new l({map:Zn,color:14924912,transparent:!0,opacity:.92,blending:2,depthWrite:!1,side:2}),$n=new h(Xn,Qn);Yn.add($n);let er=new oe(.24,.29,32),tr=new l({color:16498468,transparent:!0,opacity:.75,blending:2,depthWrite:!1,side:2}),nr=new h(er,tr);Yn.add(nr);let rr=new p,ir=new w(.32,.32),ar=R(`assets/art/items/item_hammer.webp`,!0),or=new l({map:ar,blending:2,depthWrite:!1,color:16769702,transparent:!0,opacity:.95,side:2}),sr=new h(ir,or);sr.position.set(-.08,.14,.02),rr.add(sr),rr.position.set(-.14,.02,.05),Yn.add(rr);let K=ye(S.sparkCount),cr=new re,lr=new te(K.positions,3),ur=new te(K.velocities,3),dr=new te(K.lifetimes,2),fr=new te(K.colors,3),pr=new te(K.sizes,1);lr.setUsage(b),ur.setUsage(b),dr.setUsage(b),fr.setUsage(b),pr.setUsage(b),cr.setAttribute(`position`,lr),cr.setAttribute(`aVelocity`,ur),cr.setAttribute(`aLifetime`,dr),cr.setAttribute(`aColor`,fr),cr.setAttribute(`aSize`,pr);let mr={uTime:{value:0},uGravity:{value:ce},uPixelRatio:{value:Math.min(S.maxDpr,window.devicePixelRatio||1)}},hr=new i({uniforms:mr,vertexShader:Ve,fragmentShader:He,transparent:!0,depthWrite:!1,blending:2}),gr=new r(cr,hr);gr.frustumCulled=!1,gr.renderOrder=16,M.add(gr);let _r=Te(A),vr=[],yr=[],br=Array.from({length:28},(e,t)=>({xNorm:(t*.37+.11)%.92+.04,yNorm:.6+t*.23%.44,speed:.055+t%5*.018,driftPhase:t*1.37,radius:1.4+t%4*.75,warmBias:t%3!=0})),xr=new v,Sr=(e,t)=>(xr.copy(e).project(L),xr.z>1?!1:(t.x=(xr.x*.5+.5)*F,t.y=(-xr.y*.5+.5)*I,!0)),q=0,Cr=-1,wr=!1,Tr=-1,J=0,Er=0,Y=0,Dr=`#c8a25a`,X=0,Or=0,kr=0,Ar=0,jr=0,Mr=t=>{let n=e.getBoundingClientRect(),r=((t.clientX-n.left)/Math.max(1,F)-.5)*2,i=((t.clientY-n.top)/Math.max(1,I)-.5)*2;Or=Math.max(-1,Math.min(1,r)),kr=Math.max(-1,Math.min(1,i))};window.addEventListener(`mousemove`,Mr);let Z=new v(.18,.56,.36),Nr=new v(0,4.3,-8.5),Pr=ke(Sr),Fr=0,Ir=new p;M.add(Ir);function Lr(e,t,n,r){let i=new l({map:R(`assets/art/boss/`+e+`.webp`),transparent:!0,depthWrite:!1,fog:!1}),a=new h(new w(t,t/n),i);return a.renderOrder=r,a.position.z=(r-6)*.02,Ir.add(a),a}let Rr=Lr(`boss_vault1_taotie`,6.8,4/3,4),zr=Lr(`celestial_seal_ring`,1.86,1,5),Br=Lr(`boss_core_emblem`,1.04,1,6),Vr=new h(new w(8.2,6),new l({map:In,blending:2,transparent:!0,depthWrite:!1,fog:!1}));Vr.position.y=1.45,Vr.renderOrder=3,Ir.add(Vr);let Hr=(e,t,n,r)=>{if(K.count<=0)return;let i=be(K,{origin:e,quality:t,currentTime:q,customCount:r});if(i.count<=0)return;let a=n??Z;for(let e=0;e<i.count;e++){let t=(i.startIndex+e)%K.count*3;K.positions[t]+=a.x,K.positions[t+1]+=a.y-.37,K.positions[t+2]+=a.z}Ke(lr,i.startIndex,i.count,K.count),Ke(ur,i.startIndex,i.count,K.count),Ke(dr,i.startIndex,i.count,K.count),Ke(fr,i.startIndex,i.count,K.count),Ke(pr,i.startIndex,i.count,K.count)},Ur=e=>Ee[e]||Ee.Q;function Wr(e,t,n,r=!1){Pr.strike(e,Object.hasOwn(Ee,t)?t:`Q`,n,r),Fr=Math.max(Fr,n),X=Math.max(X,n*.45)}ct.current=(e,t)=>{let n=Ur(N.current);yr.length>=8&&yr.shift(),yr.push({x:e,y:t,radius:10,maxRadius:65,alpha:.85,color:n.glow}),_e.playStrike()},$e.current=(e=!1)=>{let t=Ur(N.current),n=e||N.current===`R`;Cr=0,wr=n,J=Math.max(J,n?.38:.16),Er=Math.max(Er,n?.85:.25),Y=Fe,Dr=n?Ee.R.glow:t.glow,X=n?1:.55,Hr(`SELF`,n?`PERFECT`:`GREAT`,Z),Wr(Z,N.current,n?1.2:1,n);let r={x:F*.5,y:I*.65};Sr(Z,r),vr.length>=10&&vr.shift(),vr.push({x:r.x,y:r.y,radius:12,maxRadius:N.current===`E`?136:n?98:74,alpha:1,color:t.glow})},et.current=(e=4,t=1.6)=>{Cr=0,J=Math.max(J,.44),Er=1,Y=Fe,Dr=`#c8a25a`,X=1.6,Hr(`SELF`,`PERFECT`,Z,Math.min(220,K.count)),Wr(Z,N.current,Math.min(1.5,t*.8),e>1)},tt.current=()=>{let e=!1;bn.forEach((t,n)=>{if(!t.isReal)return;e=!0,xn[n]=0;let r=new v(t.x,t.y+.35,t.z);Hr(`PEER`,`GREAT`,r,24),Wr(r,t.stance,.64)}),e&&(J=Math.max(J,.22),X=Math.max(X,.85))},rt.current=e=>{Sn.clear(),bn.forEach((t,n)=>{let r=e[n];r?(Sn.set(r.peerId,n),t.isReal=!0,t.name=`★ ${r.name}`,t.stance=r.stance):(t.isReal=!1,t.name=``)})},nt.current=e=>{let t=Sn.get(e.peerId);if(t===void 0)return;xn[t]=0;let n=bn[t],r=new v(n.x+n.facing*.22,n.y+.35,n.z);Hr(`PEER`,e.isCrit?`PERFECT`:`NORMAL`,r,20),Wr(r,e.stance,e.isCrit?.75:.58)},it.current=_r.spawn,at.current=_r.announce,ot.current=e=>{Tr=0,Wr(Z,`E`,.52),Y=Math.max(Y,Fe*.75),Dr=`#e3bc70`,Hr(`PEER`,`GREAT`,Z,22);let t={x:F*.55,y:I*.65};Sr(Z,t),vr.push({x:t.x+14,y:t.y,radius:8,maxRadius:48,alpha:.75,color:`#e3bc70`}),e>0&&_r.auto(e)},st.current=()=>{Cr=-1,wr=!1,Tr=-1,J=0,Er=0,Y=0,X=0,_r.reset(),vr.length=0,yr.length=0,B.resetSkyDome(),Pr.clear(),Fr=0;for(let e=0;e<K.count;e++)K.lifetimes[e*2]=-100;dr.needsUpdate=!0};let Gr=performance.now(),Kr=P.current,qr=null,Jr=new x,Yr=new x,Q=new x,$={x:0,y:0},Xr=new v,Zr=e=>{if(le||me)return;if(typeof document<`u`&&document.hidden){Gr=e,O=requestAnimationFrame(Zr);return}P.current!==Kr&&(Kr=P.current,pt());let t=Math.min(.05,Math.max(.001,(e-Gr)/1e3));if(Gr=e,Le.current===`paused`){O=requestAnimationFrame(Zr);return}let n=t;q+=n;let r=he[P.current],i=N.current,a=j(),o=F/I,s=o<.85,c=qr!==s;qr=s;let l=c?1:.08,u=Re[i]||Re.Q,d=Math.max(1,je.current),f=Math.max(0,Math.min(1,1-Ae.current/d)),p=s?Math.max(f,.24):f;Ot(f),Yr.set(s?u.fog:a.fogHex),Ne.color.lerp(Yr,l),Ne.density=s?.01:.017,z.uTime.value=q,z.uPrimaryColor.value.lerp(Q.set(s?u.skyPrimary:a.skyPrimaryHex),l),z.uSecondaryColor.value.lerp(Q.set(s?u.skySecondary:a.skySecondaryHex),l),z.uCrackColor.value.lerp(Q.set(s?u.crack:a.crackHex),l),z.uCrackProgress.value=p,z.uFlash.value=X,z.uPortraitBoost.value=+!!s,f<.95&&B.isShattered()&&B.resetSkyDome(),s?(B.group.position.set(.15,3.8,-9.5),B.group.scale.setScalar(1.78)):(B.group.position.set(0,1.2,-9.5),B.group.scale.setScalar(1.55)),B.update(q,n,s?Math.max(f,.22):f),Ar+=(Or-Ar)*.06,jr+=(kr-jr)*.06,J=Math.max(0,J-n*1.9),Er=Math.max(0,Er-n*3.8),X=Math.max(0,X-n*4.5);let m=J>.002?(Math.random()-.5)*J:0,h=J>.002?(Math.random()-.5)*J*.44:0,_=s?dt:lt,v=s?ft:ut,y=s?.16:.45,b=s?.1:.22;L.position.set(_.x+Ar*y+m,_.y-jr*b+h,_.z-Er*.55),L.lookAt(v.x+Ar*(s?.06:.14),v.y-jr*(s?.04:.08),v.z);let ee=(s?48:36)-Er*1.2;if(Math.abs(L.fov-ee)>.05&&(L.fov=ee,L.updateProjectionMatrix()),s){let e=c?1:.1;Bt.position.set(.2+Math.sin(q*.12)*1.6,7.4,-15),Bt.scale.set(1.12,1.68,1),zt.color.lerp(Q.set(u.cloud),e),zt.opacity=Math.min(.85,.46+Math.sin(q*.7)*.06+X*.14),Ct.position.set(.2,12.2,-29),Ct.scale.set(1.18,1.8,1),St.color.lerp(Q.set(u.aurora),e),St.opacity=Math.min(1,.72+Math.sin(q*.85)*.08+X*.18),V.position.set(.2,10.4,-25),V.scale.set(1.35,1.58,1),Mt.visible=!0,Mt.position.set(-3.4,15.8,-27),jt.opacity=f>=.72?.52:.84,It.visible=a.vaultId!==1,H.position.set(.2,2.55,-18),H.scale.set(1.05,Jt*1.08,1),Xt.color.lerp(Q.set(`#f4d2ae`).lerp(Yr,.14),l)}else Bt.position.set(Math.sin(q*.08)*1.4,3.6,-15),Bt.scale.set(1,1,1),zt.color.setHex(15318163),zt.opacity=.24,Ct.position.set(0,7.6,-29),Ct.scale.set(1,1,1),St.color.set(`#efb777`),St.opacity=.4+Math.sin(q*.6)*.04+X*.1,V.position.set(0,5.2,-25),V.scale.set(1,1,1),Mt.visible=It.visible=a.vaultId!==1,Mt.position.set(8.5,7.6,-27),jt.opacity=f>=.72?.35:.68,H.position.set(0,2.25,-18),H.scale.set(1,Jt,1),Xt.color.setHex(15318934);if(s){Jr.set(u.dirLight).lerp(Q.set(`#ffe2a8`),.25),Ut.color.lerp(Jr,c?1:.12),Ut.intensity=1.78+X*.95;let e=Math.sin(q*9.3)*.55+Math.sin(q*21.7)*.3;Gt.intensity=4.35+e,Bn.visible=!0,zn.color.lerp(Q.set(u.furnaceGlow),l),zn.opacity=Math.min(.62,.32+Math.sin(q*4.2)*.05+X*.14)}else Jr.set(Ht(a)).lerp(Q.set(Ur(i).glow),.35),Ut.color.lerp(Jr,c?1:.1),Ut.intensity=1.45+X*.85,Gt.intensity=3.2+Math.sin(q*9.3)*.45+Math.sin(q*21.7)*.25,Bn.visible=!1;if(Y>0){Y=Math.max(0,Y-n);let e=Y/Fe;Kt.color.set(Dr),Kt.intensity=.45+(wr?3.2:2.1)*e}else Kt.color.lerp(Q.set(`#c8a25a`),.12),Kt.intensity=.42+Math.sin(q*3.5)*.08;let te=i===`W`?gn.fire:i===`E`?gn.mountain:gn.lightning;vn.map!==te&&(vn.map=te,vn.needsUpdate=!0),yn.scale.setScalar(s?o>=.5?1.18:1.12:1);let x=s?o>=.5?1.16:1.08:1,ne=s?o>=.5?1.54:1.3:2.05,re=-.28+1.35*dn*x/2;mn.scale.set(x,dn*x,1),hn.scale.set(x,dn*x,1),mn.position.set(-ne,re,.12),hn.position.set(ne,re,.12),cn.color.set(s?u.crack:Ur(i).glow),cn.opacity=(s?.42:.28)+Math.sin(q*3.2)*.1+X*.35;let S=Math.sin(q*1.45),ie=Ye.current?.current?.counter??1/0,ae=g.clamp(1-ie/de,0,1);Fr=Math.max(0,Fr-n*3.2);let C=Fr*Fr,oe=F<1280,w=s?Math.max(.62,Math.min(.84,o*1.4)):oe?Math.min(.7,o*1.26,Math.max(.42,(I-400)/470)):.91;s?(en.scale.set(Math.max(.76,o*1.38),1.38,1),en.position.set(.18,-.35,-8),$t.color.setHex(16108448)):(en.scale.set(1,1,1),en.position.set(0,1.15,-8),$t.color.setHex(14725761)),Nr.y=(s?3.45:oe?3.65:4.19)+S*.055+C*.21,Ir.position.copy(Nr),Ir.scale.setScalar(w*(1-C*.045)),Rr.position.y=1.29+S*.035,Rr.scale.set(1+S*.012,.78+S*.014,1),Rr.material.color.setRGB(1+C,1+C*.54,1+C*.25),zr.rotation.z=q*.125-C*.12,zr.scale.setScalar(s?1.16:1),Br.rotation.z=-q*.08,Br.scale.setScalar(1+S*.035+ae*.18+C*.12),Vr.material.color.set(ae?`#b84231`:s?u.crack:a.crackHex),Vr.material.opacity=(s?.44:.3)+(s?.06:.045)*S+C*(s?.28:.24)+ae*.5,Cr>=0&&(Cr+=n,Cr>.42&&(Cr=-1));let se=Jn(Je.current||`skin_default`);Kn.map!==se&&(Kn.map=Kn.emissiveMap=se,Kn.needsUpdate=!0);let ce=Cr/ue,fe=ce<0?0:ce<.14?1:ce<.28?2:ce<.59?3:ce<.8?4:5;se.offset.set(fe/6,0),Kn.emissive.setHex(16759394),Kn.emissiveIntensity=fe===3?.36:.06,Vn.scale.setScalar(s?o>=.5?1.24:1.18:1.12);let pe=Xe.current;if(Yn.visible=pe,Tr>=0&&(Tr+=n,Tr>.35&&(Tr=-1)),pe){Yn.position.y=.92+Math.sin(q*3.8)*.06,$n.rotation.z=q*.9,nr.rotation.z=-q*1.3;let e=Tr>=0?Math.min(1,Tr/.35):-1,t=e>=0?e<.35?-.45+e/.35*1.25:.8*(1-(e-.35)/.65):-.25+Math.sin(q*3)*.08;rr.rotation.z=t,Qn.opacity=e>=0?1:.82}let ge=s?4:Ie,_e=Math.max(ge,Sn.size);U.count=_e,G.count=_e+1;let ve=e/600;for(let e=0;e<_e;e++){let t=bn[e],r=Math.floor(e/2),i=Math.floor(r/3),a=r%3;t.scale=(s?1.16:1.55)-a*.095-i*.1,t.x=s?-t.facing*o*(2.82+a*.62+i*.08)-.1:-t.facing*(3.18+a*1.53+i*.33),t.y=(s?.22+a*.44:.1+a*.28)+i*(s?.72:.78),xn[e]>=0&&(xn[e]+=n,xn[e]>.45&&(xn[e]=-1));let c=t.isReal?Math.max(0,xn[e])/.45:(ve+t.phase+.5)%1,l=Math.min(5,Math.floor(c*6)),u=e*4;Tn[u]=l/6,Tn[u+2]=(l+1)/6,Tn[u+3]=1,En[e]=t.facing,Dn[e]=t.isReal?1:.9-a*.07,W.position.set(t.x,t.y,t.z),W.scale.set(t.scale,t.scale,1),W.updateMatrix(),U.setMatrixAt(e,W.matrix),G.setMatrixAt(e,W.matrix)}if(W.position.copy(Vn.position),W.scale.set(1.96,2,1),W.updateMatrix(),G.setMatrixAt(_e,W.matrix),G.instanceMatrix.needsUpdate=U.instanceMatrix.needsUpdate=!0,On.needsUpdate=kn.needsUpdate=An.needsUpdate=!0,mr.uTime.value=q,mr.uPixelRatio.value=Math.min(r.maxDpr,window.devicePixelRatio||1),T.render(M,L),E){let e=Math.min(r.maxDpr,window.devicePixelRatio||1);if(E.save(),E.setTransform(e,0,0,e,0,0),E.clearRect(0,0,F,I),s){E.save(),E.globalCompositeOperation=`lighter`;for(let e=0;e<br.length;e++){let t=br[e];t.yNorm-=t.speed*n,t.yNorm<.56&&(t.yNorm=1.03);let r=(1.03-t.yNorm)/.47,i=Math.sin(Math.min(1,Math.max(0,r))*Math.PI),a=(t.xNorm+Math.sin(q*1.4+t.driftPhase)*.028)*F,o=t.yNorm*I,s=t.radius*(.7+.45*i);E.globalAlpha=i*.52,E.fillStyle=t.warmBias?`#ffb454`:u.ember,E.beginPath(),E.arc(a,o,s*2.1,0,Math.PI*2),E.fill(),E.globalAlpha=i*.88,E.fillStyle=`#fff5dc`,E.beginPath(),E.arc(a,o,s*.75,0,Math.PI*2),E.fill()}let e=q*.42%1;if(e<.085){let t=(1-e/.085)*.42,n=Math.floor(q*.42),r=F*(.18+n*37%58/100);E.globalAlpha=t,E.strokeStyle=u.crack,E.lineWidth=2.2,E.beginPath(),E.moveTo(r,0),E.lineTo(r+(n%2?1:-1)*18,I*.075),E.lineTo(r+(n%2?-1:1)*10,I*.145),E.lineTo(r+(n%2?1:-1)*24,I*.235),E.stroke(),E.strokeStyle=`#fff9eb`,E.lineWidth=1,E.stroke()}E.restore()}Sr(Nr,$);let t=$.x,a=$.y;for(let e=0;e<ge;e++){let n=bn[e];if(n.isReal)continue;let r=(ve+n.phase)%1;Xr.set(n.x+n.facing*.24,n.y+.12,n.z),Sr(Xr,$);let{x:i,y:o}=$;E.strokeStyle=`rgba(227,188,112,`+(.6-r*.4)+`)`,E.lineWidth=1.3,E.beginPath(),E.moveTo(i+(t-i)*r,o+(a-o)*r),E.lineTo(i+(t-i)*(r+.026),o+(a-o)*(r+.026)),E.stroke()}if(Pr.draw(E,n,Nr,Z,ae,F,I),!s){let e=F<960?.82:1,t=F<900?I*.785:I*.862;E.save(),E.translate(F/2,t),E.scale(e,e),We(E,0,0,qe.current.slice(0,25)||`Thợ Rèn Chính`,i,!0),E.restore()}let o=0;for(let e=0;e<Pe;e++){let t=bn[e];if(t.isReal&&t.name&&(Xr.set(t.x,t.y+1.15*t.scale,t.z),Sr(Xr,$))){if(F<600){let e=$.x,t=e<F/2?1:2;if(o&t)continue;let n=s?F*.86-48:F-55;$.x=Math.max(52,Math.min(n,e)),o|=t}let e=s?.72:.86;E.save(),E.scale(e,e),We(E,$.x/e,$.y/e,t.name.length>13?t.name.slice(0,12)+`…`:t.name,t.stance,!1,!0),E.restore()}}for(let e=vr.length-1;e>=0;e--){let t=vr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*12),t.alpha-=n*3.1,t.alpha<=.02?vr.splice(e,1):(E.save(),E.globalCompositeOperation=`lighter`,E.globalAlpha=Math.max(0,t.alpha),E.strokeStyle=t.color,E.lineWidth=3.2*t.alpha,E.beginPath(),E.ellipse(t.x,t.y,t.radius,t.radius*.45,0,0,Math.PI*2),E.stroke(),E.restore())}for(let e=yr.length-1;e>=0;e--){let t=yr[e];t.radius+=(t.maxRadius-t.radius)*Math.min(1,n*14),t.alpha-=n*3.4,t.alpha<=.02?yr.splice(e,1):(E.save(),E.globalCompositeOperation=`lighter`,E.globalAlpha=Math.max(0,t.alpha),E.strokeStyle=t.color,E.lineWidth=2.4,E.beginPath(),E.arc(t.x,t.y,t.radius,0,Math.PI*2),E.stroke(),E.restore())}_r.draw(E,F,I,n,ae),E.restore()}O=requestAnimationFrame(Zr)};return O=requestAnimationFrame(Zr),()=>{le=!0,cancelAnimationFrame(O),mt.disconnect(),window.removeEventListener(`mousemove`,Mr),D!==null&&(window.clearTimeout(D),D=null),t.removeEventListener(`webglcontextlost`,k),t.removeEventListener(`webglcontextrestored`,xe),B.dispose(),G.dispose(),U.dispose(),Ge(M),gt.forEach(e=>e.dispose()),T.dispose()}},[]),(0,Ne.jsxs)(`div`,{ref:we,tabIndex:0,onTouchStart:ut,onClick:dt,onKeyDown:e=>{let t=e.code===`Space`||e.key===` `||e.key===`Spacebar`||e.keyCode===32||e.which===32,n=e.code===`KeyQ`||e.key===`q`||e.key===`Q`;(t||n)&&(e.preventDefault(),e.stopPropagation(),F.current?.(!1))},className:`relative w-full h-full overflow-hidden select-none outline-none ${le}`,children:[(0,Ne.jsx)(`canvas`,{ref:De,"data-testid":`celestial-stage-25d-canvas`,tabIndex:0,className:`block w-full h-full cursor-pointer outline-none`}),(0,Ne.jsx)(`canvas`,{ref:Oe,"data-testid":`celestial-stage-25d-overlay`,className:`pointer-events-none absolute inset-0 w-full h-full`})]})});export{qe as CelestialForgeStage25D};