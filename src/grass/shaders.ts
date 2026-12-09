export const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const skyFrag = /* glsl */ `
varying vec3 vDir;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uFog;
uniform float uTime;
uniform float uSunIntensity;

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(uFog, uSky, smoothstep(0.0, 0.55, h));
  col = mix(uFog * 0.78, col, smoothstep(-0.12, 0.04, h));
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunColor * pow(sunDot, 1400.0) * 1.6;
  col += uSunColor * pow(sunDot, 5.0) * 0.38 * uSunIntensity;
  float n = vnoise(dir.xz / max(dir.y, 0.08) * 1.25 + vec2(uTime * 0.012, 0.2));
  n += 0.45 * vnoise(dir.xz / max(dir.y, 0.08) * 2.6 - vec2(uTime * 0.008, 0.0));
  float cloud = smoothstep(0.72, 0.95, n) * smoothstep(0.02, 0.22, h);
  col = mix(col, vec3(0.96, 0.95, 0.91), cloud * 0.72);
  gl_FragColor = vec4(col, 1.0);
}
`;

export const groundVert = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const groundFrag = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uFog;
uniform vec3 uBaseA;
uniform vec3 uTipA;
uniform vec2 uWindDir;
uniform float uTime;
uniform float uWindStrength;
uniform float uWindSpeed;
uniform float uSunIntensity;
uniform float uRadius;
uniform float uShells;
uniform float uFur;
uniform float uStudy;

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float carpet(vec2 p) {
  vec2 dir = uWindDir + vec2(0.0001, 0.0);
  dir /= length(dir);
  vec2 side = vec2(-dir.y, dir.x);
  float across = dot(p, side);
  float along = dot(p, dir);
  float n = vnoise(vec2(across * 5.5, along * 1.8));
  float n2 = vnoise(vec2(across * 12.0 + 2.0, along * 4.5));
  return clamp(smoothstep(0.4, 0.72, n) * 0.6 + smoothstep(0.46, 0.78, n2) * 0.4, 0.0, 1.0);
}

void main() {
  vec3 nrm = normalize(vNormal);
  vec3 soil = vec3(0.34, 0.26, 0.16);
  vec2 drift = uWindDir * sin(uTime * uWindSpeed) * uWindStrength * 0.02;
  vec2 groundP = vWorld.xz + drift;
  float streak = carpet(groundP);
  float clump = vnoise(groundP * 0.33);
  vec3 turf = mix(uBaseA * 0.95, uTipA * 0.7, 0.4 + 0.22 * clump);
  turf = mix(turf * 0.9, turf, vnoise(groundP * 1.6));
  float cover = 0.8 + 0.16 * streak;
  vec3 albedo = mix(soil, turf, cover);
  float macro = vnoise(groundP * 0.08);
  albedo = mix(albedo, albedo * 0.88, macro * 0.22);
  float slope = 1.0 - clamp(nrm.y, 0.0, 1.0);
  float slopeStart = uStudy > 1.5 && uStudy < 2.5 ? 0.16 : 0.28;
  float slopeEnd = uStudy > 1.5 && uStudy < 2.5 ? 0.48 : 0.72;
  albedo = mix(albedo, soil, smoothstep(slopeStart, slopeEnd, slope));
  vec3 rock = vec3(0.45, 0.4, 0.34);
  albedo = mix(albedo, rock, smoothstep(0.11, 0.24, slope));
  albedo *= mix(0.82, 1.0, smoothstep(-1.4, 1.6, vWorld.y));

  if (uShells > 0.5) {
    vec3 view = cameraPosition - vWorld;
    vec2 para = normalize(view.xz + vec2(0.0001, 0.0001));
    float reachScale = uFur > 0.5 ? 0.85 : 0.28;
    vec3 accum = albedo;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float live = step(fi + 0.5, uShells);
      float layer = fi / 7.0;
      vec2 droop = uWindDir * layer * layer * (0.04 + uWindStrength * (uFur > 0.5 ? 0.16 : 0.04));
      vec2 sway = uWindDir * sin(uTime * uWindSpeed + layer * 3.1 + vWorld.x * 0.15) * 0.05 * layer;
      vec2 p = vWorld.xz + para * layer * reachScale + droop + sway;
      float m = carpet(p * (uFur > 0.5 ? 1.35 : 1.0 + layer * 0.15));
      float reach = step(layer * 0.9, mix(0.15, 1.0, hash12(floor(p * 16.0))));
      vec3 tint = mix(uBaseA, uTipA, layer);
      accum = mix(accum, tint, m * reach * live * (uFur > 0.5 ? 0.9 : 0.72));
    }
    albedo = accum;
  }

  float wrap = clamp(dot(nrm, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
  float cloud = vnoise(vWorld.xz * 0.03 + vec2(uTime * 0.015, 0.0));
  float shade = mix(0.7, 1.0, smoothstep(0.4, 0.75, cloud));
  vec3 ambient = mix(soil * 0.45, uSky, nrm.y * 0.5 + 0.5) * 0.55;
  vec3 col = albedo * (ambient + wrap * uSunColor * uSunIntensity) * shade;
  float fog = smoothstep(uRadius * 1.15, uRadius * 3.3, distance(cameraPosition, vWorld));
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, 1.0);
}
`;

export const grassVert = /* glsl */ `
attribute vec4 aBlade;
attribute vec4 aParams;
#ifdef KIND_BLADE
attribute vec4 aGuide;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
varying float vFade;
varying float vSeed;
varying float vClump;
varying vec3 vTangent;
uniform float uTime;
uniform float uWindStrength;
uniform float uWindSpeed;
uniform float uGust;
uniform vec2 uWindDir;
uniform vec2 uTouch;
uniform float uTouchStrength;
uniform float uRadius;
uniform float uRep;
uniform float uBladeHeight;
uniform float uStudy;
uniform float uPipe;
uniform float uFSim;
uniform float uFClump;
uniform float uFLod;
uniform float uFFold;
uniform float uFInf;
uniform float uFLayer;
uniform float uFThin;
uniform float uFSlope;
uniform float uFFace;
uniform float uOver;
uniform float uWidth;
uniform float uHeadRate;
uniform float uSpan;
uniform vec2 uLean;
uniform vec2 uFollow;

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float terrainY(vec2 xz) {
  float hills = sin(xz.x * 0.075) * 1.35 + cos(xz.y * 0.062) * 0.95
    + sin((xz.x + xz.y) * 0.04) * 0.7 + sin(xz.x * 0.19 + xz.y * 0.15) * 0.18;
  float dunes = sin(xz.x * 0.23 + xz.y * 0.19) * 0.28
    + sin(xz.x * 0.51 - xz.y * 0.44) * 0.12
    + sin(xz.x * 0.11) * cos(xz.y * 0.09) * 0.42;
  float kx = xz.x - 6.0;
  float kz = xz.y + 4.0;
  float knoll = exp(-(kx * kx + kz * kz) * 0.08) * 2.15;
  return hills + dunes + knoll;
}

vec2 hash22(vec2 p) {
  float n = sin(dot(p, vec2(127.1, 311.7))) * 43758.5453;
  float m = sin(dot(p, vec2(269.5, 183.3))) * 24634.6345;
  return vec2(fract(n), fract(m));
}

vec3 voronoi(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float md = 8.0;
  vec2 id = cell;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash22(cell + g);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) {
        md = d;
        id = cell + g;
      }
    }
  }
  return vec3(id, md);
}

vec3 cubicAt(float t, vec3 b0, vec3 b1, vec3 b2, vec3 b3) {
  float u = 1.0 - t;
  float uu = u * u;
  float tt = t * t;
  return b0 * uu * u + b1 * 3.0 * uu * t + b2 * 3.0 * u * tt + b3 * tt * t;
}

vec3 cubicTan(float t, vec3 b0, vec3 b1, vec3 b2, vec3 b3) {
  float u = 1.0 - t;
  return (b1 - b0) * 3.0 * u * u + (b2 - b1) * 6.0 * u * t + (b3 - b2) * 3.0 * t * t;
}

vec2 windBend(vec2 xz, float t, float phase, float stiff) {
  vec2 dir = uWindDir;
  float along = dot(xz, dir);
  float across = dot(xz, vec2(-dir.y, dir.x));
  float gust = sin(along * 0.11 - uTime * uWindSpeed + phase);
  gust += uGust * sin(across * 0.23 + uTime * uWindSpeed * 0.71 + phase);
  float flutter = sin(uTime * (4.8 + stiff * 2.4) + phase * 2.0 + along * 1.6) * uGust;
  float mask = t * t;
  float amp = uWindStrength * (0.42 + 0.58 * gust) * (0.55 + 0.45 * stiff);
  vec2 main = dir * amp * mask * uBladeHeight;
  vec2 side = vec2(-dir.y, dir.x) * flutter * 0.07 * mask;
  vec2 away = xz - uTouch;
  float d = length(away);
  float push = smoothstep(3.4, 0.15, d) * uTouchStrength * mask;
  vec2 pv = d > 0.0001 ? (away / d) * push : vec2(0.0);
  vec2 bend = main + side + pv;

  if (uStudy > 0.5 && uStudy < 1.5) {
    float sway = sin(uTime * uWindSpeed * 0.37 + phase);
    float roll = sin(along * 0.08 - uTime * uWindSpeed * 0.9);
    float turb = sin(uTime * 2.7 + xz.x * 1.4 + phase * 3.0);
    float layered = uWindStrength * (0.34 * sway + 0.46 * roll + 0.22 * turb);
    bend = dir * layered * mask * uBladeHeight + side * 0.65 + pv;
  } else if (uStudy > 2.5 && uStudy < 3.5) {
    float a = sin(along * 0.55 - uTime * uWindSpeed * 1.7 + phase);
    float b = sin(across * 0.9 + uTime * uWindSpeed * 2.3);
    float c = sin(uTime * 5.5 + phase * 4.0);
    bend = dir * uWindStrength * (0.35 + 0.4 * a + 0.2 * b) * mask * uBladeHeight;
    bend += vec2(-dir.y, dir.x) * c * 0.06 * mask + pv;
  } else if (uStudy > 5.5 && uStudy < 6.5) {
    bend = uLean * mask * uBladeHeight * (0.75 + 0.25 * stiff);
    bend += vec2(-dir.y, dir.x) * sin(uTime * 1.3 + phase) * 0.05 * mask + pv;
  }
  return bend;
}

void main() {
  vUv = uv;
  vSeed = aParams.z;
  vClump = aParams.z;
#ifdef KIND_CARD
  vec3 origin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sx = length((modelMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  float sy = length((modelMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 toCam = cameraPosition - origin;
  toCam.y = 0.0;
  float camLen = length(toCam);
  vec3 fwd = camLen > 0.0001 ? toCam / camLen : vec3(0.0, 0.0, 1.0);
  vec3 right = vec3(fwd.z, 0.0, -fwd.x);
  float t = clamp(position.y, 0.0, 1.0);
  vec3 wp = origin + right * position.x * sx * uWidth + vec3(0.0, position.y * sy * uBladeHeight, 0.0);
  vec2 bend = windBend(wp.xz, t, aParams.x, aParams.y);
  wp.x += bend.x;
  wp.z += bend.y;
  vFade = 1.0;
  vNormal = normalize(vec3(fwd.x * 0.3, 1.0, fwd.z * 0.3));
  vTangent = normalize(vec3(bend.x, max(sy, 0.2), bend.y));
  vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
#else
  float t = uv.y;
  vec4 origin4 = modelMatrix * instanceMatrix * vec4(0.0, 0.015, 0.0, 1.0);
  vec4 world = origin4;
  vec2 bend = vec2(0.0);
  vec3 pipeSide = vec3(1.0, 0.0, 0.0);
  vec3 pipeUp = vec3(0.0, 1.0, 0.0);
  float pipeOn = 0.0;
#ifdef KIND_BLADE
  if (uPipe > 0.5) {
    pipeOn = 1.0;
    if (uFInf > 0.5) {
      vec2 delta = origin4.xz - uFollow;
      vec2 spanV = vec2(max(uSpan, 1.0));
      delta = mod(delta + spanV, spanV * 2.0) - spanV;
      origin4.xz = delta + uFollow;
      origin4.y = terrainY(origin4.xz);
    }
    float bId = aBlade.w;
    float yaw = (bId / 5.0) * 3.14159265 + mod(bId, 2.0) * 0.45;
    float spread = 0.05 + mod(bId, 3.0) * 0.06;
    vec3 localOff = vec3(cos(yaw * 1.7) * spread, 0.0, sin(yaw * 1.3) * spread);
    vec3 wOff = (modelMatrix * instanceMatrix * vec4(localOff, 0.0)).xyz;
    vec3 wFace = (modelMatrix * instanceMatrix * vec4(cos(yaw), 0.0, sin(yaw), 0.0)).xyz;
    // Root sits on the ground under this blade. Keeping the clump height and
    // dropping the offset's Y buried the uphill blades and floated the downhill ones.
    vec3 pRoot = vec3(origin4.x + wOff.x, 0.0, origin4.z + wOff.z);
    pRoot.y = terrainY(pRoot.xz);
    float pE = 0.4;
    float sdx = terrainY(pRoot.xz + vec2(pE, 0.0)) - terrainY(pRoot.xz - vec2(pE, 0.0));
    float sdz = terrainY(pRoot.xz + vec2(0.0, pE)) - terrainY(pRoot.xz - vec2(0.0, pE));
    vec3 pN = normalize(vec3(-sdx, pE * 2.0, -sdz));
    // Follow the hill, but stay mostly upright. Full alignment combs the blades onto the slope.
    vec3 pUp = normalize(mix(vec3(0.0, 1.0, 0.0), pN, 0.68));
    pRoot += pN * 0.02;
    wFace = wFace - pN * dot(wFace, pN);
    if (dot(wFace, wFace) < 0.0001) wFace = cross(pN, vec3(0.0, 0.0, 1.0));
    if (dot(wFace, wFace) < 0.0001) wFace = cross(pN, vec3(1.0, 0.0, 0.0));
    wFace = normalize(wFace);
    origin4.xz = pRoot.xz;

    float pSy = length((modelMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float pSx = length((modelMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
    vec3 cell = voronoi(origin4.xz * 0.18);
    float cellH = hash12(cell.xy);
    vClump = cellH;
    float pClump = uFClump > 0.5 ? mix(0.5, 1.45, cellH) : 1.0;
    float pUnder = step(0.62, fract(aParams.z * 7.13));
    float pLayer = uFLayer > 0.5 ? mix(0.38, 1.18, pUnder) : 1.0;
    float pH = aBlade.y * pSy * uBladeHeight * pClump * pLayer;
    if (uFSlope > 0.5) {
      float steep = length(vec2(sdx, sdz)) / (pE * 2.0);
      // A hillside keeps its grass. Only a cliff thins it. The old 0.16–0.42
      // range deleted blades on the knoll and on the steeper rolls.
      pH *= 1.0 - smoothstep(0.85, 1.55, steep);
    }
    vec2 pTilt = wFace.xz * 0.07;
    vec2 pGuide = aGuide.xy + pTilt;
    if (uFSim < 0.5) pGuide = windBend(origin4.xz, 1.0, aParams.x + aBlade.x, aParams.y);
    if (uFClump > 0.5) {
      pGuide += (vec2(hash12(cell.xy + 2.0), hash12(cell.xy + 9.0)) - 0.5) * 0.4;
    }
    float pFt = t;
    float pScale = 1.0;
    vec3 pShift = vec3(0.0);
    float pHide = 0.0;
    if (aBlade.z > 0.5) {
      if (uFFold > 0.5 && aParams.z < 0.28) {
        pShift = wFace * pSx * 0.12;
        pScale = 0.62;
      } else {
        pHide = 1.0;
      }
    } else if (uFFold > 0.5 && aParams.z < 0.28) {
      pScale = 0.78;
    }
    pH *= pScale;
    vec3 p0 = pRoot + pShift;
    p0.y = terrainY(p0.xz);
    p0 += pN * 0.02;
    vec2 pBend = pGuide - pTilt;
    float sag = dot(pBend, pBend);
    vec3 bendV = vec3(pBend.x, 0.0, pBend.y);
    bendV -= pN * dot(bendV, pN);
    vec3 tiltV = wFace * 0.07;
    vec3 p1 = p0 + (tiltV + bendV * 0.12) * pH + pUp * (pH * 0.36);
    vec3 p2 = p0 + bendV * (0.62 * pH) + pUp * (pH * 0.8);
    vec3 p3 = p0 + bendV * (0.95 * pH) + pUp * (pH * 0.92);
    p2.y -= sag * pH * 0.22;
    p3.y -= sag * pH * 0.48 + uHeadRate * pH * 0.2;
    float pOver = clamp(uOver, 0.0, 1.0);
    vec3 pView = cameraPosition - p0;
    vec2 pLay = vec2(0.0, 1.0);
    float pFlat = length(pView.xz);
    if (pFlat > 0.001) pLay = pView.xz / pFlat;
    float pSpin = (hash12(vec2(bId, aParams.z)) - 0.5) * 0.7;
    float pCs = cos(pSpin);
    float pSn = sin(pSpin);
    pLay = vec2(pLay.x * pCs - pLay.y * pSn, pLay.x * pSn + pLay.y * pCs);
    vec3 layV = vec3(pLay.x, 0.0, pLay.y);
    layV -= pN * dot(layV, pN);
    p2 += layV * (pH * 0.22 * pOver);
    p3 += layV * (pH * 0.7 * pOver);
    p2 -= pUp * (pH * 0.06 * pOver);
    p3 -= pUp * (pH * 0.18 * pOver);
    float h2 = dot(p2 - p0, pUp);
    float h3 = dot(p3 - p0, pUp);
    if (h2 < pH * 0.32) p2 += pUp * (pH * 0.32 - h2);
    if (h3 < pH * 0.18) p3 += pUp * (pH * 0.18 - h3);
    float g2 = terrainY(p2.xz) + 0.04;
    float g3 = terrainY(p3.xz) + 0.04;
    if (p2.y < g2) p2.y = g2;
    if (p3.y < g3) p3.y = g3;
    origin4.xyz = p0;
    vec3 pHigh = cubicAt(pFt, p0, p1, p2, p3);
    vec3 pLow = mix(p0, p3, pFt);
    float pDist = distance(cameraPosition.xz, origin4.xz);
    float pLod = uFLod > 0.5 ? smoothstep(18.0, 42.0, pDist) : 0.0;
    vec3 pCenter = mix(pHigh, pLow, pLod);
    vec3 pTan = cubicTan(clamp(pFt, 0.02, 0.98), p0, p1, p2, p3);
    if (dot(pTan, pTan) < 0.0001) pTan = vec3(0.0, 1.0, 0.0);
    pTan = normalize(pTan);
    vec3 pSide = wFace - pTan * dot(wFace, pTan);
    if (dot(pSide, pSide) < 0.0001) pSide = vec3(-pTan.z, 0.0, pTan.x);
    pSide = normalize(pSide);
    if (uFFace > 0.5) {
      vec3 toCam = cameraPosition - pCenter;
      vec3 camRight = cross(pTan, toCam);
      float camLen = length(camRight);
      if (camLen > 0.001) camRight /= camLen;
      else camRight = pSide;
      pSide = normalize(mix(pSide, camRight, mix(0.42, 0.9, pOver)));
    }
    float pWidthJ = 0.78 + 0.44 * hash12(vec2(aBlade.w, aParams.x));
    float pWidth = pSx * uWidth * mix(0.052, 0.02, uFThin) * pow(1.0 - pFt, 0.65) * pWidthJ;
    pWidth *= mix(1.0, 1.75, pOver);
    if (uFLod > 0.5) {
      float keep = fract(aParams.z * 13.7 + aBlade.w * 0.2);
      if (keep < smoothstep(32.0, 52.0, pDist) * 0.4) pHide = 1.0;
    }
    world = vec4(pCenter + pSide * (uv.x - 0.5) * pWidth * 2.0, 1.0);
    if (pHide > 0.5) world.xyz = p0;
    bend = pGuide;
    pipeSide = pSide;
    pipeUp = pTan;
  } else
#endif
  {
  vec3 p = position;
  if (uStudy > 2.5 && uStudy < 3.5) p.x *= 0.42;
  if (uStudy > 6.5 && uStudy < 7.5) {
    float band = step(0.55, fract(aParams.z * 7.13));
    p.y *= mix(0.42, 1.45, band);
    p.x *= mix(1.2, 0.72, band);
  }
  if (uStudy > 7.5 && uStudy < 8.5) {
    p.x *= 0.28;
    p.y *= 1.28;
  }
  p.y *= uBladeHeight;
  p.x *= uWidth * mix(1.0, 1.55, clamp(uOver, 0.0, 1.0));
  world = modelMatrix * instanceMatrix * vec4(p, 1.0);
  if (uStudy > 4.5 && uStudy < 5.5) {
    vec2 span = vec2(9.0);
    world.xz = mod(world.xz - uFollow + span, span * 2.0) - span + uFollow;
    origin4.xz = mod(origin4.xz - uFollow + span, span * 2.0) - span + uFollow;
  }
  float phase = aParams.x + aBlade.x;
  bend = windBend(world.xz, t, phase, aParams.y);
#ifdef KIND_TUFT
  bend *= 1.25;
#endif
  if (uStudy > 0.5 && uStudy < 1.5) {
    float bow = t * t * 0.28 * uBladeHeight;
    world.xz += vec2(-uWindDir.y, uWindDir.x) * bow;
  }
  world.x += bend.x;
  world.z += bend.y;
  if (uStudy > 1.5 && uStudy < 2.5) {
    float clumpF = vnoise(origin4.xz * 0.42);
    float hF = world.y - origin4.y;
    world.y = origin4.y + hF * (0.32 + 1.25 * clumpF);
  }
  if (uStudy > 3.5 && uStudy < 4.5) {
    float clumpT = vnoise(origin4.xz * 0.28);
    float hT = world.y - origin4.y;
    world.y = origin4.y + hT * (0.5 + 0.95 * clumpT);
    vec2 clumpLean = vec2(vnoise(origin4.xz * 0.17) - 0.5, vnoise(origin4.xz * 0.17 + 4.2) - 0.5);
    world.xz += clumpLean * t * t * 0.7;
    vec3 faceTo = cameraPosition - world.xyz;
    faceTo.y = 0.0;
    float faceLen = length(faceTo);
    vec3 faceFwd = faceLen > 0.001 ? faceTo / faceLen : vec3(0.0, 0.0, 1.0);
    vec3 faceRight = vec3(faceFwd.z, 0.0, -faceFwd.x);
    world.xyz += faceRight * (uv.x - 0.5) * t * 0.09;
  }
  if (uStudy > 5.5 && uStudy < 6.5) {
    float lodMix = smoothstep(5.0, 16.0, distance(cameraPosition.xz, world.xz));
    world.xyz = mix(world.xyz, vec3(origin4.x, world.y, origin4.z), lodMix * 0.62);
  }
  }

  float dist = distance(cameraPosition.xz, world.xz);
  float rim = uFInf > 0.5 ? 1.0 : smoothstep(uRadius, uRadius - 3.0, length(world.xz));
  float fade = rim;
#ifdef KIND_BLADE
  if (uRep < 0.5) fade *= 1.0 - smoothstep(11.0, 18.0, dist);
  else if (uRep > 1.5 && (uRep < 3.5 || uRep > 4.5)) fade = 0.0;
#else
  if (uRep < 0.5) fade *= smoothstep(7.0, 13.0, dist);
  else if (uRep < 1.5 || uRep > 2.5) fade = 0.0;
#endif
  vFade = fade;
  world.xyz = mix(origin4.xyz, world.xyz, fade);

  vec3 side = pipeOn > 0.5 ? pipeSide : normalize((modelMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  float mask = max(t * t, 0.001);
  vec2 bendDir = bend / mask;
  vec3 up = pipeOn > 0.5 ? pipeUp : normalize(vec3(bendDir.x * 2.0 * t, max(uBladeHeight, 0.2), bendDir.y * 2.0 * t));
  vec3 n = normalize(cross(side, up));
#ifdef KIND_TUFT
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.62));
#endif
  vNormal = n;
  vTangent = up;
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
#endif
}
`;

export const grassFrag = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
varying float vFade;
varying float vSeed;
varying float vClump;
varying vec3 vTangent;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uFog;
uniform vec3 uBaseA;
uniform vec3 uBaseB;
uniform vec3 uTipA;
uniform vec3 uTipB;
uniform vec3 uFlower;
uniform float uSunIntensity;
uniform float uTranslucency;
uniform float uHeadRate;
uniform float uDew;
uniform float uRadius;
uniform float uRep;
uniform float uStudy;
uniform float uPipe;
uniform float uFSss;
uniform float uFClump;
uniform float uFLayer;
uniform float uFThin;
#if defined(KIND_TUFT) || defined(KIND_CARD)
uniform sampler2D uMap;
#endif

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  if (vFade < 0.04) discard;
#if defined(KIND_TUFT) || defined(KIND_CARD)
  float a = texture2D(uMap, vUv).a;
#ifdef KIND_CARD
  if (a < 0.28) discard;
#else
  if (a < 0.42) discard;
#endif
#endif
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
#ifdef KIND_BLADE
  float acrossN = vUv.x - 0.5;
  vec3 sideN = cross(n, normalize(vTangent + vec3(0.0, 0.0001, 0.0)));
  float sideLen = length(sideN);
  if (sideLen > 0.001) n = normalize(n + (sideN / sideLen) * acrossN * 1.35);
#endif
  float t = clamp(vUv.y, 0.0, 1.0);
  vec3 base = mix(uBaseA, uBaseB, vSeed);
  vec3 tip = mix(uTipA, uTipB, fract(vSeed * 3.17));
  vec3 albedo = mix(base, tip, smoothstep(0.0, 0.92, t));
  float across = abs(vUv.x - 0.5);
  float vein = smoothstep(0.07, 0.0, across);
  float margin = smoothstep(0.3, 0.5, across);
  albedo = mix(albedo, albedo * vec3(0.58, 0.76, 0.42), vein * 0.72);
  albedo = mix(albedo, albedo * vec3(1.18, 1.24, 0.78), margin * 0.6);
  float grain = hash12(vec2(floor(vUv.x * 5.0) + vSeed * 13.0, floor(vUv.y * 26.0)));
  albedo *= mix(0.88, 1.07, grain);
  float fiber = smoothstep(0.42, 0.5, abs(fract(vUv.y * 11.0 + vSeed * 5.0) - 0.5));
  albedo *= mix(1.0, 0.92, fiber * (1.0 - t * 0.5));
  float head = step(1.0 - uHeadRate, vSeed);
  albedo = mix(albedo, uFlower, head * smoothstep(0.58, 0.9, t));

  vec3 sun = normalize(uSunDir);
  float wrap = clamp(dot(n, sun) * 0.55 + 0.5, 0.0, 1.0);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float trans = pow(clamp(dot(viewDir, sun), 0.0, 1.0), 2.15) * t * uTranslucency;
  vec3 ambient = mix(base * 0.4, uSky, n.y * 0.5 + 0.5) * 0.58;
  vec3 col = albedo * (ambient + wrap * uSunColor * uSunIntensity);
  col += tip * trans * uSunColor * uSunIntensity * 0.85;
  col *= mix(0.36, 1.0, smoothstep(0.0, 0.58, t));
  float spec = pow(clamp(dot(n, normalize(sun + viewDir)), 0.0, 1.0), 28.0);
  float dewMask = step(0.992, hash12(vWorld.xz * 9.0 + vSeed));
  col += uSunColor * spec * uDew * (0.25 + dewMask);
  if (uPipe < 0.5) {
  if (uStudy > 0.5 && uStudy < 1.5) {
    float sss = pow(clamp(dot(viewDir, sun), 0.0, 1.0), 1.15);
    col += albedo * sss * t * uTranslucency * uSunColor * 0.85;
  } else if (uStudy > 1.5 && uStudy < 2.5) {
    float mottle = hash12(floor(vWorld.xz * 0.35));
    col *= mix(0.72, 1.18, mottle);
  } else if (uStudy > 2.5 && uStudy < 3.5) {
    col = mix(col, tip * 1.15, smoothstep(0.4, 1.0, t));
  } else if (uStudy > 3.5 && uStudy < 4.5) {
    float clump = hash12(floor(vWorld.xz * 0.22));
    col = mix(col, tip, clump * 0.4 * t);
  } else if (uStudy > 6.5 && uStudy < 7.5) {
    float band = step(0.55, fract(vSeed * 7.13));
    col *= mix(vec3(0.7, 0.82, 0.42), vec3(1.2, 1.05, 0.48), band);
  } else if (uStudy > 7.5 && uStudy < 8.5) {
    float spine = smoothstep(0.5, 0.02, abs(vUv.x - 0.5));
    col *= mix(0.15, 1.0, spine);
    col *= 0.55 + wrap;
  }
  }
  if (uFSss > 0.5) {
    float sssN = pow(clamp(dot(viewDir, sun), 0.0, 1.0), 1.15);
    col += albedo * sssN * t * uTranslucency * uSunColor * 0.8;
  }
  if (uFClump > 0.5) {
    col = mix(col * 0.74, col * 1.16, vClump);
    col = mix(col, tip, vClump * 0.34 * t);
  }
  if (uFLayer > 0.5) {
    float underC = step(0.62, fract(vSeed * 7.13));
    col *= mix(vec3(0.72, 0.88, 0.48), vec3(1.1, 1.02, 0.58), underC);
  }
  if (uFThin > 0.5) {
    float spineC = smoothstep(0.5, 0.05, abs(vUv.x - 0.5));
    col *= mix(0.18, 1.0, spineC);
  }
#ifdef KIND_BLADE
  if (uRep > 3.5 && uRep < 4.5) {
    vec3 T = normalize(vTangent + vec3(0.0, 0.0001, 0.0));
    vec3 H = normalize(sun + viewDir);
    float sinTH = sqrt(max(1.0 - dot(T, H) * dot(T, H), 0.0));
    float kk = pow(sinTH, 6.0);
    float edge = smoothstep(0.48, 0.02, abs(vUv.x - 0.5));
    col *= mix(0.22, 1.0, edge);
    col += uSunColor * kk * uSunIntensity * (0.55 + t);
    col += vec3(1.0, 0.97, 0.88) * pow(sinTH, 22.0) * 0.7;
  }
#endif
  float fog = smoothstep(uRadius * 1.15, uRadius * 3.3, distance(cameraPosition, vWorld));
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, 1.0);
}
`;

export const volumeVert = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const volumeFrag = /* glsl */ `
varying vec2 vNdc;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uFog;
uniform vec3 uBaseA;
uniform vec3 uTipA;
uniform vec2 uWindDir;
uniform vec2 uTouch;
uniform float uTime;
uniform float uWindStrength;
uniform float uWindSpeed;
uniform float uGust;
uniform float uSunIntensity;
uniform float uTouchStrength;
uniform float uBladeHeight;
uniform float uRadius;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uFwd;
uniform float uAspect;
uniform float uFovScale;

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float terrain(vec2 xz) {
  float hills = sin(xz.x * 0.075) * 1.35 + cos(xz.y * 0.062) * 0.95
    + sin((xz.x + xz.y) * 0.04) * 0.7 + sin(xz.x * 0.19 + xz.y * 0.15) * 0.18;
  float dunes = sin(xz.x * 0.23 + xz.y * 0.19) * 0.28
    + sin(xz.x * 0.51 - xz.y * 0.44) * 0.12
    + sin(xz.x * 0.11) * cos(xz.y * 0.09) * 0.42;
  float kx = xz.x - 6.0;
  float kz = xz.y + 4.0;
  float knoll = exp(-(kx * kx + kz * kz) * 0.08) * 2.15;
  return hills + dunes + knoll;
}

float fibers(vec2 p, float along) {
  vec2 gv = p * 9.5;
  vec2 id = floor(gv);
  float n = hash12(id);
  float x = abs(fract(gv.x + n * 1.3) - 0.5);
  float width = mix(0.04, 0.11, n);
  float blade = smoothstep(width, 0.0, x);
  float tall = step(along, 0.28 + n * 0.72);
  return blade * tall;
}

vec3 skyOf(vec3 dir) {
  float h = dir.y;
  vec3 col = mix(uFog, uSky, smoothstep(0.0, 0.55, h));
  col = mix(uFog * 0.78, col, smoothstep(-0.12, 0.04, h));
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunColor * pow(sunDot, 900.0) * 1.35;
  col += uSunColor * pow(sunDot, 5.0) * 0.32 * uSunIntensity;
  return col;
}

void main() {
  vec3 rd = normalize(uFwd + uRight * vNdc.x * uAspect * uFovScale + uUp * vNdc.y * uFovScale);
  vec3 ro = cameraPosition;
  vec3 sun = normalize(uSunDir);
  float grassH = 0.55 + uBladeHeight * 0.7;
  vec3 col = skyOf(rd);
  float transmit = 1.0;
  float t = 0.2;
  for (int i = 0; i < 36; i++) {
    vec3 p = ro + rd * t;
    float h = terrain(p.xz);
    float top = h + grassH;
    if (p.y < h) {
      vec3 soil = vec3(0.33, 0.25, 0.15);
      vec3 ground = mix(soil, uBaseA * 0.55, 0.65);
      float wrap = clamp(0.55 + 0.45 * sun.y, 0.25, 1.0);
      vec3 hit = ground * (0.35 + wrap * uSunColor * uSunIntensity);
      col = mix(hit, col, 1.0 - transmit);
      transmit = 0.0;
      break;
    }
    if (p.y < top) {
      float along = clamp((p.y - h) / grassH, 0.0, 1.0);
      vec2 gust = uWindDir * sin(dot(p.xz, uWindDir) * 0.17 - uTime * uWindSpeed) * uWindStrength * along * along;
      gust += vec2(-uWindDir.y, uWindDir.x) * sin(uTime * uWindSpeed * 0.7 + p.x * 0.31) * uGust * 0.12 * along;
      vec2 away = p.xz - uTouch;
      float pd = length(away);
      vec2 push = pd > 0.0001 ? (away / pd) * smoothstep(3.2, 0.15, pd) * uTouchStrength * along : vec2(0.0);
      float dens = fibers(p.xz + gust + push, along);
      vec3 tint = mix(uBaseA, uTipA, along);
      float wrap = 0.45 + 0.55 * clamp(sun.y * 0.5 + 0.5, 0.0, 1.0);
      float absorb = dens * 0.55;
      col += tint * absorb * transmit * wrap * uSunColor * uSunIntensity;
      transmit *= exp(-absorb * 1.35);
      t += 0.07;
      if (transmit < 0.05) break;
    } else {
      t += clamp((p.y - top) * 0.55, 0.18, 1.6);
    }
    if (t > 72.0) break;
  }
  float fog = smoothstep(uRadius * 1.4, uRadius * 4.2, t);
  col = mix(col, uFog, fog * (1.0 - transmit * 0.25));
  gl_FragColor = vec4(col, 1.0);
}
`;

export const shellVert = /* glsl */ `
varying vec3 vWorld;
varying float vLayer;
uniform float uTime;
uniform float uWindStrength;
uniform float uWindSpeed;
uniform float uBladeHeight;
uniform float uTouchStrength;
uniform float uLayer;
uniform vec2 uWindDir;
uniform vec2 uTouch;
void main() {
  vec3 p = position + normal * uLayer * (0.12 + uBladeHeight * 0.62);
  float sway = sin(uTime * uWindSpeed + position.x * 0.17 + uLayer * 2.0);
  p.xz += uWindDir * sway * uWindStrength * uLayer * uLayer * 0.85;
  vec2 away = position.xz - uTouch;
  float d = length(away);
  if (d > 0.0001) p.xz += (away / d) * smoothstep(3.4, 0.12, d) * uTouchStrength * uLayer;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vLayer = uLayer;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const shellFrag = /* glsl */ `
varying vec3 vWorld;
varying float vLayer;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uFog;
uniform vec3 uBaseA;
uniform vec3 uTipA;
uniform float uSunIntensity;
uniform float uRadius;

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec2 gv = vWorld.xz * 18.0;
  vec2 id = floor(gv);
  float n = hash12(id);
  float across = abs(fract(gv.x + n) - 0.5);
  float along = fract(gv.y + n * 1.7);
  float width = mix(0.04, 0.12, n) * (1.15 - vLayer * 0.45);
  float blade = smoothstep(width, 0.0, across) * smoothstep(1.0, 0.35 + vLayer * 0.4, along);
  if (blade < 0.45 || along > mix(0.55, 1.0, n) * (0.35 + vLayer)) discard;
  vec3 tint = mix(uBaseA, uTipA, vLayer);
  vec3 sun = normalize(uSunDir);
  float wrap = clamp(sun.y * 0.45 + 0.55, 0.3, 1.0);
  vec3 col = tint * (0.38 + wrap * uSunColor * uSunIntensity);
  col += uTipA * pow(vLayer, 1.4) * 0.25;
  float fog = smoothstep(uRadius * 1.15, uRadius * 3.3, distance(cameraPosition, vWorld));
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, 1.0);
}
`;
