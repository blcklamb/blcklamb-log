"use client";
import { useFrame } from "@react-three/fiber";

import { useMemo, useRef } from "react";
import { Group, AdditiveBlending, DoubleSide, ShaderMaterial } from "three";
import type { Game } from "@/lib/play/game";

// The trail narrows and loses brightness away from the incandescent head.
const vertex = `
 varying vec2 vUv;
 void main(){ vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
`;
const fragment = `
 varying vec2 vUv;
 void main(){
 float x=vUv.x, y=abs(vUv.y-.5);
 float beam=exp(-y*65.)*pow(1.-x,1.8);
 float haze=exp(-y*12.)*pow(1.-x,2.);
 vec3 color=mix(vec3(1.,.82,.5),vec3(.32,.68,1.),smoothstep(.0,.36,x));
 gl_FragColor=vec4(color,beam+.55*haze);
 }`;
const halo = `
 varying vec2 vUv;
 void main(){
 float d=length(vUv-.5)*2.;
 gl_FragColor=vec4(1.,.77,.45,pow(max(0.,1.-d),3.));
 }`;
const curtain = `
 varying vec2 vUv;
 uniform float time;
 void main(){
 float x=vUv.x*6.283185;
 float drift=x*6.+time*.16;
 float y=vUv.y-.14*sin(drift)-.065*sin(3.*drift+time*.45);
 float intensity=smoothstep(.08,.22,y)*(1.-smoothstep(.22,.88,y));
 float rays=.72+.16*sin(127.*x+3.*sin(drift))+.12*sin(73.*x-time);
 vec3 hue=mix(vec3(.15,.98,.73),vec3(.6,.28,1.),smoothstep(.18,.64,y));
 gl_FragColor=vec4(hue,intensity*rays*.46*smoothstep(0.,.12,vUv.y)*(1.-smoothstep(.9,1.,vUv.y)));
 }`;
// Each depth layer uses one draw call. The four facets stay aligned to the camera.
const starVertex = `
  uniform float time;
  uniform float pixelRatio;
  attribute float seed;
  varying float light;
  varying float tint;
  void main(){
    vec4 eye = modelViewMatrix * vec4(position, 1.);
    light = .76 + .21*sin(time*(.6 + seed) + seed*171.);
    tint = fract(seed*71.);
    float size = 1.6 + 8. * pow(seed, 8.);
    gl_PointSize = pixelRatio * clamp(size * 49. / max(1., -eye.z), 1.6, 12.);
    gl_Position = projectionMatrix * eye;
  }`;
const starFragment = `
  varying float light;
  varying float tint;
  void main(){
    vec2 p = gl_PointCoord * 2. - 1.;
    vec2 q = abs(p);
    float edge = max(q.x,q.y) + 1.85 * min(q.x,q.y);
    float alpha = 1. - smoothstep(1.-fwidth(edge)*.45, 1.+fwidth(edge)*.45, edge);
    vec3 color = mix(vec3(.64,.76,1.),vec3(1.,.91,.68),tint);
    float facet = p.x > 0. ? .74 : 1.;
    if(p.y < 0.) facet += .19;
    gl_FragColor = vec4(color * facet, alpha * light);
  }`;

function StarField({ count, radius }: { count: number; radius: number }) {
  const material = useRef<ShaderMaterial>(null!);
  const uniforms = useMemo(
    () => ({ time: { value: 0 }, pixelRatio: { value: 1 } }),
    [],
  );
  const { positions, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3),
      seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const y = 2 * Math.random() - 1,
        angle = Math.random() * Math.PI * 2;
      const r = radius + Math.random() * 28,
        span = r * Math.sqrt(1 - y * y);
      positions.set(
        [span * Math.cos(angle), r * y, span * Math.sin(angle)],
        i * 3,
      );
      seeds[i] = Math.random();
    }
    return { positions, seeds };
  }, [count, radius]);
  useFrame(({ clock, gl }) => {
    material.current.uniforms.time.value = clock.elapsedTime;
    material.current.uniforms.pixelRatio.value = gl.getPixelRatio();
  });
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-seed" args={[seeds, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={starVertex}
        fragmentShader={starFragment}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
export function Sky({ g }: { g: Game }) {
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const near = useRef<Group>(null!),
    far = useRef<Group>(null!),
    meteor = useRef<Group>(null!),
    clock = useRef(0);
  useFrame(({ camera, size }, dt) => {
    if (g.paused) return;
    clock.current += dt;
    const t = g.spectating ? clock.current : g.time;
    uniforms.time.value = t;
    const phase = t % 17;
    // Camera-relative streak keeps the playable timing window visible on narrow screens.
    const m = meteor.current;
    m.visible = phase < 2.5;
    const w = (24 * size.width) / size.height;
    m.quaternion.copy(camera.quaternion);
    m.position
      .set(w * (0.43 - phase * 0.34), 10.3 - phase * 2.55, -27)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    m.rotateZ(Math.atan2(2.55, w * 0.34));
    m.scale.setScalar(Math.max(0, Math.min(1, phase * 6, (2.5 - phase) * 5)));
    near.current.rotation.y =
      t * 0.009 + g.rotation.y * 0.12 + g.rotation.z * 0.09;
    near.current.rotation.x = g.rotation.x * 0.1;
    far.current.rotation.y = t * 0.0015 + g.rotation.z * 0.017;
  });
  return (
    <>
      {g.p.earned.includes(6) && (
        <mesh position-y={11}>
          <cylinderGeometry args={[31, 28, 12, 128, 1, true]} />
          <shaderMaterial
            side={DoubleSide}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            vertexShader={vertex}
            fragmentShader={curtain}
          />
        </mesh>
      )}
      <group ref={far}>
        <StarField radius={80} count={4200} />
        <group position={[-22, 7, -47]} rotation={[0.14, 0, -0.33]}>
          <mesh>
            <icosahedronGeometry args={[3.8, 1]} />
            <meshStandardMaterial color="#b39ae3" flatShading roughness={1} />
          </mesh>
          {[5, 5.7, 6.2].map((r, i) => (
            <mesh key={r} rotation-x={1.67}>
              <ringGeometry args={[r, r + (i === 0 ? 0.55 : 0.2), 16]} />
              <meshBasicMaterial
                color={["#f3d9fe", "#c3b3fa", "#ffdda5"][i]}
                transparent
                opacity={0.7}
                side={DoubleSide}
              />
            </mesh>
          ))}
        </group>
      </group>
      <group ref={near}>
        <StarField radius={35} count={520} />
      </group>
      <group ref={meteor}>
        <mesh position-x={3.6}>
          <planeGeometry args={[7.2, 1.5]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            vertexShader={vertex}
            fragmentShader={fragment}
          />
        </mesh>
        <mesh>
          <planeGeometry args={[1.45, 1.45]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            vertexShader={vertex}
            fragmentShader={halo}
          />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.115, 0]} />
          <meshBasicMaterial color="#ffffef" />
        </mesh>
        {Array.from({ length: 15 }, (_, i) => (
          <mesh
            key={i}
            position={[
              0.3 + i * 0.27,
              Math.sin(i * 84) * (0.09 + i * 0.015),
              0,
            ]}
            scale={[0.09, 0.018, 0.018]}
          >
            <octahedronGeometry />
            <meshBasicMaterial
              color="#ffd994"
              transparent
              opacity={1 - i / 15}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
