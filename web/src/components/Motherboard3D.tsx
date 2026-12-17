import { useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useNavigate } from 'react-router-dom';

const BOARD_COLOR = '#d8e4ee';
const BOARD_INNER = '#e9f1f8';
const BOARD_HOVER = '#c3ddf2';
const METAL = '#cbd5e1';
const SLATE = '#94a3b8';
const DARK = '#475569';
const ACCENT = '#0284c7';

interface ComponentPartProps {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  hoverColor: string;
  label: string;
  categoryId: string;
  onHover: (label: string | null) => void;
  isHovered: boolean;
}

function ComponentPart({
  position,
  size,
  color,
  hoverColor,
  label,
  categoryId,
  onHover,
  isHovered,
}: ComponentPartProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const navigate = useNavigate();

  useFrame(() => {
    if (meshRef.current) {
      const target = isHovered ? 1.06 : 1;
      meshRef.current.scale.lerp(new THREE.Vector3(target, target, target), 0.12);
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        onHover(label);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        navigate(`/notes?category=${categoryId}`);
      }}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial color={isHovered ? hoverColor : color} metalness={0.25} roughness={0.65} />
    </mesh>
  );
}

function PCB({ onHover, isHovered }: { onHover: (label: string | null) => void; isHovered: boolean }) {
  const navigate = useNavigate();
  return (
    <group
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        onHover('Материнская плата');
      }}
      onPointerOut={() => onHover(null)}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        navigate('/notes?category=equipment-motherboard');
      }}
    >
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[6, 0.1, 5]} />
        <meshStandardMaterial color={isHovered ? BOARD_HOVER : BOARD_COLOR} metalness={0.1} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.01, 0]}>
        <boxGeometry args={[5.2, 0.02, 4.2]} />
        <meshStandardMaterial color={BOARD_INNER} metalness={0.05} roughness={0.95} />
      </mesh>
    </group>
  );
}

function CPUSocket() {
  return (
    <group position={[0, 0.1, 0]}>
      <mesh>
        <boxGeometry args={[1.2, 0.15, 1.2]} />
        <meshStandardMaterial color={SLATE} metalness={0.4} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.09, 0]}>
        <boxGeometry args={[0.9, 0.06, 0.9]} />
        <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
}

function RAMSlots() {
  return (
    <group position={[1.8, 0.08, 0]}>
      {[0, 0.35, 0.7, 1.05].map((offset) => (
        <mesh key={offset} position={[0, 0.08, -0.85 + offset]}>
          <boxGeometry args={[0.12, 0.35, 0.22]} />
          <meshStandardMaterial color={DARK} metalness={0.3} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function PCIeSlots() {
  return (
    <group position={[-0.6, 0.08, 1.2]}>
      <mesh>
        <boxGeometry args={[2.5, 0.12, 0.2]} />
        <meshStandardMaterial color={DARK} metalness={0.3} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.5]}>
        <boxGeometry args={[1.5, 0.1, 0.15]} />
        <meshStandardMaterial color={DARK} metalness={0.3} roughness={0.7} />
      </mesh>
    </group>
  );
}

function Chipset() {
  return (
    <mesh position={[-1.2, 0.12, 0.5]}>
      <boxGeometry args={[0.7, 0.12, 0.7]} />
      <meshStandardMaterial color="#b6c5d3" metalness={0.4} roughness={0.6} />
    </mesh>
  );
}

function VRMSection() {
  return (
    <group position={[-1.6, 0.1, -1.2]}>
      {[0, 0.28, 0.56, 0.84, 1.12, 1.4].map((offset) => (
        <mesh key={offset} position={[offset, 0.05, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.2, 10]} />
          <meshStandardMaterial color={SLATE} metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Capacitors() {
  const positions: [number, number, number][] = [
    [-0.8, 0.15, -1.9],
    [-0.4, 0.15, -1.9],
    [0, 0.15, -1.9],
    [1.2, 0.15, -1.9],
    [1.6, 0.15, -1.9],
  ];
  return (
    <group>
      {positions.map((position) => (
        <mesh key={position.join(',')} position={position}>
          <cylinderGeometry args={[0.06, 0.06, 0.24, 12]} />
          <meshStandardMaterial color="#93b8d8" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function IOShield() {
  return (
    <mesh position={[-2.85, 0.35, 0.4]}>
      <boxGeometry args={[0.3, 0.6, 2.4]} />
      <meshStandardMaterial color={SLATE} metalness={0.5} roughness={0.5} />
    </mesh>
  );
}

function CoolingFan({ onHover, isHovered }: { onHover: (label: string | null) => void; isHovered: boolean }) {
  const bladesRef = useRef<THREE.Group>(null);
  const navigate = useNavigate();

  useFrame((_, delta) => {
    if (bladesRef.current) bladesRef.current.rotation.y += delta * (isHovered ? 6 : 1.6);
  });

  return (
    <group
      position={[0, 0.95, 0]}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        onHover('Охлаждение (Cooling)');
      }}
      onPointerOut={() => onHover(null)}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        navigate('/notes?category=equipment-cooling');
      }}
    >
      <mesh>
        <cylinderGeometry args={[0.92, 0.92, 0.1, 32]} />
        <meshStandardMaterial color={isHovered ? ACCENT : '#a5c8ea'} transparent opacity={0.55} metalness={0.2} roughness={0.5} />
      </mesh>
      <group ref={bladesRef}>
        {[0, 1, 2, 3, 4, 5].map((index) => {
          const angle = (index * Math.PI) / 3;
          return (
            <mesh key={index} position={[Math.cos(angle) * 0.44, 0.06, Math.sin(angle) * 0.44]} rotation={[0, -angle, 0]}>
              <boxGeometry args={[0.52, 0.04, 0.18]} />
              <meshStandardMaterial color={isHovered ? ACCENT : '#bfdbfe'} metalness={0.2} roughness={0.6} />
            </mesh>
          );
        })}
      </group>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.14, 16]} />
        <meshStandardMaterial color={isHovered ? ACCENT : SLATE} metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

function MotherboardScene() {
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.1) * 0.05;
    }
  });

  const parts: { position: [number, number, number]; size: [number, number, number]; color: string; label: string; categoryId: string }[] = [
    { position: [0, 0.35, 0], size: [1.3, 0.3, 1.3], color: '#60a5fa', label: 'Процессор (CPU)', categoryId: 'equipment-cpu' },
    { position: [1.8, 0.5, 0], size: [0.28, 0.65, 1.5], color: '#7dd3fc', label: 'Оперативная память (RAM)', categoryId: 'equipment-ram' },
    { position: [-0.6, 0.42, 1.4], size: [2.8, 0.35, 1.0], color: SLATE, label: 'Видеокарта (GPU)', categoryId: 'equipment-gpu' },
    { position: [0.6, 0.16, -1.5], size: [1.8, 0.15, 0.4], color: '#64748b', label: 'Накопитель (Storage)', categoryId: 'equipment-storage' },
    { position: [-2.4, 0.42, -1.8], size: [1.2, 0.65, 1.0], color: DARK, label: 'Блок питания (PSU)', categoryId: 'equipment-psu' },
  ];

  return (
    <group ref={groupRef} rotation={[-0.32, 0.5, 0]}>
      <PCB onHover={setHoveredPart} isHovered={hoveredPart === 'Материнская плата'} />
      <CPUSocket />
      <RAMSlots />
      <PCIeSlots />
      <Chipset />
      <VRMSection />
      <Capacitors />
      <IOShield />

      {parts.map((part) => (
        <ComponentPart
          key={part.categoryId}
          position={part.position}
          size={part.size}
          color={part.color}
          hoverColor={ACCENT}
          label={part.label}
          categoryId={part.categoryId}
          onHover={setHoveredPart}
          isHovered={hoveredPart === part.label}
        />
      ))}

      <CoolingFan onHover={setHoveredPart} isHovered={hoveredPart === 'Охлаждение (Cooling)'} />

      {hoveredPart && (
        <Html position={[0, 2.1, 0]} center>
          <div className="whitespace-nowrap rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-sm font-medium text-slate-800 shadow-lg">
            {hoveredPart}
            <div className="mt-0.5 text-xs font-normal text-slate-400">Клик — открыть заметки категории</div>
          </div>
        </Html>
      )}
    </group>
  );
}

export default function Motherboard3D() {
  return (
    <div className="h-[500px] w-full overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white">
      <Canvas camera={{ position: [5, 4.5, 5.5], fov: 45 }}>
        <ambientLight intensity={0.75} />
        <directionalLight position={[5, 8, 5]} intensity={0.9} />
        <directionalLight position={[-3, 4, -3]} intensity={0.35} />
        <pointLight position={[0, 3, 0]} intensity={0.35} />
        <MotherboardScene />
        <OrbitControls enablePan={false} minDistance={4} maxDistance={12} autoRotate autoRotateSpeed={0.5} />
      </Canvas>
    </div>
  );
}
