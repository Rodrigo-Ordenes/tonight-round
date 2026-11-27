"use client";

import React, { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import DepthBackdrop from "../DepthBackdrop";
import NeonHost3D from "../NeonHost3D";
import { useWorld } from "../WorldProvider";
import { MESAS_PISO } from "./casinoRoom";

/*
 * El casino en 3D, con su paleta propia: alfombra roja con rombos de oro, paño rojo, laca negra, oro y luz amarilla.
 * El rojo es de las mesas y las fichas, nunca de una pérdida. A la entrada, la cuerda de terciopelo; al frente, el
 * blackjack (con el host de crupier en oro) y la ruleta, cada una bajo su lámpara; al fondo, la fila de máquinas con
 * sus marquesinas de luces. Lo lejano es la foto real del casino con su relieve. En el nivel 1 queda solo la foto.
 */

const ORO = "#D4AF37";
const PANO = "#8E1520";
const LACA = "#0B0B0F";

/** Alfombra de casino: rojo profundo con rombos de oro (textura generada, sin archivos) */
function useCarpet() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#3d0a10";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(212,175,55,0.55)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(128, 8);
    g.lineTo(248, 128);
    g.lineTo(128, 248);
    g.lineTo(8, 128);
    g.closePath();
    g.stroke();
    g.fillStyle = "rgba(242,194,48,0.5)";
    g.beginPath();
    g.arc(128, 128, 9, 0, Math.PI * 2);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 7);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
}

/** Un juego del piso: brilla al pasar o al estar sentado en él; tocarlo te sienta */
function Juego({ id, children }: { id: string; children: (glow: (m: THREE.MeshStandardMaterial | null) => void) => React.ReactNode }) {
  const world = useWorld()!;
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  const [hover, setHover] = useState(false);
  const on = world.view === id;
  useFrame((_, dt) => {
    for (const m of mats.current) m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, on || hover ? 0.5 : 0.1, 6, dt);
  });
  const glow = (m: THREE.MeshStandardMaterial | null) => {
    if (m && !mats.current.includes(m)) mats.current.push(m);
  };
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 8) return;
        world.go(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      {children(glow)}
    </group>
  );
}

/** Lámpara colgante sobre una mesa: la pantalla de oro y su cono de luz */
function Lampara({ x, z }: { x: number; z: number }) {
  // El cono apunta al paño: su objetivo va dentro del grupo (así se actualiza con la escena)
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <group position={[x, 2.45, z]}>
      <primitive object={target} position={[0, -2.45, 0]} />
      <mesh>
        <coneGeometry args={[0.34, 0.22, 24, 1, true]} />
        <meshStandardMaterial color={ORO} metalness={0.9} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial color="#fff1c4" toneMapped={false} />
      </mesh>
      <spotLight position={[0, -0.05, 0]} angle={0.62} penumbra={0.55} intensity={26} distance={4.2} color="#ffe3a3" target={target} />
    </group>
  );
}

function Blackjack({ glow }: { glow: (m: THREE.MeshStandardMaterial | null) => void }) {
  const m = MESAS_PISO.find((x) => x.id === "blackjack")!;
  const [x, , z] = m.at;
  return (
    <group position={[x, 0, z]}>
      {/* Media luna de paño rojo con su riel de cuero y oro */}
      <mesh position={[0, 0.8, 0]} rotation={[0, Math.PI, 0]}>
        <cylinderGeometry args={[0.92, 0.92, 0.06, 48, 1, false, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial ref={glow} color={PANO} roughness={0.95} emissive="#F2C230" />
      </mesh>
      <mesh position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, Math.PI]}>
        <torusGeometry args={[0.92, 0.05, 10, 48, Math.PI]} />
        <meshStandardMaterial color="#2a1410" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.4, -0.2]}>
        <boxGeometry args={[1.2, 0.8, 0.5]} />
        <meshStandardMaterial color={LACA} roughness={0.4} metalness={0.3} />
      </mesh>
      {/* Las cartas del zapato y unas fichas: el blackjack se lee de lejos */}
      {[-0.3, 0, 0.3].map((cx, i) => (
        <mesh key={cx} position={[cx, 0.835, 0.35 - Math.abs(cx) * 0.3]} rotation={[-Math.PI / 2, 0, (i - 1) * 0.12]}>
          <planeGeometry args={[0.07, 0.1]} />
          <meshStandardMaterial color="#f5f0e6" />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} position={[0.45, 0.84 + k * 0.012, 0.1]}>
          <cylinderGeometry args={[0.035, 0.035, 0.011, 20]} />
          <meshStandardMaterial color={k % 2 ? "#F2C230" : "#B3121F"} />
        </mesh>
      ))}
      {/* El host de crupier, en oro, del otro lado de la mesa */}
      <NeonHost3D position={[0, 0.86, -0.55]} palette="oro" scale={0.0095} />
    </group>
  );
}

function Ruleta({ glow }: { glow: (m: THREE.MeshStandardMaterial | null) => void }) {
  const m = MESAS_PISO.find((x) => x.id === "ruleta")!;
  const [x, , z] = m.at;
  const rueda = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (rueda.current) rueda.current.rotation.y += dt * 0.35;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0.15, 0.8, 0]}>
        <boxGeometry args={[1.3, 0.06, 0.9]} />
        <meshStandardMaterial ref={glow} color={PANO} roughness={0.95} emissive="#F2C230" />
      </mesh>
      <mesh position={[0.15, 0.4, 0]}>
        <boxGeometry args={[1.2, 0.8, 0.8]} />
        <meshStandardMaterial color={LACA} roughness={0.4} metalness={0.3} />
      </mesh>
      {/* La rueda: aro de oro, cuenco de madera y torreta; gira despacio esperando la bola */}
      <group ref={rueda} position={[-0.5, 0.86, 0]}>
        <mesh>
          <cylinderGeometry args={[0.3, 0.32, 0.08, 40]} />
          <meshStandardMaterial ref={glow} color="#3b1d12" roughness={0.5} emissive="#F2C230" />
        </mesh>
        <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.3, 0.018, 8, 40]} />
          <meshStandardMaterial color={ORO} metalness={0.95} roughness={0.2} />
        </mesh>
        {Array.from({ length: 18 }, (_, i) => (
          <mesh key={i} position={[Math.cos((i / 18) * Math.PI * 2) * 0.22, 0.045, Math.sin((i / 18) * Math.PI * 2) * 0.22]}>
            <boxGeometry args={[0.07, 0.01, 0.035]} />
            <meshStandardMaterial color={i === 0 ? "#0E6B43" : i % 2 ? "#B3121F" : "#121217"} />
          </mesh>
        ))}
        <mesh position={[0, 0.1, 0]}>
          <coneGeometry args={[0.05, 0.1, 16]} />
          <meshStandardMaterial color={ORO} metalness={0.95} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

const PANTALLA: Record<string, string> = { frutillita: "#ff4d6a", tragamonedas: "#F2C230", tragabar: "#ff8a3d", jackpot: "#ffd24a" };

/** Una máquina: gabinete de laca con filos de oro, pantalla encendida y marquesina con luces que corren */
function Maquina({ id, glow }: { id: string; glow: (m: THREE.MeshStandardMaterial | null) => void }) {
  const m = MESAS_PISO.find((x) => x.id === id)!;
  const [x, , z] = m.at;
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const N = 12;
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const b = bulbs.current;
    if (!b) return;
    const t = Math.floor(clock.elapsedTime * 6);
    for (let i = 0; i < N; i++) {
      tmp.position.set(-0.27 + (i / (N - 1)) * 0.54, 0, 0);
      tmp.updateMatrix();
      b.setMatrixAt(i, tmp.matrix);
      b.setColorAt(i, col.set((i + t) % 3 === 0 ? "#fff3c4" : "#6b4a12"));
    }
    b.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[0.66, 1.5, 0.5]} />
        <meshStandardMaterial color={LACA} roughness={0.35} metalness={0.4} />
      </mesh>
      {/* Filos de oro */}
      {[-0.335, 0.335].map((dx) => (
        <mesh key={dx} position={[dx, 0.8, 0.255]}>
          <boxGeometry args={[0.02, 1.5, 0.02]} />
          <meshStandardMaterial color={ORO} metalness={0.95} roughness={0.25} />
        </mesh>
      ))}
      {/* Pantalla y botonera */}
      <mesh position={[0, 1.2, 0.252]}>
        <planeGeometry args={[0.5, 0.42]} />
        <meshStandardMaterial ref={glow} color="#120608" emissive={PANTALLA[id]} emissiveIntensity={0.1} />
      </mesh>
      <mesh position={[0, 0.82, 0.3]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[0.6, 0.04, 0.2]} />
        <meshStandardMaterial color="#1c1416" roughness={0.5} />
      </mesh>
      {/* Marquesina con luces */}
      <mesh position={[0, 1.62, 0.05]}>
        <boxGeometry args={[0.66, 0.2, 0.42]} />
        <meshStandardMaterial color="#B3121F" emissive="#B3121F" emissiveIntensity={0.35} roughness={0.4} />
      </mesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, N]} position={[0, 1.53, 0.27]}>
        <sphereGeometry args={[0.014, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/** La cuerda de terciopelo de la entrada, entre dos postes de oro */
function Cuerda() {
  const tube = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.85, 0.92, 2.7), new THREE.Vector3(0, 0.55, 2.7), new THREE.Vector3(0.85, 0.92, 2.7));
    return new THREE.TubeGeometry(curve, 32, 0.025, 8, false);
  }, []);
  return (
    <group>
      {[-0.85, 0.85].map((x) => (
        <group key={x} position={[x, 0, 2.7]}>
          <mesh position={[0, 0.47, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.94, 12]} />
            <meshStandardMaterial color={ORO} metalness={0.95} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.96, 0]}>
            <sphereGeometry args={[0.045, 16, 12]} />
            <meshStandardMaterial color={ORO} metalness={0.95} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.14, 0.16, 0.02, 24]} />
            <meshStandardMaterial color={ORO} metalness={0.95} roughness={0.25} />
          </mesh>
        </group>
      ))}
      <mesh geometry={tube}>
        <meshStandardMaterial color="#7a0d18" roughness={0.85} />
      </mesh>
    </group>
  );
}

export default function CasinoScene() {
  const world = useWorld()!;
  const full = world.sceneLevel === 2;
  const carpet = useCarpet();
  return (
    <>
      <fog attach="fog" args={["#0a0405", 8, 24]} />
      <DepthBackdrop name="casino" position={[0, 2.4, -7]} width={17} dim={0.42} />
      {full && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]}>
            <planeGeometry args={[16, 11]} />
            <meshStandardMaterial map={carpet} roughness={0.95} />
          </mesh>
          <Cuerda />
          <Juego id="blackjack">{(glow) => <Blackjack glow={glow} />}</Juego>
          <Juego id="ruleta">{(glow) => <Ruleta glow={glow} />}</Juego>
          {MESAS_PISO.filter((m) => m.tipo === "maquina").map((m) => (
            <Juego key={m.id} id={m.id}>
              {(glow) => <Maquina id={m.id} glow={glow} />}
            </Juego>
          ))}
          <Lampara x={-1.7} z={-0.4} />
          <Lampara x={1.6} z={-0.4} />
        </>
      )}
      <ambientLight intensity={0.32} />
      <pointLight position={[0, 3, 1.5]} intensity={14} distance={9} color="#ffd9a0" />
      <pointLight position={[0, 2.4, -2]} intensity={12} distance={7} color="#B3121F" />
    </>
  );
}
