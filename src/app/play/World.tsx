"use client";
import { useMemo, useRef, useEffect, ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, Sparkles, OrbitControls } from "@react-three/drei";
import {
  Box3,
  Color,
  Group,
  Mesh,
  Vector3,
  IcosahedronGeometry,
  Float32BufferAttribute,
  MeshStandardMaterial,
  Shape,
} from "three";
import { Ufo } from "@/components/Ufo";
import {
  R,
  items,
  decorations,
  tree,
  centers,
  offset,
  orient,
  palette,
  region,
} from "@/lib/play/ranch";
import { crystals, pit, fence } from "@/lib/play/physics";
import { Atmosphere } from "./Atmosphere";
import { Sky } from "./Sky";
import { Game } from "@/lib/play/game";

function Anchor({ at, children }: { at: Vector3; children: ReactNode }) {
  return (
    <group position={at.clone().multiplyScalar(R)} quaternion={orient(at)}>
      {children}
    </group>
  );
}
function Lamb({ black = false }: { black?: boolean }) {
  const { scene } = useGLTF("/sheep.glb");
  const model = useMemo(() => {
    const m = scene.clone(),
      box = new Box3().setFromObject(m);
    m.scale.multiplyScalar(1 / (box.max.y - box.min.y));
    const bounds = new Box3().setFromObject(m);
    m.position.y -= bounds.min.y;
    if (black)
      m.traverse((o) => {
        if (o instanceof Mesh && o.name.includes("Fur"))
          o.material = new MeshStandardMaterial({ color: "#232236" });
      });
    return m;
  }, [scene, black]);
  return <primitive object={model} />;
}
function Shadow({ size = 1 }) {
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      position-y={0.025}
      scale={[size, size * 0.67, 1]}
    >
      <circleGeometry args={[0.58, 20]} />
      <meshBasicMaterial color="#13243c" transparent opacity={0.28} />
    </mesh>
  );
}
function Ground() {
  const geo = useMemo(() => {
    const sphere = new IcosahedronGeometry(R, 38),
      pos = sphere.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i += 3) {
      const v = new Vector3().fromBufferAttribute(pos, i);
      const c = new Color(palette[region(v)]).multiplyScalar(
        0.9 + 0.13 * Math.sin(i * 12.353),
      );
      for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b);
    }
    sphere.setAttribute("color", new Float32BufferAttribute(colors, 3));
    return sphere;
  }, []);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial vertexColors flatShading />
    </mesh>
  );
}
function Pine() {
  return (
    <group>
      <mesh position-y={0.55}>
        <cylinderGeometry args={[0.12, 0.19, 1.2, 7]} />
        <meshStandardMaterial color="#825142" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position-y={1 + i * 0.53}>
          <coneGeometry args={[0.88 - i * 0.15, 1.45, 8]} />
          <meshStandardMaterial
            flatShading
            color={["#19746b", "#29936b", "#69bf77"][i]}
          />
        </mesh>
      ))}
    </group>
  );
}
function Mushroom({ big = false, lit = false }) {
  return (
    <group scale={big ? 2.3 : 1}>
      <mesh position-y={0.28}>
        <cylinderGeometry args={[0.12, 0.18, 0.56, 8]} />
        <meshStandardMaterial color="#ffe6bc" />
      </mesh>
      <mesh position-y={0.53} scale-y={0.7}>
        <sphereGeometry
          args={[0.48, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.57]}
        />
        <meshStandardMaterial
          color="#f877ae"
          emissive={lit ? "#b84fac" : "#000"}
          flatShading
        />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[0.28 * Math.cos(i * 2), 0.8, 0.28 * Math.sin(i * 2)]}
        >
          <sphereGeometry args={[0.075, 6, 4]} />
          <meshBasicMaterial color="#fff2ca" />
        </mesh>
      ))}
    </group>
  );
}
const star = new Shape();
for (let i = 0; i <= 10; i++) {
  const a = (i * Math.PI) / 5,
    r = i % 2 ? 0.19 : 0.4;
  star[i ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a));
}
function Token({ item, g }: { item: (typeof items)[number]; g: Game }) {
  const ref = useRef<Group>(null!),
    glow = useRef<Group>(null!);
  useFrame(() => {
    ref.current.position.y =
      (item.kind === 1 ? 2.55 : 0.53) +
      0.085 * Math.sin(g.time * 3 + item.pos.x * 20);
    ref.current.rotation.y = g.time * 1.3;
    if ([1, 4, 5].includes(item.kind)) {
      ref.current.quaternion
        .copy(orient(item.pos).invert())
        .multiply(g.rotation.clone().invert());
      ref.current.rotateX(-0.42);
      ref.current.rotateY(0.32 * Math.sin(g.time * 2));
    }
    glow.current.visible = !g.spectating && g.near(item.pos, 3.2);
  });
  return (
    <Anchor at={item.pos}>
      <Shadow size={0.58} />
      <group ref={ref}>
        {item.kind === 0 ? (
          <>
            <mesh>
              <dodecahedronGeometry args={[0.32]} />
              <meshStandardMaterial color="#ff344d" flatShading />
            </mesh>
            <mesh
              position={[0.1, 0.32, 0]}
              rotation-z={-0.6}
              scale={[0.18, 0.08, 0.08]}
            >
              <sphereGeometry />
              <meshStandardMaterial color="#bafa65" />
            </mesh>
          </>
        ) : item.kind === 1 ? (
          <mesh>
            <extrudeGeometry
              args={[
                star,
                {
                  depth: 0.08,
                  bevelThickness: 0.055,
                  bevelSize: 0.035,
                  bevelSegments: 1,
                },
              ]}
            />
            <meshStandardMaterial
              flatShading
              color="#ffdd52"
              emissive="#d1860a"
            />
          </mesh>
        ) : item.kind === 2 ? (
          <mesh scale-y={1.5}>
            <octahedronGeometry args={[0.32]} />
            <meshStandardMaterial
              color="#7cfaff"
              emissive="#127ca7"
              flatShading
            />
          </mesh>
        ) : item.kind === 3 ? (
          <group position-y={-0.37} scale={0.76}>
            <Mushroom />
          </group>
        ) : item.kind === 4 ? (
          <mesh>
            <torusGeometry args={[0.27, 0.1, 8, 16, 4.5]} />
            <meshStandardMaterial color="#ffefb1" emissive="#df9832" />
          </mesh>
        ) : (
          <mesh>
            <torusGeometry args={[0.25, 0.11, 6, 6]} />
            <meshStandardMaterial color="#94ffff" emissive="#14859c" />
          </mesh>
        )}
        <group ref={glow}>
          {[0, 1, 2, 3].map((i) => (
            <mesh
              key={i}
              position={[Math.sin(i * 2) * 0.48, 0.52 * Math.cos(i * 2), 0.32]}
              scale={[0.045, 0.12, 0.045]}
            >
              <octahedronGeometry />
              <meshBasicMaterial color="#fffbc5" />
            </mesh>
          ))}
        </group>
      </group>
    </Anchor>
  );
}
function Resonator({ g, index }: { g: Game; index: number }) {
  const ref = useRef<MeshStandardMaterial>(null!);
  const color = ["#ff568b", "#45cbff", "#ffe046"][index];
  useFrame(() => {
    ref.current.emissiveIntensity = g.trials.flash === index ? 3 : 0.32;
  });
  return (
    <Anchor at={crystals[index]}>
      <mesh position-y={0.75} scale={[0.48, 0.82, 0.48]}>
        <octahedronGeometry />
        <meshStandardMaterial
          ref={ref}
          flatShading
          color={color}
          emissive={color}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}>
        <torusGeometry args={[0.7, 0.045, 8, 32]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </Anchor>
  );
}
function Boulder({ g }: { g: Game }) {
  const group = useRef<Group>(null!);
  useFrame(() => {
    group.current.position.copy(g.trials.rock).multiplyScalar(R + 0.55);
    group.current.quaternion.copy(orient(g.trials.rock));
  });
  return (
    <>
      <group ref={group}>
        <mesh>
          <icosahedronGeometry args={[0.62, 1]} />
          <meshStandardMaterial
            flatShading
            color="#fb9857"
            emissive="#77321b"
          />
        </mesh>
      </group>
      <Anchor at={pit}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.05}>
          <ringGeometry args={[0.74, 1, 40]} />
          <meshBasicMaterial color="#b6ffed" />
        </mesh>
        <Sparkles count={18} size={5} scale={[1.5, 1, 1.5]} />
      </Anchor>
    </>
  );
}
function Scenery({ g }: { g: Game }) {
  const has = (id: number) => g.p.earned.includes(id);
  return (
    <>
      <Anchor at={tree}>
        <Pine />
      </Anchor>
      {decorations.map(({ at, zone, i }) => {
        return (
          <Anchor key={zone + "-" + i} at={at}>
            <group scale={0.5 + (i % 3) * 0.25}>
              {zone === 0 ? (
                <Pine />
              ) : zone === 1 ? (
                <Mushroom lit={has(2)} />
              ) : zone === 2 ? (
                <mesh scale={[0.55, 1.6, 0.55]} position-y={0.65}>
                  <octahedronGeometry />
                  <meshStandardMaterial
                    flatShading
                    color="#85edff"
                    emissive={has(2) ? "#38ffff" : "#225482"}
                  />
                </mesh>
              ) : zone === 3 ? (
                <mesh rotation-x={-Math.PI / 2}>
                  <torusGeometry args={[0.68, 0.18, 6, 12]} />
                  <meshStandardMaterial color="#687499" />
                </mesh>
              ) : (
                <mesh position-y={0.24}>
                  <dodecahedronGeometry args={[0.55]} />
                  <meshStandardMaterial color="#935979" flatShading />
                </mesh>
              )}
            </group>
          </Anchor>
        );
      })}
      {fence.map((at, i) => (
        <Anchor key={i} at={at}>
          <mesh position-y={0.5}>
            <boxGeometry args={[0.16, 1, 0.16]} />
            <meshStandardMaterial color="#f4ce92" />
          </mesh>
          {[0.35, 0.75].map((y) => (
            <mesh key={y} position-y={y}>
              <boxGeometry args={[1.3, 0.14, 0.1]} />
              <meshStandardMaterial color="#d79660" />
            </mesh>
          ))}
        </Anchor>
      ))}
      <Anchor at={centers[1]}>
        <group scale-y={0.28}>
          <Mushroom big />
        </group>
        {has(3) && (
          <Sparkles
            count={90}
            scale={[10, 4, 10]}
            size={7}
            color="#fffc7e"
            position-y={1.5}
          />
        )}
      </Anchor>
      <Anchor at={centers[4]}>
        {[0.5, 1, 1.4].map((r) => (
          <mesh key={r} rotation-x={-Math.PI / 2} position-y={0.04}>
            <torusGeometry args={[r, 0.045, 6, 6]} />
            <meshBasicMaterial color="#7afffa" />
          </mesh>
        ))}
        {!has(5) && <Ufo scale={2} position={[0, 1, -2.5]} />}
      </Anchor>
      {has(0) &&
        Array.from({ length: 42 }, (_, i) => (
          <Anchor
            key={i}
            at={offset(
              0,
              Math.cos(i * 2.4) * (1 + (i % 8)),
              Math.sin(i * 2.4) * (1 + (i % 8)),
            )}
          >
            <mesh position-y={0.14}>
              <dodecahedronGeometry args={[0.16]} />
              <meshStandardMaterial
                color={["#fff8be", "#ff8dbc", "#ffe05c"][i % 3]}
              />
            </mesh>
          </Anchor>
        ))}
      {g.herd.map((sheep, i) => (
        <RoamingLamb key={i} g={g} index={i} />
      ))}
      {g.trials.zone === 2 &&
        crystals.map((_, i) => <Resonator g={g} index={i} key={i} />)}
      {g.trials.zone === 3 && <Boulder g={g} />}
      {g.trials.gate && (
        <Anchor at={g.trials.gate.at}>
          <group position-y={g.trials.gate.air ? 2.65 : 0.78}>
            <mesh>
              <torusGeometry args={[1, 0.075, 10, 48]} />
              <meshBasicMaterial color="#fff077" />
            </mesh>
            <mesh rotation-y={Math.PI / 2}>
              <torusGeometry args={[1, 0.04, 8, 40]} />
              <meshBasicMaterial color="#9dffef" />
            </mesh>
            <Sparkles count={15} scale={1.6} size={5} />
          </group>
        </Anchor>
      )}
      {items.map(
        (i) => !g.p.found.includes(i.id) && <Token key={i.id} item={i} g={g} />,
      )}
    </>
  );
}
function RoamingLamb({ g, index }: { g: Game; index: number }) {
  const root = useRef<Group>(null!),
    body = useRef<Group>(null!);
  const sheep = g.herd[index];
  useFrame(() => {
    root.current.position.copy(sheep.position).multiplyScalar(R);
    root.current.quaternion.copy(orient(sheep.position));
    body.current.rotation.y = sheep.heading;
    body.current.position.y = sheep.walking
      ? 0.09 * Math.abs(Math.sin(sheep.stride))
      : 0;
  });
  return (
    <group ref={root}>
      <Shadow />
      <group ref={body} scale={0.92}>
        <Lamb black={index === 3} />
      </group>
      <Reply g={g} at={sheep.position} />
    </group>
  );
}
function Reply({ g, at }: { g: Game; at: Vector3 }) {
  const ref = useRef<Group>(null!);
  useFrame(() => {
    ref.current.visible = g.response > g.time && g.near(at, 3);
    ref.current.position.y = 1.3 + 0.13 * Math.sin(g.time * 9);
  });
  return (
    <group ref={ref}>
      <mesh>
        <octahedronGeometry args={[0.2]} />
        <meshBasicMaterial color="#fff779" />
      </mesh>
    </group>
  );
}
export function World({ g }: { g: Game }) {
  const follow = useRef(new Vector3());
  const planet = useRef<Group>(null!),
    player = useRef<Group>(null!),
    moon = useRef<Group>(null!),
    ship = useRef<Group>(null!),
    elapsed = useRef(0);
  useEffect(() => {
    g.ready = true;
    g.refresh();
    return () => {
      g.ready = false;
    };
  }, [g]);
  useFrame(({ camera }, delta) => {
    const dt = Math.min(0.08, delta);
    if (!g.paused) elapsed.current += dt;
    const t = elapsed.current;
    g.tick(dt);
    if (!g.spectating && player.current) {
      const intro = Math.pow(Math.max(0, 1 - t / 1.25), 3);
      const velocity = follow.current;
      if (!g.paused) velocity.lerp(g.motion, 1 - Math.exp(-dt * 5));
      const pace = velocity.length() / 7;
      camera.position.set(
        -velocity.x * 0.085,
        18.35 + 8 * intro + pace * 0.28,
        11.6 + 13 * intro + pace * 0.96 - velocity.z * 0.075,
      );
      camera.lookAt(
        velocity.x * 0.098,
        R + 0.72 + g.height * 0.19,
        velocity.z * 0.14,
      );
      planet.current.quaternion.copy(g.rotation);
      player.current.position.y =
        R +
        (g.near(centers[1], 1.05) ? 0.55 : 0) +
        intro * 4 +
        (t < 1.6
          ? 0.32 *
            Math.abs(
              Math.sin(Math.min(1, Math.max(0, t - 1.05) / 0.55) * Math.PI),
            )
          : 0) +
        g.height +
        (g.moving ? 0.16 * Math.abs(Math.sin(g.stride)) : 0);
      player.current.rotation.y +=
        Math.atan2(
          Math.sin(g.yaw - player.current.rotation.y),
          Math.cos(g.yaw - player.current.rotation.y),
        ) *
        (1 - Math.exp(-dt * 15));
      player.current.rotation.x = pace * 0.13;
      player.current.rotation.z = g.moving ? 0.065 * Math.sin(g.stride) : 0;
    }
    moon.current.position.set(
      Math.sin(g.moon) * 16,
      Math.cos(g.moon) * 16,
      -1.5,
    );
    ship.current.position.set(
      Math.cos(t * 0.32) * 16,
      14,
      Math.sin(t * 0.32) * 16,
    );
  });
  const has = (id: number) => g.p.earned.includes(id);
  return (
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[8, 18, 6]} intensity={2.1} color="#fff2d6" />
      <directionalLight
        position={[-8, 4, -9]}
        intensity={1.3}
        color="#adcaff"
      />
      <Sky g={g} />
      <Atmosphere g={g} />
      <group ref={planet}>
        <Ground />
        <Scenery g={g} />
        {g.spectating && (
          <group position-y={R} scale={1.2}>
            <Lamb />
          </group>
        )}
      </group>
      {!g.spectating && (
        <>
          <group position-y={R}>
            <Shadow />
          </group>
          <group ref={player} scale={1.2}>
            <Lamb />
          </group>
        </>
      )}
      <group ref={moon} visible={has(4)}>
        <mesh>
          <icosahedronGeometry args={[1.35, 1]} />
          <meshStandardMaterial flatShading color="#fff1cb" />
        </mesh>
      </group>
      <group ref={ship} visible={has(5)}>
        <Ufo scale={2} />
      </group>
      {has(1) && (
        <group position={[-4, 14.5, -15]}>
          {[
            [0, 0],
            [1, 1],
            [2, 1.4],
            [3, 1],
            [4, 1.3],
            [4.5, 0.4],
            [3.5, 0],
            [3, -1],
            [1, -1],
            [1, 0],
          ].map(([x, y], i) => (
            <mesh key={i} position={[x, y, 0]}>
              <octahedronGeometry args={[0.16]} />
              <meshStandardMaterial
                flatShading
                color="#fff7be"
                emissive="#ad8548"
              />
            </mesh>
          ))}
        </group>
      )}
      {g.spectating && (
        <OrbitControls
          autoRotate
          autoRotateSpeed={0.65}
          enablePan={false}
          minDistance={18}
          maxDistance={85}
          target={[0, 0, 0]}
        />
      )}
    </>
  );
}
