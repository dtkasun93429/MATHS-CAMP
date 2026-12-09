import React from 'react';
import type { DiagramSpec, Language } from '../data/questions';

interface GeometryDiagramProps {
  spec: DiagramSpec;
  lang: Language;
  accentColor?: string;
}

export const GeometryDiagram: React.FC<GeometryDiagramProps> = ({
  spec,
  lang,
  accentColor = '#f59e0b',
}) => {
  const strokeMain = '#e2e8f0';
  const strokeMuted = '#64748b';
  const labelBg = '#0f172a';

  return (
    <div className="w-full flex items-center justify-center bg-[#0d1320] border border-slate-700/70 rounded-xl p-3">
      <svg
        viewBox="0 0 280 185"
        className="w-full max-w-[280px] h-auto"
        role="img"
        aria-label="Geometry Diagram"
      >
        {/* Subtle Blueprint Grid */}
        <defs>
          <pattern id="bp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="280" height="185" fill="url(#bp-grid)" rx="8" />

        {spec.kind === 'circle-radius' && (
          <g>
            <circle cx="140" cy="92" r="64" fill="rgba(245,158,11,0.08)" stroke={strokeMain} strokeWidth="2.5" />
            <circle cx="140" cy="92" r="3.5" fill={accentColor} />
            <line x1="140" y1="92" x2="204" y2="92" stroke={accentColor} strokeWidth="2.5" />
            <text x="172" y="83" textAnchor="middle" fill={accentColor} fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.radiusLabel}
            </text>
            <text x="140" y="174" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {spec.unknown === 'r' ? (lang === 'si' ? 'අරය (r) සොයන්න' : 'Find radius r') : (lang === 'si' ? 'පරිධිය (C) = ?' : 'Circumference C = ?')}
            </text>
          </g>
        )}

        {spec.kind === 'circle-diameter' && (
          <g>
            <circle cx="140" cy="92" r="64" fill="rgba(245,158,11,0.08)" stroke={strokeMain} strokeWidth="2.5" />
            <line x1="76" y1="92" x2="204" y2="92" stroke={accentColor} strokeWidth="2.5" />
            <circle cx="140" cy="92" r="3.5" fill={strokeMain} />
            <rect x="112" y="71" width="56" height="18" rx="4" fill={labelBg} />
            <text x="140" y="84" textAnchor="middle" fill={accentColor} fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.diameterLabel}
            </text>
            <text x="140" y="174" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {lang === 'si' ? 'විෂ්කම්භය (d)' : 'Diameter (d)'}
            </text>
          </g>
        )}

        {spec.kind === 'tin-thread' && (
          <g>
            <ellipse cx="140" cy="52" rx="46" ry="15" fill="rgba(245,158,11,0.12)" stroke={strokeMain} strokeWidth="2" />
            <path d="M 94 52 L 94 128 A 46 15 0 0 0 186 128 L 186 52" fill="rgba(148,163,184,0.08)" stroke={strokeMain} strokeWidth="2" />
            {[74, 86, 98, 110].map((y) => (
              <path
                key={y}
                d={`M 94 ${y} A 46 12 0 0 0 186 ${y}`}
                fill="none"
                stroke={accentColor}
                strokeWidth="2"
                strokeDasharray="4 2"
              />
            ))}
            <line x1="94" y1="52" x2="186" y2="52" stroke={accentColor} strokeWidth="2" />
            <text x="140" y="47" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700">
              d = ?
            </text>
            <text x="140" y="166" textAnchor="middle" fill="#cbd5e1" fontSize="12" fontFamily="JetBrains Mono, monospace">
              {spec.totalLength} ÷ {spec.rounds} {lang === 'si' ? 'වට' : 'turns'}
            </text>
          </g>
        )}

        {spec.kind === 'wheel-distance' && (
          <g>
            <line x1="25" y1="132" x2="255" y2="132" stroke={strokeMuted} strokeWidth="2.5" />
            <circle cx="72" cy="96" r="35" fill="rgba(245,158,11,0.1)" stroke={strokeMain} strokeWidth="2.5" />
            <circle cx="72" cy="96" r="5" fill={accentColor} />
            <line x1="37" y1="96" x2="107" y2="96" stroke={accentColor} strokeWidth="2" />
            <text x="72" y="52" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              d = {spec.diameterLabel}
            </text>
            <path d="M 118 110 L 235 110" stroke="#38bdf8" strokeWidth="2" markerEnd="url(#arrow)" />
            <text x="176" y="102" textAnchor="middle" fill="#38bdf8" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.distanceLabel}
            </text>
            <text x="176" y="156" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {lang === 'si' ? 'රෝදය කැරකැවෙන වට ගණන = ?' : 'Rotations = ?'}
            </text>
          </g>
        )}

        {spec.kind === 'sector' && (() => {
          const cx = 135;
          const cy = spec.angle === 180 ? 124 : 108;
          const r = 64;
          const rad = (spec.angle * Math.PI) / 180;
          const startAng = spec.angle === 180 ? Math.PI : -rad / 2 - Math.PI / 2 + Math.PI / 2;
          // Standard clean sector starting from 0 deg (right) counter-clockwise
          const a0 = spec.angle === 180 ? Math.PI : 0;
          const a1 = spec.angle === 180 ? 2 * Math.PI : -rad;
          const x0 = cx + r * Math.cos(a0);
          const y0 = cy + r * Math.sin(a0);
          const x1 = cx + r * Math.cos(a1);
          const y1 = cy + r * Math.sin(a1);
          const largeArc = spec.angle > 180 ? 1 : 0;
          const sweep = spec.angle === 180 ? 1 : 0;

          return (
            <g>
              <path
                d={`M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${largeArc} ${sweep} ${x1} ${y1} Z`}
                fill="rgba(56,189,248,0.12)"
                stroke={strokeMain}
                strokeWidth="2.2"
              />
              {/* Highlighted Arc */}
              <path
                d={`M ${x0} ${y0} A ${r} ${r} 0 ${largeArc} ${sweep} ${x1} ${y1}`}
                fill="none"
                stroke={accentColor}
                strokeWidth="3.5"
              />
              {/* Angle label */}
              <text
                x={spec.angle === 180 ? cx : cx + 22}
                y={spec.angle === 180 ? cy - 14 : cy - 10}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="12"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {spec.showUnknown === 'angle' ? 'θ = ?' : `${spec.angle}°`}
              </text>
              {/* Radius label */}
              <text
                x={spec.angle === 180 ? cx + 32 : cx + 34}
                y={cy + 16}
                textAnchor="middle"
                fill="#38bdf8"
                fontSize="12"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {spec.radiusLabel}
              </text>
              {/* Arc label if known */}
              {spec.arcLabel && (
                <text
                  x={cx}
                  y={28}
                  textAnchor="middle"
                  fill={accentColor}
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {lang === 'si' ? 'චාප දිග: ' : 'Arc: '}
                  {spec.arcLabel}
                </text>
              )}
              <text x="140" y="172" textAnchor="middle" fill="#94a3b8" fontSize="11">
                {spec.showUnknown === 'perimeter'
                  ? lang === 'si'
                    ? 'පරිමිතිය = චාප දිග + 2r'
                    : 'Perimeter = Arc + 2r'
                  : spec.showUnknown === 'arc'
                  ? lang === 'si'
                    ? 'චාප දිග සොයන්න'
                    : 'Find Arc Length'
                  : spec.showUnknown === 'angle'
                  ? lang === 'si'
                    ? 'කේන්ද්‍රික කෝණය θ = ?'
                    : 'Find Central Angle θ'
                  : lang === 'si'
                  ? 'අරය r = ?'
                  : 'Find Radius r'}
              </text>
            </g>
          );
        })()}

        {spec.kind === 'composite-rect-semi' && (
          <g>
            {spec.semiOn === 'top' && (
              <>
                <path
                  d="M 85 95 A 55 55 0 0 1 195 95 L 195 142 L 85 142 Z"
                  fill="rgba(251,113,133,0.12)"
                  stroke={strokeMain}
                  strokeWidth="2.5"
                />
                <line x1="85" y1="95" x2="195" y2="95" stroke={strokeMuted} strokeWidth="1.5" strokeDasharray="4 4" />
                <text x="140" y="159" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  {spec.widthLabel}
                </text>
                <text x="218" y="122" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  {spec.heightLabel}
                </text>
              </>
            )}
            {spec.semiOn === 'left' && (
              <>
                <path
                  d="M 118 46 A 48 48 0 0 0 118 142 L 214 142 L 214 46 Z"
                  fill="rgba(251,113,133,0.12)"
                  stroke={strokeMain}
                  strokeWidth="2.5"
                />
                <line x1="118" y1="46" x2="118" y2="142" stroke={strokeMuted} strokeWidth="1.5" strokeDasharray="4 4" />
                <text x="236" y="98" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  {spec.heightLabel}
                </text>
                <text x="166" y="160" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  {spec.widthLabel}
                </text>
              </>
            )}
            {spec.semiOn === 'cut-left' && (
              <>
                <path
                  d="M 82 48 L 204 48 L 204 140 L 82 140 A 46 46 0 0 0 82 48 Z"
                  fill="rgba(251,113,133,0.16)"
                  stroke={strokeMain}
                  strokeWidth="2.5"
                />
                <text x="143" y="158" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  {spec.widthLabel}
                </text>
                <text x="228" y="98" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  {spec.heightLabel}
                </text>
              </>
            )}
          </g>
        )}

        {spec.kind === 'composite-square-quarter' && (
          <g>
            <path
              d="M 65 55 L 145 55 L 145 135 L 225 135 A 80 80 0 0 0 145 55 M 65 55 L 65 135 L 145 135"
              fill="rgba(56,189,248,0.1)"
              stroke={strokeMain}
              strokeWidth="2.5"
            />
            <line x1="145" y1="55" x2="145" y2="135" stroke={strokeMuted} strokeWidth="1.5" strokeDasharray="4 4" />
            <text x="42" y="100" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.sideLabel}
            </text>
            <text x="105" y="156" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.sideLabel}
            </text>
            <text x="185" y="156" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.sideLabel}
            </text>
          </g>
        )}

        {spec.kind === 'composite-semi-triangle' && (
          <g>
            <path
              d="M 85 88 A 55 55 0 0 1 195 88 L 140 152 Z"
              fill="rgba(251,113,133,0.12)"
              stroke={strokeMain}
              strokeWidth="2.5"
            />
            <line x1="85" y1="88" x2="195" y2="88" stroke={strokeMuted} strokeWidth="1.5" strokeDasharray="4 4" />
            <text x="140" y="82" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.diameterLabel}
            </text>
            <text x="92" y="132" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.sideLabel}
            </text>
            <text x="188" y="132" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.sideLabel}
            </text>
          </g>
        )}

        {spec.kind === 'cutout-metal-sheet' && (
          <g>
            <path
              d="M 118 38 L 162 38 A 34 34 0 0 0 196 72 L 196 146 L 84 146 L 84 72 A 34 34 0 0 0 118 38 Z"
              fill="rgba(16,185,129,0.14)"
              stroke={strokeMain}
              strokeWidth="2.5"
            />
            <path
              d="M 84 72 L 84 38 L 118 38 M 162 38 L 196 38 L 196 72"
              fill="none"
              stroke={strokeMuted}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <text x="140" y="29" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.topGap}
            </text>
            <text x="140" y="166" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.totalSide}
            </text>
          </g>
        )}

        {spec.kind === 'garden-sector' && (
          <g>
            <rect x="62" y="48" width="156" height="82" fill="rgba(148,163,184,0.06)" stroke={strokeMuted} strokeWidth="2" />
            <path d="M 62 130 L 62 48 L 144 48 A 82 82 0 0 1 62 130 Z" fill="rgba(16,185,129,0.22)" stroke={accentColor} strokeWidth="2.5" />
            <text x="42" y="92" textAnchor="middle" fill={accentColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {spec.widthLabel}
            </text>
            <text x="140" y="150" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="JetBrains Mono, monospace">
              {spec.lengthLabel}
            </text>
            <text x="95" y="84" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontWeight="600">
              AEFD
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
