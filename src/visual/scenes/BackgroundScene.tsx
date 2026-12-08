import React from 'react';
import type { StylePack } from '../../../contracts/style.schema.ts';

const skyline = [
  { x: -30, y: 860, w: 245 },
  { x: 235, y: 690, w: 245 },
  { x: 510, y: 790, w: 155 },
  { x: 692, y: 590, w: 296 },
  { x: 1010, y: 895, w: 170 },
];

type SceneProps = {
  kind: string;
  stylePack: StylePack;
  depth: number;
  grainFilter?: string;
  shadowFilter?: string;
};

export const BackgroundScene: React.FC<SceneProps> = ({ kind, stylePack, depth, grainFilter, shadowFilter }) => {
  const { ink, paper, ground, accent, secondary, muted } = stylePack.palette;
  const cutout = stylePack.dimension === '2.5d';
  const flat = stylePack.id === 'flat-cartoon-v1';
  const corner = cutout ? 0 : flat ? 42 : 20;
  const outdoor = kind === 'street' || kind === 'garden';

  return (
    <g>
      <rect x="-150" y="-150" width="1380" height="2220" fill={paper} />
      <g transform={`translate(${-0.55 * depth} 0)`}>
        {outdoor ? (
          <>
            <circle cx="752" cy="455" r={flat ? 148 : 119} fill={secondary} opacity=".78" />
            <g fill={muted}>
              <path d="M-150 650H322Q306 579 218 592Q171 507 92 594Q-12 574 -38 625H-150Z" />
              <path d="M590 735H1160V705H981Q957 655 888 670Q817 592 735 666Q638 641 590 735Z" />
            </g>
          </>
        ) : (
          <>
            <path d="M-140 1130H1240 M-140 1173H1240" stroke={muted} strokeWidth="9" opacity=".7" />
            <rect x="128" y="420" width="405" height="454" rx={corner} fill={muted}
              stroke={cutout ? undefined : ink} strokeWidth="8" filter={shadowFilter} />
            <path d="M145 765L259 644L338 709L436 566L517 650V850H145Z" fill={secondary} opacity=".56" />
            <circle cx="255" cy="545" r="49" fill={paper} />
            <path d="M331 421V874 M128 645H533" stroke={paper} strokeWidth="14" />
            <g transform="translate(793 533)" filter={shadowFilter}>
              <circle r="95" fill={secondary} stroke={cutout ? undefined : ink} strokeWidth="8" />
              <path d="M0 -56V0L34 24" fill="none" stroke={paper} strokeWidth="13" strokeLinecap="round" />
            </g>
          </>
        )}
      </g>
      <g transform={`translate(${-0.24 * depth} 0)`} filter={shadowFilter}>
        {kind === 'street' && skyline.map(({ x, y, w }, i) => (
          <g key={x}>
            <rect x={x} y={y} width={w} height={1300 - y} rx={corner} fill={[muted, secondary, muted][i % 3]} />
            <path d={`M${x - 9} ${y + 34}h${w + 18}v26H${x - 9}Z`} fill={ink} opacity=".19" />
            {[0, 1, 2].map((j) => (
              <rect key={j} x={x + 32} y={y + 105 + j * 116} width={w - 64} height="53" rx={corner / 3} fill={paper} opacity=".8" />
            ))}
          </g>
        ))}
        {kind === 'garden' && (
          <>
            <path d="M-130 1274V1010Q175 748 464 1150Q710 848 1230 1056V1274Z" fill={muted} />
            <path d="M-130 1286V1198Q194 961 495 1185Q705 1008 1230 1090V1286Z" fill={secondary} />
            <path d="M795 1274V928 M826 1040L905 958" stroke={ink} strokeWidth="16" />
            <path d="M655 965Q715 705 805 887Q928 702 978 925Q961 1047 817 1024Q712 1082 655 965Z" fill={accent} />
          </>
        )}
      </g>
      <rect x="-150" y="1255" width="1380" height="815" fill={ground} />
      {cutout ? (
        <g fill="none" stroke={ink} opacity=".17" strokeWidth="4">
          <path d="M-150 1255H1230 M-150 1320H1230 M-150 1408H1230 M-150 1540H1230 M-150 1735H1230" />
          <path d="M490 1255L-650 2060 M518 1255L0 2060 M540 1255V2060 M562 1255L1080 2060 M590 1255L1730 2060" />
        </g>
      ) : <path d="M-150 1255H1230" stroke={ink} opacity=".22" strokeWidth={flat ? 10 : 6} />}
      {(kind === 'desk' || kind === 'room') && (
        <g transform={`translate(${depth * 0.32} 0)`} filter={shadowFilter} strokeLinejoin="round">
          <path d="M756 1135H1015L1042 1202H730Z M756 1202V1354 M1015 1202V1354"
            fill={muted} stroke={ink} strokeWidth={cutout ? 5 : 8} />
          {kind === 'desk' ? (
            <>
              <path d="M775 1135L786 956H954L970 1135Z" fill={secondary} stroke={ink} strokeWidth="6" />
              <path d="M816 1049l36 32l63 -67" fill="none" stroke={paper} strokeWidth="15" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M887 1090V994Q811 989 821 917Q868 913 886 967Q917 907 965 934Q975 990 892 1018"
                fill={secondary} stroke={ink} strokeWidth="5" />
              <path d="M837 1052H937L921 1141H852Z" fill={accent} stroke={ink} strokeWidth="5" />
            </>
          )}
        </g>
      )}
      {grainFilter && <rect x="-135" y="-135" width="1350" height="2190" fill={ink} filter={grainFilter} pointerEvents="none" />}
    </g>
  );
};

export const ForegroundScene: React.FC<SceneProps> = ({ kind, stylePack, depth, shadowFilter }) => (
  <g transform={`translate(${depth} 0)`} filter={shadowFilter}>
    {kind === 'street' ? (
      <path d="M-180 1514L153 1482L189 1513L-170 1571Z M896 1484L1250 1518V1587L863 1510Z" fill={stylePack.palette.muted} />
    ) : (
      <g fill={stylePack.palette.muted}>
        <path d="M-147 1594L92 1563L159 1620L-130 1689Z M-65 1635Q-1 1559 -20 1462Q61 1514 33 1590Q90 1535 133 1559Q117 1618 -65 1635Z" />
        <path d="M927 1595L1093 1548L1270 1590V1681Z M1083 1589Q985 1545 982 1464Q1064 1474 1088 1555Q1117 1461 1198 1451Q1205 1540 1083 1589Z" />
      </g>
    )}
  </g>
);
