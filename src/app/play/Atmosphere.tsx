"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Points, Vector3 } from "three";
import { R } from "@/lib/play/ranch";
import type { Game } from "@/lib/play/game";

const dustVertex = `
  uniform float time, scale, speed;
  attribute float seed;
  varying float strength, haze;
  void main(){
    vec3 p = position;
    float t = time * (.24 + seed * .26) + seed*379.;
    p += vec3(sin(t), cos(t*.83), sin(t*.63)) * .19;
    vec4 eye = modelViewMatrix * vec4(p,1.);
    float d = -eye.z;
    haze = step(.978,seed);
    float size = mix(.019 + seed*.035, 3.8, haze);
    gl_PointSize = clamp(scale*size/max(d,1.),1.,180.);
    strength = smoothstep(1.5,5.,d)*(1.-smoothstep(18.,31.,d))
      * mix((.34+.16*sin(t*3.)+.16*speed),.085,haze);
    gl_Position = projectionMatrix * eye;
  }`;
const dustFragment = `
  varying float strength, haze;
  void main(){
    float r=length(gl_PointCoord-.5)*2.;
    float alpha=pow(max(0.,1.-r*r),2.);
    gl_FragColor=vec4(mix(vec3(.97,.93,.81),vec3(.55,.73,1.),haze),alpha*strength);
  }`;

const trailVertex = `
  uniform float scale;
  attribute float life;
  varying float opacity;
  void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    gl_PointSize=scale*mix(.46,.15,life)/max(1.,-eye.z);
    opacity=life*.56;
    gl_Position=projectionMatrix*eye;
  }`;
const trailFragment = `
  varying float opacity;
  void main(){
    float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(1.,.96,.82,opacity*(1.-smoothstep(.08,.5,d)));
  }`;

// Dust occupies two shells around the globe. Perspective makes nearby specks
// pass the camera faster than those near the horizon.
const count = 4600,
  limit = 64;
export function Atmosphere({ g }: { g: Game }) {
  const dust = useRef<Points>(null!),
    trail = useRef<Points>(null!);
  const data = useMemo(() => {
    const positions = new Float32Array(count * 3),
      seeds = new Float32Array(count);
    const v = new Vector3();
    for (let i = 0; i < count; i++) {
      const altitude =
        i % 3 === 0 ? 2.4 + Math.random() * 5 : 0.35 + Math.random() * 2.1;
      v.randomDirection()
        .multiplyScalar(R + altitude)
        .toArray(positions, i * 3);
      seeds[i] = Math.random();
    }
    return {
      positions,
      seeds,
      uniforms: {
        time: { value: 0 },
        scale: { value: 0 },
        speed: { value: 0 },
      },
      puffs: new Float32Array(limit * 3),
      life: new Float32Array(limit),
      velocity: new Float32Array(limit * 3),
      cursor: 0,
      lastStep: 0,
      airborne: false,
      point: v,
    };
  }, []);
  useFrame(({ size, gl }, delta) => {
    if (g.paused) return;
    const dt = Math.min(0.08, delta),
      { uniforms, life, puffs, velocity, point } = data;
    uniforms.scale.value = size.height * gl.getPixelRatio();
    uniforms.time.value += dt;
    uniforms.speed.value = g.spectating ? 0 : g.motion.length() / 7;
    dust.current.quaternion.copy(g.rotation);
    trail.current.quaternion.copy(g.rotation);
    if (g.spectating) return;
    const landed = data.airborne && g.height === 0;
    const step = g.moving && !g.height && g.stride - data.lastStep >= 1.65;
    data.airborne = g.height > 0;
    if (step || landed) {
      data.lastStep = g.stride;
      const n = landed ? 14 : g.motion.length() > 5 ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const k = data.cursor++ % limit,
          a = Math.random() * Math.PI * 2;
        const x = Math.cos(a),
          z = Math.sin(a);
        const inv = g.rotation.clone().invert();
        point
          .set(
            x * 0.22 - g.motion.x * 0.046,
            R + 0.09,
            z * 0.22 - g.motion.z * 0.046,
          )
          .applyQuaternion(inv)
          .toArray(puffs, k * 3);
        point
          .set(
            x * 0.66 - g.motion.x * 0.09,
            0.35 + Math.random() * 0.54,
            z * 0.66 - g.motion.z * 0.09,
          )
          .applyQuaternion(inv)
          .toArray(velocity, k * 3);
        life[k] = 1;
      }
    }
    let dirty = false;
    for (let i = 0; i < limit; i++) {
      if (life[i] <= 0) continue;
      dirty = true;
      life[i] = Math.max(0, life[i] - dt * 1.65);
      for (let j = 3 * i; j < 3 * i + 3; j++) puffs[j] += velocity[j] * dt;
    }
    if (dirty) {
      const attributes = trail.current.geometry.attributes;
      attributes.position.needsUpdate = true;
      attributes.life.needsUpdate = true;
    }
  });
  return (
    <>
      <points ref={dust} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[data.positions, 3]}
          />
          <bufferAttribute attach="attributes-seed" args={[data.seeds, 1]} />
        </bufferGeometry>
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          uniforms={data.uniforms}
          vertexShader={dustVertex}
          fragmentShader={dustFragment}
        />
      </points>
      <points ref={trail} visible={!g.spectating} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[data.puffs, 3]}
          />
          <bufferAttribute attach="attributes-life" args={[data.life, 1]} />
        </bufferGeometry>
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={data.uniforms}
          vertexShader={trailVertex}
          fragmentShader={trailFragment}
        />
      </points>
    </>
  );
}
