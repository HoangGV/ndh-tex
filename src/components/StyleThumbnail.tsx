interface StylePalette {
  dam: string;
  vua: string;
  nhat: string;
  phu: string;
}

export type ThumbnailCategory =
  | 'dauthi'
  | 'khungcau'
  | 'kieuphan'
  | 'nhancau'
  | 'nhanpa'
  | 'kieuds'
  | 'kieutln'
  | 'kieuloigiai'
  | 'kieubia'
  | 'kieuchuong';

interface StyleThumbnailProps {
  category: ThumbnailCategory;
  value: string;
  palette: StylePalette;
}

export function StyleThumbnail({category, value, palette}: StyleThumbnailProps) {
  const {dam, vua, nhat, phu} = palette;

  if (!value) {
    return (
      <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
        <rect x="6" y="10" width="28" height="4" rx="1.5" fill="#9ca3af" />
        <rect x="6" y="18" width="84" height="3" rx="1.5" fill="#d4d4d8" />
        <rect x="6" y="25" width="68" height="3" rx="1.5" fill="#e4e4e7" />
      </svg>
    );
  }

  switch (category) {
    case 'dauthi':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {value === 'chuan' && (
            <>
              <rect x="6" y="7" width="32" height="3" rx="1" fill="#52525b" />
              <rect x="12" y="13" width="20" height="2" fill="#71717a" />
              <line x1="14" y1="18" x2="30" y2="18" stroke="#52525b" strokeWidth="1" />
              <rect x="48" y="7" width="42" height="3.5" rx="1" fill="#27272a" />
              <rect x="56" y="13" width="26" height="3" rx="1" fill="#3f3f46" />
              <rect x="52" y="19" width="34" height="2" rx="1" fill="#a1a1aa" />
              <line x1="6" y1="30" x2="68" y2="30" stroke="#d4d4d8" strokeDasharray="2 2" />
              <rect x="72" y="26" width="18" height="8" rx="1" fill="none" stroke="#3f3f46" strokeWidth="0.9" />
            </>
          )}
          {value === 'khung' && (
            <>
              <rect x="5" y="5" width="86" height="26" fill="none" stroke="#3f3f46" strokeWidth="1" />
              <line x1="39" y1="5" x2="39" y2="31" stroke="#3f3f46" strokeWidth="0.8" />
              <line x1="5" y1="22" x2="91" y2="22" stroke="#3f3f46" strokeWidth="0.8" />
              <rect x="10" y="9" width="24" height="3" fill="#52525b" />
              <rect x="46" y="9" width="38" height="3.5" fill="#27272a" />
              <rect x="52" y="15" width="26" height="2.5" fill="#71717a" />
              <rect x="68" y="24" width="18" height="5" fill="none" stroke="#52525b" strokeWidth="0.7" />
            </>
          )}
          {value === 'dai' && (
            <>
              <rect x="5" y="4" width="86" height="20" rx="3" fill={dam} />
              <rect x="20" y="8" width="56" height="3" rx="1" fill="#ffffff" fillOpacity="0.85" />
              <rect x="28" y="14" width="40" height="4" rx="1" fill="#ffffff" />
              <rect x="5" y="26" width="86" height="8" rx="2" fill={nhat} />
              <rect x="26" y="29" width="44" height="2" rx="1" fill={dam} fillOpacity="0.7" />
            </>
          )}
          {value === 'logo' && (
            <>
              <circle cx="15" cy="18" r="9" fill="none" stroke={dam} strokeWidth="1.5" />
              <circle cx="15" cy="18" r="6.8" fill="none" stroke={vua} strokeWidth="0.6" />
              <rect x="30" y="9" width="40" height="3" rx="1" fill={dam} />
              <rect x="34" y="15" width="32" height="3" rx="1" fill="#3f3f46" />
              <rect x="38" y="21" width="24" height="2" rx="1" fill="#a1a1aa" />
              <rect x="75" y="13" width="15" height="9" rx="1" fill="none" stroke="#52525b" strokeWidth="0.8" />
              <line x1="5" y1="32" x2="91" y2="32" stroke={dam} strokeWidth="1.5" />
            </>
          )}
          {value === 'bang' && (
            <>
              <rect x="5" y="6" width="26" height="24" fill={nhat} stroke="#52525b" strokeWidth="0.8" />
              <rect x="31" y="6" width="42" height="24" fill="#ffffff" stroke="#52525b" strokeWidth="0.8" />
              <rect x="73" y="6" width="18" height="24" fill={nhat} stroke="#52525b" strokeWidth="0.8" />
              <rect x="9" y="14" width="18" height="3" fill={dam} />
              <rect x="37" y="12" width="30" height="3.5" fill="#27272a" />
              <rect x="41" y="18" width="22" height="2.5" fill="#71717a" />
              <rect x="77" y="16" width="10" height="5" fill={dam} />
            </>
          )}
          {value === 'gon' && (
            <>
              <rect x="26" y="6" width="44" height="3" rx="1" fill="#3f3f46" />
              <rect x="18" y="12" width="60" height="4" rx="1" fill={dam} />
              <rect x="30" y="19" width="36" height="2" rx="1" fill="#a1a1aa" />
              <line x1="6" y1="26" x2="90" y2="26" stroke={vua} strokeWidth="1.2" />
              <line x1="6" y1="33" x2="90" y2="33" stroke="#d4d4d8" strokeDasharray="2 2" />
            </>
          )}
          {value === 'hoavan' && (
            <>
              <rect x="6" y="5" width="84" height="28" fill="none" stroke={dam} strokeWidth="1.4" />
              <rect x="9" y="8" width="78" height="22" fill="none" stroke={vua} strokeWidth="0.6" />
              <polygon points="6,5 9,5 6,8" fill={dam} />
              <polygon points="90,5 87,5 90,8" fill={dam} />
              <polygon points="6,33 9,33 6,30" fill={dam} />
              <polygon points="90,33 87,33 90,30" fill={dam} />
              <rect x="24" y="13" width="48" height="4" rx="1" fill={dam} />
              <rect x="32" y="20" width="32" height="2.5" rx="1" fill="#52525b" />
            </>
          )}
          {value === 'diem' && (
            <>
              <rect x="22" y="4" width="52" height="3.5" rx="1" fill={dam} />
              <line x1="6" y1="11" x2="90" y2="11" stroke={vua} strokeWidth="0.9" />
              <rect x="6" y="15" width="22" height="20" fill="none" stroke="#52525b" strokeWidth="0.8" />
              <rect x="28" y="15" width="62" height="20" fill="none" stroke="#52525b" strokeWidth="0.8" />
              <line x1="6" y1="21" x2="90" y2="21" stroke="#52525b" strokeWidth="0.7" />
              <rect x="11" y="17" width="12" height="2" fill="#3f3f46" />
              <rect x="42" y="17" width="34" height="2" fill="#3f3f46" />
            </>
          )}
          {value === 'song' && (
            <>
              <rect x="5" y="4" width="86" height="31" rx="6" fill={dam} />
              <path d="M5,28 Q28,18 54,27 T91,24 L91,35 L5,35 Z" fill={phu} fillOpacity="0.6" />
              <path d="M5,32 Q32,24 62,31 T91,29 L91,35 L5,35 Z" fill="#ffffff" />
              <rect x="24" y="9" width="48" height="3.5" rx="1" fill="#ffffff" />
              <rect x="31" y="15" width="34" height="6" rx="3" fill="#ffffff" />
            </>
          )}
          {value === 'kimcuong' && (
            <>
              <rect x="5" y="4" width="86" height="31" rx="3" fill={nhat} />
              <polygon points="5,4 38,4 44,35 5,35" fill={dam} />
              <polygon points="22,35 44,35 33,22" fill={phu} />
              <rect x="49" y="11" width="36" height="3.5" rx="1" fill={dam} />
              <rect x="54" y="18" width="28" height="4" rx="1" fill={vua} />
              <rect x="11" y="15" width="20" height="3" rx="1" fill="#ffffff" />
            </>
          )}
          {value === 'the' && (
            <>
              <rect x="5" y="5" width="24" height="28" rx="3" fill={nhat} />
              <rect x="5" y="5" width="24" height="3" rx="1" fill={vua} />
              <rect x="32" y="5" width="40" height="28" rx="3" fill={dam} />
              <rect x="38" y="13" width="28" height="3.5" rx="1" fill="#ffffff" />
              <rect x="42" y="19" width="20" height="3" rx="1" fill="#ffffff" fillOpacity="0.75" />
              <rect x="75" y="5" width="16" height="28" rx="3" fill={phu} fillOpacity="0.28" />
              <rect x="75" y="5" width="16" height="3" rx="1" fill={phu} />
            </>
          )}
          {value === 'ruybang' && (
            <>
              <rect x="26" y="4" width="44" height="2.5" rx="1" fill={dam} />
              <polygon points="10,13 22,13 22,25 10,25 15,19" fill={phu} />
              <polygon points="86,13 74,13 74,25 86,25 81,19" fill={phu} />
              <rect x="20" y="10" width="56" height="14" fill={dam} />
              <rect x="28" y="15" width="40" height="3.5" rx="1" fill="#ffffff" />
              <rect x="22" y="28" width="22" height="6" rx="3" fill={vua} />
              <rect x="48" y="28" width="16" height="6" rx="3" fill={nhat} />
              <rect x="67" y="28" width="12" height="6" rx="3" fill={phu} />
            </>
          )}
          {value === 'hoanggia' && (
            <>
              <rect x="5" y="4" width="86" height="31" fill={dam} />
              <rect x="8" y="7" width="80" height="25" fill="none" stroke="#B8860B" strokeWidth="1.4" />
              <rect x="11" y="10" width="74" height="19" fill="none" stroke="#F6D365" strokeWidth="0.5" />
              <rect x="26" y="14" width="44" height="3.5" rx="1" fill="#ffffff" />
              <rect x="33" y="20" width="30" height="3" rx="1" fill="#F6D365" />
            </>
          )}
          {value === 'dem' && (
            <>
              <rect x="5" y="4" width="86" height="31" rx="5" fill="#18181b" />
              <rect x="5" y="31" width="86" height="4" rx="2" fill={phu} />
              <circle cx="84" cy="10" r="8" fill="none" stroke={phu} strokeOpacity="0.4" strokeWidth="0.9" />
              <rect x="12" y="10" width="44" height="4" rx="1" fill="#ffffff" />
              <rect x="12" y="19" width="22" height="6" rx="3" fill={phu} />
              <rect x="37" y="19" width="18" height="6" rx="3" fill={vua} />
            </>
          )}
          {value === 'vong' && (
            <>
              <circle cx="19" cy="19" r="12" fill={phu} fillOpacity="0.3" stroke={vua} strokeWidth="1.8" />
              <circle cx="19" cy="19" r="8.5" fill={dam} />
              <rect x="36" y="9" width="50" height="4" rx="1" fill={dam} />
              <rect x="36" y="16" width="54" height="2.5" rx="1" fill={phu} />
              <rect x="36" y="22" width="32" height="3.5" rx="1" fill={vua} />
            </>
          )}
        </svg>
      );

    case 'khungcau':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {value === 'cau:vien' && (
            <>
              <rect x="6" y="6" width="84" height="28" rx="4" fill="#ffffff" stroke={vua} strokeWidth="1.2" />
              <rect x="12" y="12" width="22" height="3.5" rx="1" fill={dam} />
              <rect x="12" y="19" width="68" height="2.5" rx="1" fill="#a1a1aa" />
              <rect x="12" y="25" width="52" height="2.5" rx="1" fill="#d4d4d8" />
            </>
          )}
          {value === 'cau:trai' && (
            <>
              <rect x="6" y="6" width="3.5" height="28" fill={vua} />
              <rect x="14" y="11" width="22" height="3.5" rx="1" fill={dam} />
              <rect x="14" y="18" width="72" height="2.5" rx="1" fill="#a1a1aa" />
              <rect x="14" y="24" width="56" height="2.5" rx="1" fill="#d4d4d8" />
            </>
          )}
          {value === 'cau:nen' && (
            <>
              <rect x="6" y="6" width="84" height="28" rx="5" fill={nhat} />
              <rect x="12" y="12" width="22" height="3.5" rx="1" fill={dam} />
              <rect x="12" y="19" width="68" height="2.5" rx="1" fill="#71717a" />
              <rect x="12" y="25" width="50" height="2.5" rx="1" fill="#a1a1aa" />
            </>
          )}
          {value === 'cau:bong' && (
            <>
              <rect x="8" y="8" width="82" height="26" rx="4" fill={dam} fillOpacity="0.18" />
              <rect x="6" y="6" width="82" height="26" rx="4" fill="#ffffff" stroke={vua} strokeOpacity="0.6" strokeWidth="0.9" />
              <rect x="12" y="12" width="22" height="3.5" rx="1" fill={dam} />
              <rect x="12" y="19" width="64" height="2.5" rx="1" fill="#a1a1aa" />
            </>
          )}
          {value === 'cau:gach' && (
            <>
              <rect x="8" y="10" width="22" height="3.5" rx="1" fill={dam} />
              <rect x="8" y="17" width="76" height="2.5" rx="1" fill="#a1a1aa" />
              <rect x="8" y="23" width="60" height="2.5" rx="1" fill="#d4d4d8" />
              <line x1="6" y1="32" x2="90" y2="32" stroke={vua} strokeWidth="1.2" strokeDasharray="3 2" />
            </>
          )}
          {value === 'noi:huyhieu' && (
            <>
              <rect x="6" y="10" width="84" height="24" rx="5" fill="#ffffff" stroke={vua} strokeWidth="1" />
              <rect x="12" y="5" width="26" height="9" rx="4.5" fill={dam} />
              <rect x="17" y="8.5" width="16" height="2" rx="1" fill="#ffffff" />
              <rect x="12" y="19" width="68" height="2.5" rx="1" fill="#a1a1aa" />
              <rect x="12" y="25" width="52" height="2.5" rx="1" fill="#d4d4d8" />
            </>
          )}
          {value === 'noi:thenoi' && (
            <>
              <rect x="8" y="8" width="82" height="28" rx="5" fill={dam} fillOpacity="0.16" />
              <rect x="6" y="6" width="82" height="28" rx="5" fill="#ffffff" stroke={vua} strokeOpacity="0.5" strokeWidth="0.8" />
              <path d="M6,11 Q6,6 11,6 L83,6 Q88,6 88,11 L88,16 L6,16 Z" fill={dam} />
              <rect x="12" y="9.5" width="22" height="2.5" rx="1" fill="#ffffff" />
              <rect x="12" y="21" width="66" height="2.5" rx="1" fill="#a1a1aa" />
              <rect x="12" y="27" width="48" height="2.5" rx="1" fill="#d4d4d8" />
            </>
          )}
          {value === 'noi:tab' && (
            <>
              <path d="M6,6 L34,6 Q38,6 38,10 L38,14 L6,14 Z" fill={vua} />
              <rect x="6" y="14" width="84" height="20" fill={nhat} />
              <line x1="6" y1="14" x2="90" y2="14" stroke={vua} strokeWidth="1.6" />
              <rect x="12" y="9" width="18" height="2" rx="1" fill="#ffffff" />
              <rect x="12" y="20" width="68" height="2.5" rx="1" fill="#71717a" />
              <rect x="12" y="26" width="50" height="2.5" rx="1" fill="#a1a1aa" />
            </>
          )}
          {value === 'noi:neon' && (
            <>
              <rect x="6" y="8" width="3.5" height="26" fill={phu} />
              <rect x="10" y="6" width="26" height="8" fill={phu} fillOpacity="0.35" />
              <rect x="14" y="9" width="18" height="2" rx="1" fill="#18181b" />
              <rect x="14" y="19" width="70" height="2.5" rx="1" fill="#a1a1aa" />
              <rect x="14" y="25" width="54" height="2.5" rx="1" fill="#d4d4d8" />
              <line x1="6" y1="34" x2="90" y2="34" stroke={phu} strokeWidth="0.9" />
            </>
          )}
        </svg>
      );

    case 'kieuphan':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {value === 'vien' && (
            <>
              <rect x="6" y="11" width="26" height="11" rx="5.5" fill={dam} />
              <rect x="11" y="15.5" width="16" height="2" rx="1" fill="#ffffff" />
              <rect x="36" y="14" width="50" height="4" rx="1" fill={dam} />
              <rect x="6" y="26" width="84" height="2.2" fill={vua} fillOpacity="0.6" />
            </>
          )}
          {value === 'dai' && (
            <>
              <rect x="6" y="10" width="84" height="20" rx="4" fill={dam} />
              <rect x="13" y="16" width="52" height="3.5" rx="1" fill="#ffffff" />
              <rect x="13" y="22" width="36" height="2.2" rx="1" fill="#ffffff" fillOpacity="0.7" />
            </>
          )}
          {value === 'the' && (
            <>
              <rect x="6" y="10" width="84" height="20" rx="3" fill={nhat} />
              <rect x="6" y="10" width="4.5" height="20" rx="1.5" fill={phu} />
              <rect x="16" y="16" width="54" height="3.5" rx="1" fill={dam} />
              <rect x="16" y="22" width="38" height="2.2" rx="1" fill="#71717a" />
            </>
          )}
        </svg>
      );

    case 'nhancau':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          <rect x="44" y="15" width="44" height="3" rx="1" fill="#a1a1aa" />
          <rect x="44" y="22" width="34" height="2.5" rx="1" fill="#d4d4d8" />
          {value === 'mau' && <text x="8" y="23" fontSize="10" fontWeight="700" fill={dam}>Câu 1.</text>}
          {value === 'den' && <text x="8" y="23" fontSize="10" fontWeight="700" fill="#18181b">Câu 1.</text>}
          {value === 'vien' && (
            <>
              <rect x="6" y="11" width="33" height="16" rx="8" fill={nhat} stroke={vua} strokeWidth="1" />
              <text x="11" y="22" fontSize="8.5" fontWeight="700" fill={dam}>Câu 1.</text>
            </>
          )}
          {value === 'viendac' && (
            <>
              <rect x="6" y="11" width="33" height="16" rx="8" fill={dam} />
              <text x="11" y="22" fontSize="8.5" fontWeight="700" fill="#ffffff">Câu 1.</text>
            </>
          )}
          {value === 'huyhieu' && (
            <>
              <rect x="6" y="11" width="33" height="16" rx="2.5" fill={nhat} stroke={vua} strokeWidth="0.7" />
              <rect x="6" y="11" width="3.5" height="16" rx="1" fill={dam} />
              <text x="12" y="22" fontSize="8.5" fontWeight="700" fill={dam}>Câu 1</text>
            </>
          )}
          {value === 'gachchan' && (
            <>
              <text x="8" y="21" fontSize="9.5" fontWeight="700" fill={dam}>Câu 1.</text>
              <rect x="8" y="24" width="29" height="2.4" rx="1" fill={vua} />
            </>
          )}
          {value === 'ruybang' && (
            <>
              <polygon points="6,11 34,11 40,19 34,27 6,27" fill={dam} />
              <text x="10" y="22" fontSize="8.5" fontWeight="700" fill="#ffffff">Câu 1</text>
            </>
          )}
          {value === 'co' && (
            <>
              <polygon points="6,11 40,11 35,19 40,27 6,27" fill={dam} />
              <text x="10" y="22" fontSize="8.5" fontWeight="700" fill="#ffffff">Câu 1</text>
            </>
          )}
          {value === 'saovang' && (
            <>
              <rect x="6" y="11" width="35" height="16" rx="3.5" fill={dam} />
              <circle cx="12" cy="19" r="3" fill="#F6D365" />
              <text x="17" y="22" fontSize="8" fontWeight="700" fill="#ffffff">Câu 1</text>
            </>
          )}
        </svg>
      );

    case 'nhanpa': {
      const renderBadge = (x: number, letter: string) => {
        if (value === 'thuong') {
          return <text key={letter} x={x} y="24" fontSize="11" fontWeight="700" fill="#27272a">{letter}.</text>;
        }
        if (value === 'theomau') {
          return <text key={letter} x={x} y="24" fontSize="11" fontWeight="700" fill={dam}>{letter}.</text>;
        }
        if (value === 'tron') {
          return (
            <g key={letter}>
              <circle cx={x + 6} cy="20" r="8" fill="#ffffff" stroke={dam} strokeWidth="1.2" />
              <text x={x + 6} y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'trondac') {
          return (
            <g key={letter}>
              <circle cx={x + 6} cy="20" r="8.2" fill={dam} />
              <text x={x + 6} y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#ffffff">{letter}</text>
            </g>
          );
        }
        if (value === 'trondoi') {
          return (
            <g key={letter}>
              <circle cx={x + 6} cy="20" r="8.6" fill="#ffffff" stroke={dam} strokeWidth="1.1" />
              <circle cx={x + 6} cy="20" r="6.4" fill="none" stroke={vua} strokeWidth="0.7" />
              <text x={x + 6} y="23.2" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'vuong') {
          return (
            <g key={letter}>
              <rect x={x - 2} y="12" width="16" height="16" fill="#ffffff" stroke={dam} strokeWidth="1.1" />
              <text x={x + 6} y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'vuongbo') {
          return (
            <g key={letter}>
              <rect x={x - 2} y="12" width="16" height="16" rx="3.5" fill={nhat} stroke={vua} strokeWidth="1" />
              <text x={x + 6} y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'vuongdac') {
          return (
            <g key={letter}>
              <rect x={x - 2} y="12" width="16" height="16" rx="3.5" fill={dam} />
              <text x={x + 6} y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#ffffff">{letter}</text>
            </g>
          );
        }
        if (value === 'vien') {
          return (
            <g key={letter}>
              <rect x={x - 4} y="13" width="20" height="14" rx="7" fill={nhat} stroke={vua} strokeWidth="1" />
              <text x={x + 6} y="23.2" textAnchor="middle" fontSize="9" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'thoi' || value === 'thoidac') {
          const solid = value === 'thoidac';
          return (
            <g key={letter}>
              <polygon
                points={`${x + 6},11 ${x + 15},20 ${x + 6},29 ${x - 3},20`}
                fill={solid ? dam : '#ffffff'}
                stroke={dam}
                strokeWidth="1.1"
              />
              <text x={x + 6} y="23" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={solid ? '#ffffff' : dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'lucgiac' || value === 'lucgiacdac') {
          const solid = value === 'lucgiacdac';
          return (
            <g key={letter}>
              <polygon
                points={`${x + 2},12 ${x + 10},12 ${x + 14.5},20 ${x + 10},28 ${x + 2},28 ${x - 2.5},20`}
                fill={solid ? dam : '#ffffff'}
                stroke={dam}
                strokeWidth="1.1"
              />
              <text x={x + 6} y="23" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={solid ? '#ffffff' : dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'ngugiac') {
          return (
            <g key={letter}>
              <polygon
                points={`${x + 6},11 ${x + 14.5},17.5 ${x + 11.2},27.5 ${x + 0.8},27.5 ${x - 2.5},17.5`}
                fill="#ffffff"
                stroke={dam}
                strokeWidth="1.1"
              />
              <text x={x + 6} y="23.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        if (value === 'tamgiac') {
          return (
            <g key={letter}>
              <polygon
                points={`${x + 6},11 ${x + 15},27.5 ${x - 3},27.5`}
                fill="#ffffff"
                stroke={dam}
                strokeWidth="1.1"
              />
              <text x={x + 6} y="25.2" textAnchor="middle" fontSize="8" fontWeight="700" fill={dam}>{letter}</text>
            </g>
          );
        }
        // saovang
        return (
          <g key={letter}>
            <rect x={x - 2} y="12" width="16" height="16" rx="3.5" fill={dam} />
            <circle cx={x + 12.5} cy="13.5" r="2.6" fill="#F6D365" />
            <text x={x + 5.5} y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#ffffff">{letter}</text>
          </g>
        );
      };

      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {renderBadge(10, 'A')}
          {renderBadge(33, 'B')}
          {renderBadge(56, 'C')}
          {renderBadge(79, 'D')}
        </svg>
      );
    }

    case 'kieuds':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {(value === 'bang' || value === 'danhsach') && (
            <>
              {value === 'bang' ? (
                <>
                  <rect x="6" y="6" width="84" height="28" fill="none" stroke="#52525b" strokeWidth="0.9" />
                  <line x1="6" y1="15" x2="90" y2="15" stroke="#52525b" strokeWidth="0.8" />
                  <line x1="6" y1="24" x2="90" y2="24" stroke="#d4d4d8" strokeWidth="0.7" />
                  <line x1="66" y1="6" x2="66" y2="34" stroke="#52525b" strokeWidth="0.8" />
                  <line x1="78" y1="6" x2="78" y2="34" stroke="#52525b" strokeWidth="0.8" />
                </>
              ) : (
                <>
                  <text x="8" y="16" fontSize="8" fontWeight="700" fill={dam}>a)</text>
                  <rect x="20" y="12" width="66" height="3" rx="1" fill="#a1a1aa" />
                  <text x="8" y="28" fontSize="8" fontWeight="700" fill={dam}>b)</text>
                  <rect x="20" y="24" width="58" height="3" rx="1" fill="#d4d4d8" />
                </>
              )}
            </>
          )}
          {(value === 'bangoroi' || value === 'bangoroidam' || value === 'bangoroixanhdo' || value === 'bangoroimau') && (
            <>
              <rect x="5" y="5" width="11" height="8" rx="2" fill={value === 'bangoroidam' ? dam : value === 'bangoroimau' ? '#FED7AA' : nhat} stroke={vua} strokeWidth="0.6" />
              <rect x="18" y="5" width="44" height="8" rx="2" fill={value === 'bangoroidam' ? dam : nhat} stroke={vua} strokeWidth="0.6" />
              <rect x="64" y="5" width="12" height="8" rx="2" fill={value === 'bangoroidam' ? dam : value.includes('xanhdo') || value.includes('mau') ? '#DCFCE7' : nhat} stroke={vua} strokeWidth="0.6" />
              <rect x="78" y="5" width="12" height="8" rx="2" fill={value === 'bangoroidam' ? dam : value.includes('xanhdo') || value.includes('mau') ? '#FEE2E2' : nhat} stroke={vua} strokeWidth="0.6" />
              {[15, 25].map((y, idx) => (
                <g key={y}>
                  <rect x="5" y={y} width="11" height="8" rx="2" fill={value === 'bangoroimau' ? (idx === 0 ? '#DBEAFE' : '#CCFBF1') : idx === 1 && value === 'bangoroidam' ? nhat : '#ffffff'} stroke={vua} strokeWidth="0.5" />
                  <rect x="18" y={y} width="44" height="8" rx="2" fill="#ffffff" stroke={vua} strokeWidth="0.5" />
                  <rect x="64" y={y} width="12" height="8" rx="2" fill={value.includes('xanhdo') || value.includes('mau') ? '#F0FDF4' : '#ffffff'} stroke={vua} strokeWidth="0.5" />
                  <rect x="78" y={y} width="12" height="8" rx="2" fill={value.includes('xanhdo') || value.includes('mau') ? '#FEF2F2' : '#ffffff'} stroke={vua} strokeWidth="0.5" />
                </g>
              ))}
            </>
          )}
          {!['bang', 'danhsach', 'bangoroi', 'bangoroidam', 'bangoroixanhdo', 'bangoroimau'].includes(value) && (
            <>
              {value === 'thumuc' && <path d="M6,4 L34,4 L36,9 L6,9 Z" fill={dam} />}
              {value === 'chuyensac' && <rect x="6" y="5" width="84" height="8" rx="2" fill={dam} />}
              {(value === 'otach' || value === 'khungdoi' || value === 'thumuc' || value === 'chuyensac' || value === 'huyhieu') && (
                <rect
                  x="6"
                  y={value === 'thumuc' ? 9 : 5}
                  width="84"
                  height={value === 'thumuc' ? 26 : 30}
                  rx="3"
                  fill={value === 'otach' ? nhat : '#ffffff'}
                  stroke={dam}
                  strokeWidth={value === 'khungdoi' ? 1.4 : 0.7}
                />
              )}
              {[13, 25].map((y, i) => (
                <g key={y}>
                  {value === 'danhdau' && <rect x="7" y={y - 3} width="82" height="10" rx="2" fill={nhat} />}
                  {value === 'danhdau' && <rect x="7" y={y - 3} width="2.5" height="10" fill={dam} />}
                  {value === 'hiendai' && <rect x="7" y={y - 3} width="82" height="10" rx="3" fill={i === 0 ? '#ffffff' : nhat} stroke={vua} strokeWidth="0.5" />}
                  {value === 'phieuomr' && <rect x="7" y={y - 3} width="82" height="10" rx="2" fill={i === 0 ? '#ffffff' : '#f4f4f5'} stroke="#d4d4d8" strokeWidth="0.5" />}
                  <rect x="11" y={y} width="7" height="5" rx={value === 'vien' || value === 'vongtron' ? 2.5 : 1} fill={value === 'phieuomr' ? '#27272a' : dam} />
                  <rect x="21" y={y + 1} width="38" height="2.8" rx="1" fill="#a1a1aa" />
                  {value === 'vongtron' || value === 'phieuomr' || value === 'danhdau' ? (
                    <>
                      <circle cx="72" cy={y + 2.5} r="4" fill="#ffffff" stroke={value === 'phieuomr' ? '#27272a' : dam} strokeWidth="0.9" />
                      <circle cx="83" cy={y + 2.5} r="4" fill="#ffffff" stroke={value === 'phieuomr' ? '#27272a' : dam} strokeWidth="0.9" />
                    </>
                  ) : value === 'thoi' ? (
                    <>
                      <polygon points={`72,${y - 1.5} 76,${y + 2.5} 72,${y + 6.5} 68,${y + 2.5}`} fill="#ffffff" stroke={dam} strokeWidth="0.8" />
                      <polygon points={`83,${y - 1.5} 87,${y + 2.5} 83,${y + 6.5} 79,${y + 2.5}`} fill="#ffffff" stroke={dam} strokeWidth="0.8" />
                    </>
                  ) : value === 'lucgiac' ? (
                    <>
                      <polygon points={`70,${y - 1} 74,${y - 1} 76,${y + 2.5} 74,${y + 6} 70,${y + 6} 68,${y + 2.5}`} fill="#ffffff" stroke={dam} strokeWidth="0.8" />
                      <polygon points={`81,${y - 1} 85,${y - 1} 87,${y + 2.5} 85,${y + 6} 81,${y + 6} 79,${y + 2.5}`} fill="#ffffff" stroke={dam} strokeWidth="0.8" />
                    </>
                  ) : value === 'xanhdo' ? (
                    <>
                      <rect x="65" y={y - 1} width="11" height="7" rx="2" fill="#DCFCE7" stroke="#15803D" strokeWidth="0.6" />
                      <rect x="78" y={y - 1} width="10" height="7" rx="2" fill="#FEE2E2" stroke="#B91C1C" strokeWidth="0.6" />
                    </>
                  ) : value === 'tich' ? (
                    <>
                      <rect x="66" y={y} width="5" height="5" rx="1" fill="#ffffff" stroke={dam} strokeWidth="0.8" />
                      <rect x="78" y={y} width="5" height="5" rx="1" fill="#ffffff" stroke={dam} strokeWidth="0.8" />
                    </>
                  ) : (
                    <>
                      <rect x="65" y={y - 1} width="10" height="7" rx={value === 'vien' ? 3.5 : 1.5} fill={value === 'huyhieu' ? dam : nhat} stroke={vua} strokeWidth="0.6" />
                      <rect x="77" y={y - 1} width="10" height="7" rx={value === 'vien' ? 3.5 : 1.5} fill={nhat} stroke={vua} strokeWidth="0.6" />
                    </>
                  )}
                </g>
              ))}
            </>
          )}
        </svg>
      );

    case 'kieutln':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {(value === 'o4chuan' || value === 'o4tach' || value === 'o4omr' || value === 'o4vien') && (
            <>
              {value === 'o4omr' ? (
                <rect x="6" y="14" width="24" height="11" rx="2" fill={dam} />
              ) : (
                <rect x="8" y="18" width="20" height="3.5" rx="1" fill={value === 'o4chuan' ? '#27272a' : dam} />
              )}
              {value === 'o4vien' ? (
                <>
                  <rect x="36" y="12" width="52" height="16" rx="4" fill="#ffffff" stroke={dam} strokeWidth="1.2" />
                  <line x1="49" y1="12" x2="49" y2="28" stroke={vua} strokeWidth="0.7" />
                  <line x1="62" y1="12" x2="62" y2="28" stroke={vua} strokeWidth="0.7" />
                  <line x1="75" y1="12" x2="75" y2="28" stroke={vua} strokeWidth="0.7" />
                </>
              ) : (
                [0, 1, 2, 3].map((i) => (
                  <rect
                    key={i}
                    x={35 + i * (value === 'o4chuan' ? 13 : 14)}
                    y="12"
                    width={value === 'o4chuan' ? 13 : 11.5}
                    height="16"
                    rx={value === 'o4tach' ? 3 : value === 'o4omr' ? 1.5 : 0}
                    fill={value === 'o4tach' ? nhat : '#ffffff'}
                    stroke={value === 'o4tach' ? vua : '#27272a'}
                    strokeWidth="1"
                  />
                ))
              )}
            </>
          )}
          {value === 'phieutron' && (
            <>
              <rect x="8" y="18" width="20" height="3.5" rx="1" fill={dam} />
              {[0, 1, 2, 3].map((i) => (
                <circle key={i} cx={41 + i * 14} cy="20" r="6" fill={nhat} stroke={dam} strokeWidth="1" />
              ))}
            </>
          )}
          {value === 'khungbo' && (
            <>
              <rect x="8" y="18" width="20" height="3.5" rx="1" fill={dam} />
              <rect x="34" y="12" width="54" height="16" rx="4" fill="#ffffff" stroke={vua} strokeWidth="1.2" />
            </>
          )}
          {value === 'khungnen' && (
            <>
              <rect x="6" y="9" width="84" height="22" rx="3" fill={nhat} />
              <rect x="6" y="9" width="3.5" height="22" fill={dam} />
              <rect x="14" y="18" width="22" height="3.5" rx="1" fill={dam} />
              <rect x="44" y="13" width="40" height="14" rx="3" fill="#ffffff" stroke={vua} strokeWidth="0.9" />
            </>
          )}
          {value === 'vien' && (
            <>
              <rect x="14" y="12" width="72" height="16" rx="8" fill={nhat} stroke={vua} strokeWidth="1" />
              <rect x="15" y="13" width="20" height="14" rx="7" fill={dam} />
            </>
          )}
          {value === 'ruybang' && (
            <>
              <polygon points="10,13 34,13 39,20 34,27 10,27" fill={dam} />
              <rect x="43" y="13" width="45" height="14" rx="2.5" fill="#ffffff" stroke={dam} strokeWidth="1" />
            </>
          )}
          {value === 'khungdoi' && (
            <>
              <rect x="8" y="18" width="20" height="3.5" rx="1" fill={dam} />
              <rect x="34" y="11" width="54" height="18" rx="2" fill="#ffffff" stroke={dam} strokeWidth="1.2" />
              <rect x="36.5" y="13.5" width="49" height="13" rx="1" fill="none" stroke={vua} strokeWidth="0.6" />
            </>
          )}
          {value === 'thephan' && (
            <>
              <rect x="6" y="10" width="84" height="20" rx="3.5" fill="#ffffff" stroke={vua} strokeWidth="1" />
              <rect x="12" y="18" width="20" height="3.5" rx="1" fill={dam} />
              <line x1="64" y1="13" x2="64" y2="27" stroke={vua} strokeWidth="0.8" />
              <rect x="69" y="18" width="14" height="3" rx="1" fill="#a1a1aa" />
            </>
          )}
          {value === 'dongcham' && (
            <>
              <rect x="10" y="18" width="20" height="3.5" rx="1" fill={dam} />
              <line x1="35" y1="22" x2="88" y2="22" stroke={dam} strokeWidth="1.3" strokeDasharray="1.8 2.2" />
            </>
          )}
          {value === 'gachchan' && (
            <>
              <rect x="14" y="18" width="14" height="3.5" rx="1" fill={dam} />
              <line x1="33" y1="22" x2="86" y2="22" stroke={vua} strokeWidth="1.8" />
            </>
          )}
          {value === 'an' && (
            <text x="48" y="23" textAnchor="middle" fontSize="9" fill="#71717a">Ẩn ô điền</text>
          )}
        </svg>
      );

    case 'kieuloigiai':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {value === 'giua' && (
            <text x="48" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill={vua}>Lời giải.</text>
          )}
          {value === 'trai' && (
            <>
              <text x="8" y="17" fontSize="9" fontWeight="700" fill={dam}>Lời giải.</text>
              <line x1="8" y1="19.5" x2="40" y2="19.5" stroke={dam} strokeWidth="1" />
            </>
          )}
          {value === 'nhan' && (
            <>
              <rect x="8" y="8" width="38" height="13" rx="3" fill={dam} />
              <text x="27" y="17" textAnchor="middle" fontSize="8" fontWeight="700" fill="#ffffff">Lời giải</text>
            </>
          )}
          {value === 'vach' && (
            <>
              <line x1="6" y1="15" x2="31" y2="15" stroke={vua} strokeWidth="1.2" />
              <text x="48" y="18" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={vua}>Lời giải</text>
              <line x1="65" y1="15" x2="90" y2="15" stroke={vua} strokeWidth="1.2" />
            </>
          )}
          <rect x="8" y="25" width="76" height="2.5" rx="1" fill="#d4d4d8" />
          <rect x="8" y="30" width="58" height="2.5" rx="1" fill="#e4e4e7" />
        </svg>
      );

    case 'kieubia':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          <rect x="33" y="3" width="30" height="34" rx="2" fill={value === 'neon' ? '#18181b' : nhat} stroke={dam} strokeWidth="0.9" />
          {value === 'vien' ? (
            <rect x="33" y="3" width="6" height="34" fill={dam} />
          ) : value === 'toigian' ? (
            <rect x="37" y="7" width="10" height="2" fill={dam} />
          ) : (
            <rect x="33" y="3" width="30" height="17" fill={value === 'neon' ? '#18181b' : dam} />
          )}
          <rect x="38" y="10" width="20" height="3" rx="1" fill={value === 'vien' || value === 'toigian' ? dam : '#ffffff'} />
          <rect x="41" y="27" width="14" height="2.5" rx="1" fill={value === 'neon' ? phu : dam} />
        </svg>
      );

    case 'kieuchuong':
      return (
        <svg viewBox="0 0 96 40" className="h-9 w-full rounded bg-white dark:bg-zinc-900" aria-hidden="true">
          {value === 'dai' || value === 'song' ? (
            <>
              <rect x="6" y="6" width="84" height="18" rx={value === 'song' ? 4 : 1} fill={dam} />
              <text x="12" y="17" fontSize="7" fontWeight="700" fill="#ffffff">CHƯƠNG</text>
              <text x="80" y="19" textAnchor="end" fontSize="13" fontWeight="800" fill="#ffffff">1</text>
            </>
          ) : value === 'khoi' ? (
            <>
              <rect x="8" y="8" width="20" height="22" rx="3" fill={dam} />
              <text x="18" y="23" textAnchor="middle" fontSize="12" fontWeight="800" fill="#ffffff">1</text>
              <rect x="33" y="15" width="48" height="4" rx="1" fill={dam} />
            </>
          ) : (
            <>
              <rect x="28" y="8" width="40" height="10" rx="2" fill={value === 'ruybang' ? dam : nhat} stroke={vua} strokeWidth="0.8" />
              <rect x="18" y="23" width="60" height="4" rx="1" fill={dam} />
              <line x1="28" y1="31" x2="68" y2="31" stroke={vua} strokeWidth="1.2" />
            </>
          )}
        </svg>
      );
  }
}
