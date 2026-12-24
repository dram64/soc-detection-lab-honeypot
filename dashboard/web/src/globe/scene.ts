/** The WebGL picture: night Earth, one spark per attack, and the chart they land on. */
import type { Texture } from 'three';
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import cloudsUrl from '../art/earth-clouds.webp';
import dayUrl from '../art/earth-day.webp';
import nightUrl from '../art/earth-night.webp';
import {
  bars,
  COUNTRIES,
  COUNTRY_POINTS,
  END,
  facing,
  FLIGHT,
  HOURS,
  random,
  ROWS,
  sparks,
} from '../lib/timeline';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Label {
  code: string;
  x: number;
  y: number;
  /** True where the name would run off the right edge. */
  flip: boolean;
}
export interface GlobeScene {
  layout(size: { width: number; height: number }, globe: Box, chart: Box): void;
  /** Draws one hour. `drift` turns the globe a little further, in degrees. */
  draw(hour: number, drift: number): Label[];
  dispose(): void;
}

const TRAIL = 30;
const FOV = 24;

const CLIP = /* glsl */ `
  vec4 clip(vec3 p) { return projectionMatrix * modelViewMatrix * vec4(p, 1.0); }
`;

const load = (url: string) =>
  new Promise<Texture>((resolve, reject) => {
    new TextureLoader().load(url, resolve, undefined, reject);
  });

export async function createScene(
  canvas: HTMLCanvasElement,
  colors: string[],
): Promise<GlobeScene> {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const [day, night, clouds] = await Promise.all([load(dayUrl), load(nightUrl), load(cloudsUrl)]);
  for (const t of [day, night, clouds]) {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  const palette = colors.map((c) => new Color(c));
  const scene = new Scene();
  scene.background = new Color('#04060c');
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
  const globe = new Group();
  scene.add(globe);

  const shared = {
    uHour: { value: 0 },
    uPx: { value: 1 },
    uSize: { value: new Vector2(1, 1) },
    /** The chart in pixels: left, baseline, width, height. */
    uChart: { value: new Vector4() },
    uPeak: { value: 1 },
    uBin: { value: 1 },
    uColors: { value: palette },
  };

  // --- Earth: city lights on the dark side, a crescent of daylight at the edge.
  const sun = new Vector3(0.84, 0.4, -0.52).normalize();
  const earth = new Mesh(
    new SphereGeometry(1, 128, 96),
    new ShaderMaterial({
      uniforms: {
        uDay: { value: day },
        uNight: { value: night },
        uClouds: { value: clouds },
        uSun: { value: sun },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main() {
          vUv = uv; vN = normalize(normalMatrix * normal);
          vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uDay, uNight, uClouds; uniform vec3 uSun;
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main() {
          vec3 n = normalize(vN), v = normalize(-vP);
          float light = dot(n, uSun), lit = smoothstep(-0.02, 0.42, light);
          vec3 day = texture2D(uDay, vUv).rgb;
          float cloud = texture2D(uClouds, vUv).r;
          vec3 raw = texture2D(uNight, vUv).rgb;
          vec3 city = max(raw - vec3(0.012, 0.012, 0.022), 0.0);
          float grey = dot(day, vec3(0.3, 0.59, 0.11));
          float land = smoothstep(0.0, 0.05, day.g - day.b * 0.72);
          // Moonlight, so continents read on the dark side.
          vec3 moon = mix(vec3(0.0022, 0.0050, 0.0130), vec3(0.0085, 0.0125, 0.0215) * (0.5 + grey * 3.0), land);
          moon += vec3(0.0060, 0.0085, 0.0140) * cloud;
          moon *= 0.45 + 0.75 * max(dot(n, normalize(vec3(-0.35, 0.45, 0.8))), 0.0);
          vec3 dark = moon + city * vec3(3.4, 2.35, 1.35) * (1.0 - 0.4 * cloud);
          vec3 half_ = normalize(uSun + v);
          float glint = pow(max(dot(n, half_), 0.0), 60.0) * (1.0 - land) * 0.7;
          vec3 bright = (mix(day * 1.1, vec3(0.95), cloud * 0.85)) * (0.15 + 1.25 * max(light, 0.0)) + glint;
          vec3 c = mix(dark, bright, lit);
          c += vec3(0.95, 0.36, 0.12) * smoothstep(0.13, 0.0, abs(light - 0.10)) * 0.018;
          float rim = pow(1.0 - max(dot(n, v), 0.0), 4.2);
          c += vec3(0.16, 0.40, 1.0) * rim * (0.07 + 0.95 * smoothstep(-0.35, 0.6, light));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  globe.add(earth);

  const air = new Mesh(
    new SphereGeometry(1.16, 96, 64),
    new ShaderMaterial({
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uSun: { value: sun } },
      vertexShader: /* glsl */ `
        varying vec3 vP; varying vec3 vC;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz;
          vC = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; varying vec3 vP; varying vec3 vC;
        void main() {
          // Height of this line of sight above the surface.
          vec3 d = normalize(vP), near = d * dot(vC, d) - vC;
          float h = max(length(near) - 1.0, 0.0);
          float glow = exp(-h * 34.0) * 0.30 + exp(-h * 110.0) * 0.65;
          glow *= smoothstep(0.155, 0.05, h);
          float s = 0.05 + 1.25 * smoothstep(-0.35, 0.95, dot(normalize(near), uSun));
          gl_FragColor = vec4(vec3(0.20, 0.47, 1.0) * glow * s, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  globe.add(air);

  // --- Stars.
  const next = random(7);
  const starAt = new Float32Array(900 * 3);
  const starSize = new Float32Array(900);
  for (let i = 0; i < 900; i++) {
    starAt.set([next() * 2 - 1, next() * 2 - 1, 0], i * 3);
    starSize[i] = next() ** 9;
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new BufferAttribute(starAt, 3));
  starGeometry.setAttribute('aSize', new BufferAttribute(starSize, 1));
  const stars = new Points(
    starGeometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uPx: shared.uPx },
      vertexShader: /* glsl */ `
        uniform float uPx; attribute float aSize; varying float vA;
        void main() {
          vA = 0.10 + aSize * 0.75;
          gl_PointSize = uPx * (1.1 + aSize * 1.8);
          gl_Position = vec4(position.xy, 0.9999, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(0.80, 0.88, 1.0), vA * smoothstep(1.0, 0.2, d));
        }`,
    }),
  );
  stars.frustumCulled = false;
  scene.add(stars);

  // --- Countries: a glow that grows with every attack and flares while attacks leave.
  const glow = new Float32Array(COUNTRIES.length);
  const flare = new Float32Array(COUNTRIES.length);
  const main = new Float32Array(COUNTRIES.length);
  const tally = COUNTRIES.map(() => new Array<number>(palette.length).fill(0));
  const history = COUNTRIES.map(() => new Float32Array(HOURS + 1));
  for (const [h, c, g, n] of ROWS) {
    if (c < 0) continue;
    tally[c]![g]! += n;
    history[c]![h + 1]! += n;
  }
  for (const h of history) for (let i = 1; i <= HOURS; i++) h[i]! += h[i - 1]!;
  tally.forEach((t, c) => (main[c] = t.indexOf(Math.max(...t))));
  /** Attacks from one country that landed before a (fractional) hour. */
  const total = (c: number, hour: number) => {
    const h = Math.max(0, Math.min(HOURS, hour));
    const i = Math.min(HOURS - 1, Math.floor(h));
    return history[c]![i]! + (h - i) * (history[c]![i + 1]! - history[c]![i]!);
  };
  const spotGeometry = new BufferGeometry();
  spotGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(COUNTRY_POINTS.flat()), 3),
  );
  const glowAttribute = new BufferAttribute(glow, 1);
  const flareAttribute = new BufferAttribute(flare, 1);
  spotGeometry.setAttribute('aGlow', glowAttribute);
  spotGeometry.setAttribute('aFlare', flareAttribute);
  spotGeometry.setAttribute('aGroup', new BufferAttribute(main, 1));
  const spotScale = { value: 1 };
  const spots = new Points(
    spotGeometry,
    new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { ...shared, uScale: spotScale },
      vertexShader: /* glsl */ `
        uniform float uPx, uScale; uniform vec3 uColors[${palette.length}];
        attribute float aGlow, aFlare, aGroup; varying vec3 vC; varying float vA; varying float vF;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          float face = dot(normalize(normalMatrix * position), normalize(-p.xyz));
          vA = smoothstep(0.02, 0.30, face) * step(0.0001, aGlow + aFlare);
          vF = aFlare; vC = uColors[int(aGroup + 0.5)];
          gl_PointSize = uPx * uScale * (7.0 + 62.0 * aGlow + 46.0 * aFlare);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA; varying float vF;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float soft = pow(max(1.0 - d, 0.0), 2.6), core = smoothstep(0.17, 0.0, d);
          gl_FragColor = vec4(vC * soft * (0.55 + vF) + vec3(1.0, 0.95, 0.86) * core * (0.55 + 0.6 * vF), vA);
          #include <colorspace_fragment>
        }`,
    }),
  );
  spots.frustumCulled = false;
  globe.add(spots);

  // --- Sparks: one per attack, drawn as a short trail. It leaves its country, lifts
  // off the globe, then drops onto the hour it arrived.
  const s = sparks();
  // Height at which each spark lands: the top of the bar at that moment.
  const order = Array.from(s.land.keys()).sort((a, b) => s.land[a]! - s.land[b]!);
  const stack = new Float32Array(s.total);
  let hour = -1;
  let count = 0;
  for (const i of order) {
    const h = Math.floor(s.land[i]!);
    if (h !== hour) [hour, count] = [h, 0];
    stack[i] = ++count;
  }
  const sparkGeometry = new InstancedBufferGeometry();
  const tail = new Float32Array(TRAIL * 3);
  for (let i = 0; i < TRAIL; i++) tail[i * 3] = i / (TRAIL - 1);
  sparkGeometry.setAttribute('position', new BufferAttribute(tail, 3));
  // Only sparks in the air are sent to the graphics card, refreshed once an hour.
  const firstOf = new Array<number>(HOURS + 1).fill(s.total);
  for (let i = s.total - 1; i >= 0; i--) firstOf[Math.floor(s.land[i]!)] = i;
  for (let h = HOURS - 1; h >= 0; h--) firstOf[h] = Math.min(firstOf[h]!, firstOf[h + 1]!);
  const inAir = (h: number): [number, number] => [
    firstOf[Math.max(0, Math.min(HOURS, h))]!,
    firstOf[Math.max(0, Math.min(HOURS, h + FLIGHT + 3))]!,
  ];
  let most = 0;
  for (let h = 0; h < HOURS; h++) most = Math.max(most, inAir(h)[1] - inAir(h)[0]);
  const streams = (
    [
      ['aFrom', s.from, 3],
      ['aLand', s.land, 1],
      ['aGroup', s.group, 1],
      ['aSeed', s.seed, 2],
      ['aStack', stack, 1],
      ['aCrowd', s.crowd, 1],
    ] as const
  ).map(([name, all, size]) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(most * size), size);
    sparkGeometry.setAttribute(name, attribute);
    return { all, size, attribute };
  });
  let loaded = -1;
  const loadSparks = (h: number) => {
    if (h === loaded) return;
    loaded = h;
    const [a, b] = inAir(h);
    for (const { all, size, attribute } of streams) {
      attribute.array.set(all.subarray(a * size, b * size));
      attribute.needsUpdate = true;
    }
    sparkGeometry.instanceCount = b - a;
  };
  const flying = new Points(
    sparkGeometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: shared,
      vertexShader: /* glsl */ `
        uniform float uHour, uPx, uPeak; uniform vec2 uSize; uniform vec4 uChart;
        uniform vec3 uColors[${palette.length}];
        attribute vec3 aFrom; attribute float aLand, aGroup, aStack, aCrowd; attribute vec2 aSeed;
        varying vec3 vC; varying float vA; varying float vHead;
        ${CLIP}
        void main() {
          float back = position.x;
          float t = 1.0 - (aLand - uHour) / ${FLIGHT.toFixed(1)} - back * 0.075;
          gl_PointSize = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vA = 0.0; vHead = 0.0; vC = vec3(0.0);
          if (t <= 0.0 || t >= 1.0) return;
          // Scatter the start a little: the data gives a country, not a street.
          vec3 a = normalize(aFrom + (vec3(aSeed, fract(aSeed.x * 7.3)) - 0.5) * 0.045);
          vec4 p0 = clip(a), p1 = clip(a * (1.22 + 0.34 * aSeed.y) + vec3(0.0, 0.10, 0.0));
          vec2 q0 = p0.xy / p0.w, q1 = p1.xy / p1.w;
          vec2 px = vec2(uChart.x + aLand / ${HOURS.toFixed(1)} * uChart.z,
                         uChart.y - min(aStack / uPeak, 1.0) * uChart.w);
          vec2 q3 = vec2(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0);
          vec2 q2 = vec2(q3.x + (q1.x - q3.x) * 0.10, mix(q3.y, q1.y, 0.62 + 0.2 * aSeed.x));
          float e = mix(t, t * t, 0.55), f = 1.0 - e;
          vec2 q = f * f * f * q0 + 3.0 * f * f * e * q1 + 3.0 * f * e * e * q2 + e * e * e * q3;
          float facing = dot(normalize(normalMatrix * a), normalize(-(modelViewMatrix * vec4(a, 1.0)).xyz));
          gl_Position = vec4(q, facing > 0.0 ? -0.99 : 0.9998, 1.0);
          vHead = 1.0 - back;
          vA = pow(vHead, 1.6) * smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.94, t) * (0.5 + 0.5 * aSeed.y);
          // The few that leave from behind the globe stay faint.
          vA *= mix(0.15, 1.0, smoothstep(-0.05, 0.15, facing));
          // Dim big bursts, or hundreds of overlapping sparks turn white.
          vA *= mix(1.0, 0.16, smoothstep(20.0, 900.0, aCrowd));
          vHead *= 1.0 - 0.6 * smoothstep(20.0, 300.0, aCrowd);
          vC = uColors[int(aGroup + 0.5)];
          gl_PointSize = uPx * mix(0.9, 3.0, vHead * vHead);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA; varying float vHead;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          vec3 c = mix(vC, vec3(1.0), smoothstep(0.90, 1.0, vHead) * 0.65);
          gl_FragColor = vec4(c, vA * smoothstep(1.0, 0.15, d));
          #include <colorspace_fragment>
        }`,
    }),
  );
  flying.frustumCulled = false;
  // Part of the globe, so sparks leave from their country as it turns.
  globe.add(flying);

  // --- The chart the sparks land on.
  const quad = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]);
  const barMaterial = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: shared,
    vertexShader: /* glsl */ `
      uniform float uHour, uPeak, uBin; uniform vec2 uSize; uniform vec4 uChart;
      uniform vec3 uColors[${palette.length}];
      attribute vec4 aBar; varying vec3 vC; varying float vA;
      void main() {
        float start = aBar.x * uBin, grown = clamp((uHour - start) / uBin, 0.0, 1.0);
        float w = uChart.z * uBin / ${HOURS.toFixed(1)};
        float x = uChart.x + aBar.x * w + position.x * max(w - max(0.6, w * 0.22), 1.0);
        float y = uChart.y - mix(aBar.z, aBar.w, position.y) * grown / uPeak * uChart.w;
        float age = (uHour - start - uBin) / 7.0;
        vA = grown > 0.0 ? 1.0 : 0.0;
        vC = uColors[int(aBar.y + 0.5)] * (0.80 + 0.9 * exp(-max(age, 0.0)));
        gl_Position = vec4(x / uSize.x * 2.0 - 1.0, 1.0 - y / uSize.y * 2.0, -0.995, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() {
        gl_FragColor = vec4(vC, vA);
        #include <colorspace_fragment>
      }`,
  });
  const chart = new Mesh(new InstancedBufferGeometry(), barMaterial);
  chart.frustumCulled = false;
  chart.renderOrder = 2;
  scene.add(chart);

  const faces = facing();
  const point = new Vector3();
  const toCamera = new Vector3();
  let width = 1;
  let height = 1;

  return {
    layout(size, at, box) {
      ({ width, height } = size);
      const ratio = Math.min(devicePixelRatio || 1, 2);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      const radius = Math.min(at.width, at.height) / 2;
      const tan = Math.tan((FOV * Math.PI) / 360);
      camera.position.z = Math.sqrt((height / 2 / tan / radius) ** 2 + 1);
      camera.aspect = width / height;
      camera.setViewOffset(
        width,
        height,
        width / 2 - (at.x + at.width / 2),
        height / 2 - (at.y + at.height / 2),
        width,
        height,
      );
      spotScale.value = radius / 320;
      shared.uPx.value = ratio;
      shared.uSize.value.set(width, height);
      shared.uChart.value.set(box.x, box.y + box.height, box.width, box.height);
      // At least 3 pixels per bar.
      const bin = [1, 2, 3, 4, 6].find((b) => (box.width / HOURS) * b >= 2.9) ?? 6;
      const data = bars(bin);
      shared.uBin.value = bin;
      shared.uPeak.value = data.peak;
      const geometry = new InstancedBufferGeometry();
      geometry.instanceCount = data.bars.length;
      geometry.setAttribute('position', new BufferAttribute(quad, 3));
      geometry.setAttribute(
        'aBar',
        new InstancedBufferAttribute(
          new Float32Array(data.bars.flatMap((b) => [b.bin, b.group, b.from, b.to])),
          4,
        ),
      );
      chart.geometry.dispose();
      chart.geometry = geometry;
    },

    draw(now, drift) {
      shared.uHour.value = now;
      loadSparks(Math.floor(now));
      const i = Math.max(0, Math.min(HOURS - 2, Math.floor(now)));
      const f = Math.max(0, Math.min(1, now - i));
      const [a, b] = [faces[i]!, faces[i + 1]!];
      const lon = a[0] + (b[0] - a[0]) * f - drift;
      const lat = a[1] + (b[1] - a[1]) * f;
      globe.rotation.set((lat * Math.PI) / 180, ((-90 - lon) * Math.PI) / 180, 0);

      const recent: { c: number; n: number }[] = [];
      for (let c = 0; c < COUNTRIES.length; c++) {
        glow[c] = Math.sqrt(total(c, now) / 6000);
        // Sparks leave one flight before they land.
        const leaving = total(c, now + FLIGHT) - total(c, now + FLIGHT - 3);
        flare[c] = Math.min(1, Math.sqrt(leaving / 2500));
        // While playing, name who is attacking now; at the end, who attacked most.
        const n = now >= END ? total(c, now) : total(c, now + FLIGHT) - total(c, now - 4);
        if (n >= 25) recent.push({ c, n });
      }
      glowAttribute.needsUpdate = true;
      flareAttribute.needsUpdate = true;
      renderer.render(scene, camera);

      // Name the busiest countries that face the viewer, without overlaps.
      const labels: Label[] = [];
      for (const { c } of recent.sort((p, q) => q.n - p.n)) {
        if (labels.length === 4) break;
        point.set(...COUNTRY_POINTS[c]!).applyMatrix4(globe.matrixWorld);
        toCamera.copy(camera.position).sub(point).normalize();
        if (point.dot(toCamera) < 0.28) continue;
        point.project(camera);
        const x = ((point.x + 1) / 2) * width;
        const y = ((1 - point.y) / 2) * height;
        if (labels.some((l) => Math.abs(l.x - x) < 130 && Math.abs(l.y - y) < 34)) continue;
        labels.push({ code: COUNTRIES[c]!, x, y, flip: x > width - 130 });
      }
      return labels;
    },

    dispose() {
      scene.traverse((o) => {
        if (o instanceof Mesh || o instanceof Points) {
          (o.geometry as BufferGeometry).dispose();
          (o.material as ShaderMaterial).dispose();
        }
      });
      for (const t of [day, night, clouds]) t.dispose();
      renderer.dispose();
    },
  };
}
