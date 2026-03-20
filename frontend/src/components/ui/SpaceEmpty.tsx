import React from 'react';

/** Space-themed empty state — a planet with orbiting dots and star specks */
export function SpaceEmpty({ label = 'Nothing here yet', sublabel }: { label?: string; sublabel?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-5 select-none">
      <div className="relative w-32 h-32">
        <svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          {/* Distant stars */}
          {[[10,14],[112,22],[18,100],[118,90],[60,8],[104,108],[8,58]].map(([x,y],i) => (
            <circle key={i} cx={x} cy={y} r="1.2" fill="#c8c4bc" opacity="0.6" />
          ))}

          {/* Outer orbit ring */}
          <ellipse cx="64" cy="68" rx="56" ry="16"
            stroke="#e2ddd8" strokeWidth="1" fill="none" strokeDasharray="4 5" />

          {/* Planet body */}
          <circle cx="64" cy="64" r="28" fill="url(#spaceGrad)" />

          {/* Surface highlight */}
          <ellipse cx="55" cy="54" rx="10" ry="7" fill="rgba(255,255,255,0.08)" />

          {/* Orbit ring in front */}
          <ellipse cx="64" cy="68" rx="56" ry="16"
            stroke="#d1cdc7" strokeWidth="1.2" fill="none"
            strokeDasharray="4 5"
            style={{ clipPath: 'inset(50% 0 0 0)' }} />

          {/* Orbiting satellite dot */}
          <circle r="4" fill="#6366f1" opacity="0.75">
            <animateMotion dur="8s" repeatCount="indefinite">
              <mpath href="#orbitPath" />
            </animateMotion>
          </circle>

          {/* Second smaller orbiting dot */}
          <circle r="2.5" fill="#94a3b8" opacity="0.6">
            <animateMotion dur="13s" repeatCount="indefinite" keyPoints="0.5;1;0.5;0;0.5" keyTimes="0;0.25;0.5;0.75;1" calcMode="linear">
              <mpath href="#orbitPath" />
            </animateMotion>
          </circle>

          <defs>
            <path id="orbitPath" d="M 8 68 A 56 16 0 1 1 120 68 A 56 16 0 1 1 8 68" />
            <radialGradient id="spaceGrad" cx="38%" cy="35%">
              <stop offset="0%"   stopColor="#a5b4d4" />
              <stop offset="55%"  stopColor="#7a8fb8" />
              <stop offset="100%" stopColor="#4a5a85" />
            </radialGradient>
          </defs>
        </svg>
      </div>

      <div className="text-center">
        <p className="text-sm font-semibold text-stone-600">{label}</p>
        {sublabel && <p className="text-xs text-stone-400 mt-1">{sublabel}</p>}
      </div>
    </div>
  );
}
