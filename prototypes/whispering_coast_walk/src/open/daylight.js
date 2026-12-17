import * as T from './vendor/three.module.min.js';
import { beaconBeam } from './landmarks.js';
import { clamp, buildings, height } from './land.js';

function skyDome() {
  const sky = new T.Mesh(
    new T.SphereGeometry(290, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new T.Color() },
        horizon: { value: new T.Color() },
        disc: { value: new T.Vector3() },
        cloudColor: { value: new T.Color() },
        clock: { value: 0 },
        night: { value: 0 },
        cloudiness: { value: 0 },
      },
      vertexShader: `varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
    uniform vec3 topColor,horizon,disc,cloudColor;
    uniform float clock,night,cloudiness;
    float hash(vec2 p){
      vec3 p3=fract(p.xyx*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 d=normalize(dir);
      vec3 c=mix(horizon,topColor,1.-exp(-max(0.,d.y)*3.48));
      if(d.y>0.){
        vec2 p=d.xz/(d.y+.075);
        vec2 star=p*95.;
        float sparkle=smoothstep(.987,.999,hash(floor(star)))*(1.-smoothstep(.025,.17,length(fract(star)-.5)));
        c+=vec3(.92,.94,1.)*sparkle*night;
        float angle=length(d-disc);
        vec3 light=mix(vec3(1.,.73,.31),vec3(.61,.84,1.),night);
        c+=light*((1.-smoothstep(.027,.029,angle))+exp(-angle*9.)*.8)*(1.-cloudiness);
        p=p*1.85+vec2(clock*.015,clock*.004);
        float n=noise(p)*.56+noise(p*2.4)*.265+noise(p*6.2)*.135+noise(p*13.)*.04;
        float mass=n+cloudiness*.2;
        float clouds=smoothstep(.515,.585,mass)*smoothstep(.03,.18,d.y);
        vec3 billow=mix(cloudColor*.74,cloudColor,smoothstep(.51,.65,mass));
        c=mix(c,billow,clouds);
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  sky.renderOrder = 1;
  return sky;
}

// Warm points of light are shared by all the windows. No per-window shadow pass.
function lanterns(scene) {
  const dots = [];
  for (const [id, x, z, w, d] of buildings) {
    const y = height(x, z);
    if (id === 'beacon') {
      dots.push(x, y + 14, z);
      continue;
    }
    if (['horn_shop', 'well', 'windmill_mill', 'herb_greenhouse'].includes(id)) continue;
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        dots.push(x + w * 0.31 * dx, y + 2.05, z + dz * (d * 0.5 + 0.34));
        if (id === 'seabreeze_inn') dots.push(x + w * 0.31 * dx, y + 4.35, z + dz * (d * 0.5 + 0.34));
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(dots, 3));
  const material = new T.ShaderMaterial({
    uniforms: { brightness: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `void main(){vec4 view=modelViewMatrix*vec4(position,1.);
      gl_PointSize=min(235.,1900./max(1.,-view.z));gl_Position=projectionMatrix*view;}`,
    fragmentShader: `uniform float brightness;
      void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(1.,.59,.185,brightness*pow(max(0.,1.-r),3.));}`,
  });
  scene.add(new T.Points(geometry, material));
  return material.uniforms.brightness;
}

export function daylight(scene, windows, wind, ocean) {
  const sky = skyDome(),
    lamps = lanterns(scene);
  const [, bx, bz] = buildings.find(([id]) => id === 'beacon');
  const sweep = beaconBeam(scene, bx, height(bx, bz) + 14.05, bz);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffe4b6, 2.12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -39, right: 39, top: 39, bottom: -39, near: 1, far: 165 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.042;
  sun.shadow.bias = -0.00023;
  const fill = new T.HemisphereLight(0xfffcf7, 0xffd8c6, 1.62);
  scene.add(sun, sun.target, fill);
  scene.fog = new T.FogExp2(0xffefce, 0.009);
  const uniforms = sky.material.uniforms;
  const tmp = new T.Color();
  let cloud = 0;
  return (time, p, camera, minute, weather, dt) => {
    const hour = minute / 60;
    const elevation = Math.sin(((hour - 5.6) * Math.PI) / 13.4);
    const day = T.MathUtils.smoothstep(elevation, -0.18, 0.31);
    const night = 1 - day;
    const amber = 1 - T.MathUtils.smoothstep(Math.abs(elevation), 0, 0.52);
    const occlusion = { rain: 1, fog: 0.95, cloudy: 0.69, windy: 0.21 }[weather] || 0;
    cloud += (occlusion - cloud) * (1 - Math.exp(-2 * dt));
    const azimuth = ((hour - 12) * Math.PI) / 13.4;
    const direction = uniforms.disc.value
      .set(Math.sin(azimuth), Math.max(0.085, Math.abs(elevation)), 0.49)
      .normalize();
    const tone = (color, dayColor, sunsetColor, nightColor, gray) => {
      color
        .set(dayColor)
        .lerp(tmp.set(nightColor), night)
        .lerp(tmp.set(sunsetColor), amber * clamp(day + 0.18, 0, 1));
      if (gray) color.lerp(tmp.set(gray).multiplyScalar(0.12 + 0.88 * day), cloud);
    };
    sky.position.copy(camera.position);
    tone(uniforms.topColor.value, 0x2784d4, 0x6c70af, 0x101839, 0x7490aa);
    tone(uniforms.horizon.value, 0xd1edea, 0xffb46b, 0x3b5071, 0xc4d1d4);
    tone(uniforms.cloudColor.value, 0xfffcf4, 0xffca90, 0x293457, 0x9caec1);
    uniforms.clock.value = time;
    uniforms.night.value = night;
    uniforms.cloudiness.value = cloud;
    scene.fog.color.copy(uniforms.horizon.value);
    scene.fog.density = weather === 'fog' ? 0.035 : 0.007 + 0.01 * cloud;
    sun.position.copy(p).addScaledVector(direction, 82);
    sun.target.position.copy(p);
    sun.intensity = (0.49 + day * 1.97) * (1 - 0.79 * cloud);
    tone(sun.color, 0xffebc2, 0xff9644, 0xb4c7ff);
    fill.intensity = 1.59 - 0.86 * night;
    tone(fill.color, 0xd6ebff, 0xffd2c0, 0x8baeff, 0xd9efff);
    tone(fill.groundColor, 0xe2c292, 0xc58b75, 0x605d8b);
    lamps.value = clamp(night + 0.67 * amber, 0, 1);
    sweep(time, lamps.value, cloud, camera);
    windows.emissive.set(0xffad43).multiplyScalar(lamps.value * 1.4);
    wind.elapsed.value = time;
    wind.breeze.value = weather === 'windy' ? 1.55 : weather === 'rain' ? 1 : 0.59;
    tone(wind.meadowLight.value, 0xfffde3, 0xffbc84, 0x607297, 0xc2c9d3);
    ocean.tick.value = time;
    ocean.swell.value = 0.68 + wind.breeze.value * 0.46;
    ocean.light.value = (0.11 + 0.89 * day) * (1 - 0.37 * cloud);
    ocean.reflection.value.copy(uniforms.horizon.value);
    ocean.sunDir.value.copy(direction);
  };
}
