import React from 'react';
import type { StylePack } from '../../../contracts/style.schema.ts';

export const BackgroundScene: React.FC<{
  kind: string;
  stylePack: StylePack;
}> = ({ kind, stylePack }) => {
  const { ink, paper, ground, accent, secondary } = stylePack.palette;

  return (
    <g>
      <rect width="1080" height="1920" fill={paper} />
      <rect y="1350" width="1080" height="570" fill={ground} />
      {kind === 'street' ? (
        <>
          <circle cx="850" cy="275" r="130" fill="#F5CC79" />
          {[60, 280, 795].map((x, i) => (
            <g key={x}>
              <rect
                x={x}
                y={650 - i * 65}
                width="200"
                height={700 + i * 65}
                rx="12"
                fill={['#D7BA9D', '#B4C9BC', '#D9A99C'][i]}
              />
              {[0, 1, 2].map((j) => (
                <rect
                  key={j}
                  x={x + 40}
                  y={735 - i * 65 + j * 150}
                  width="110"
                  height="75"
                  rx="8"
                  fill="#FBF2DF"
                />
              ))}
            </g>
          ))}
          <path d="M0 1350H1080" stroke={ink} strokeWidth="7" />
        </>
      ) : (
        <>
          <rect
            x="110"
            y="330"
            width="380"
            height="420"
            rx="28"
            fill="#FDF9ED"
            stroke={ink}
            strokeWidth="8"
          />
          <path d="M300 330V750M110 540H490" stroke={ink} strokeWidth="6" />
          <circle
            cx="780"
            cy="370"
            r="120"
            fill="#EBC47D"
            stroke={ink}
            strokeWidth="7"
          />
          <path
            d="M780 300V370L830 400"
            stroke={ink}
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M700 1120H1010V1190H700Z M735 1190V1350 M975 1190V1350"
            fill="#C99F7A"
            stroke={ink}
            strokeWidth="8"
          />
          {kind === 'desk' ? (
            <g fill={accent} stroke={ink} strokeWidth="6">
              <path d="M770 1120V950H910V1120Z" />
              <path
                d="M790 1015L825 1055L885 980"
                fill="none"
                stroke="#FFF9EF"
                strokeWidth="12"
              />
            </g>
          ) : (
            <path
              d="M830 1120V960 M830 985Q760 915 745 945Q755 1030 830 1035 M830 1010Q915 910 940 965Q910 1040 830 1050"
              fill={secondary}
              stroke={ink}
              strokeWidth="6"
            />
          )}
        </>
      )}
    </g>
  );
};
