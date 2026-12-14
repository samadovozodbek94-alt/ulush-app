export const palette = [
  ['#dedaff', '#7661e9', '#5142b4'],
  ['#c4f0e3', '#28b598', '#14796b'],
  ['#ffe2bf', '#ff984c', '#bc5a25'],
  ['#ffd6e5', '#ed73a7', '#ae406f'],
  ['#cde6ff', '#518ae4', '#2459a6'],
  ['#e3f1bd', '#90bb47', '#507a26'],
  ['#f8deca', '#b67e60', '#81492e'],
  ['#e8d4ff', '#af76e8', '#773ca7'],
];
export function Brand() {
  return (
    <div className="brand flex items-center gap-2.5">
      <svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
        <rect width="44" height="44" rx="14" fill="#6651e8" />
        <path
          fill="white"
          d="M9 20Q9 18 11 16.5l8.6-7q2.4-2 4.8 0l8.6 7q2 1.5 2 3.5v11q0 4-4 4H13q-4 0-4-4Z"
        />
        {[17, 23].flatMap((x) =>
          [19, 25].map((y) => (
            <rect key={x + '-' + y} x={x} y={y} rx="1.3" width="4.4" height="4.4" fill="#6651e8" />
          )),
        )}
      </svg>
      Ulush
    </div>
  );
}
export function House() {
  return (
    <svg
      className="house"
      aria-hidden="true"
      viewBox="0 0 400 180"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="262" cy="62" r="42" fill="#ffcf83" />
      <path
        d="M19 75q-1-11 16-11c4-23 36-25 42-6q13-4 16 6 17 0 17 11zm262-32q0-8 12-9c4-16 25-18 31-2q8-3 11 4 11-1 12 7z"
        fill="#fff"
      />
      <path
        stroke="#a6a1db"
        strokeWidth="2.3"
        d="M106 30q7 0 10 6 2-7 9-8m-37 14q5 0 7 4 1-4 5-5M316 71q5 0 8 5 1-6 7-7"
      />
      <path fill="#dfdffa" d="M17 155q22-45 83-38 25-35 74-15 37-27 94 7 31-17 54 4 42 4 60 42Z" />
      <ellipse cx="201" cy="157" rx="185" ry="10" fill="#d8d6f8" />
      <path
        fill="#a6a4ea"
        d="M40 156q-8-19 8-20-1-14 13-15t18 13q21-6 22 22zm253-1q-3-22 16-21 1-18 19-14t14 18q16 0 15 17z"
      />
      {[
        [89, 155, 1],
        [304, 155, 0.82],
        [343, 156, 0.52],
      ].map(([x, y, s], i) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}>
          <path
            d="M-26-43C-26-59-15-101 0-101s27 44 27 59C27-9-26-9-26-43"
            fill={i === 1 ? '#6cc2aa' : '#8bd4bd'}
          />
          <path d="M0-101Q29-46-6-19C42-12 30-87 0-101" fill="#36998c" opacity=".42" />
          <path stroke="#388477" strokeWidth="3" d="M0 1v-76m0 39-12-14M1-52l10-12" />
        </g>
      ))}
      <g stroke="#fffaf5" strokeWidth="5">
        <path d="M42 146h89m136-1h80" />
        {[49, 61, 73, 86, 276, 288, 300, 312, 324, 336].map((x) => (
          <path key={x} d={'M' + x + ' 138v17'} />
        ))}
      </g>
      <path d="M129 61V24h22v38" fill="#aaa0ef" />
      <rect x="125" y="19" width="30" height="9" rx="3" fill="#5644ad" />
      <path d="M113 85h158v71H113Z" fill="#c4b9ff" />
      <path d="M113 88h158v9H113Z" fill="#8f7edc" />
      <path d="m103 87 29-46q2-4 6-4h98l39 50z" fill="#7760df" />
      <path d="M105 87h163" stroke="#5541ab" strokeWidth="8" />
      <path d="m113 78 23-36h94l37 36" fill="#806ce7" />
      {[148, 168, 188, 208].map((x) => (
        <path key={x} d={'M' + x + ' 43l-21 37'} stroke="#6f57d3" strokeWidth="2" />
      ))}
      <path fill="#fff6e8" d="M168 82l55-52 53 52v74H168Z" />
      <path d="M168 93l55-51 53 52V82l-53-54-55 51Z" fill="#ecdfff" />
      <path d="m160 86 61-59q2-2 4 0l60 59" stroke="#4f3d9f" strokeWidth="12" />
      <path d="m159 83 62-59q2-2 4 0l61 59" stroke="#8066ef" strokeWidth="8" />
      <g stroke="#7362c5" strokeWidth="4" fill="#ffcf77">
        <circle cx="223" cy="71" r="13" />
        <rect x="125" y="105" width="29" height="30" rx="3" />
        <rect x="247" y="105" width="18" height="28" rx="2" />
      </g>
      <path stroke="#fff7df" strokeWidth="2.7" d="M223 60v22m-11-11h22m-95 36v26m-12-13h25m97-2h14" />
      <path d="M123 136h33m89-2h22" stroke="#8671d6" strokeWidth="5" />
      <path fill="#6654c2" d="M204 155v-39a18 18 0 0 1 36 0v39Z" />
      <path fill="#947ef2" d="M209 155v-38a13 13 0 0 1 26 0v38Z" />
      <circle cx="228" cy="132" r="2.4" fill="#ffe7af" />
      <path d="M199 155h45m-50 5h55" stroke="#aca2de" strokeWidth="5" />
      <path
        fill="#3da38e"
        d="M69 157q-1-14 12-13c3-26 34-22 34 0q16-3 17 13zm79 0q1-13 12-12c4-25 33-16 29 3q6 0 6 9zm105 0q1-17 13-15 7-25 28-9 6 4 6 12 13-2 15 12Z"
      />
      <path
        fill="#78d3a8"
        d="M43 158q-1-13 11-11 8-19 23-5 6 4 6 9 14-10 17 7zm74 0q0-12 11-10 6-17 22-5 5 5 4 10 13-8 16 5zm162 0q-2-13 9-13 10-16 23-2 16-9 22 5 9-2 12 10Z"
      />
      {[
        [68, 145],
        [97, 138],
        [146, 148],
        [178, 144],
        [277, 142],
        [305, 148],
        [319, 144],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3" fill="#ffdd86" />
      ))}
      <path stroke="#b4aee9" strokeWidth="3" d="M50 160h54m154 1h64M136 168h27m95 3h12" />
    </svg>
  );
}
export function Avatar({ id, color, size = 42 }) {
  const [bg, cloth, dark] = palette[color],
    hair = ['#292646', '#29283c', '#502e2b', '#30213d'][id],
    skin = ['#ffbf8a', '#d9925c', '#ffbf87', '#ffc39e'][id];
  return (
    <svg
      style={{ width: size, height: size, background: bg, borderRadius: '50%', flexShrink: 0 }}
      viewBox="0 0 112 112"
      aria-hidden="true"
    >
      <g fill={hair}>
        {id === 0 && (
          <path d="M31 55C25 44 22 29 33 25c-4-8 6-14 13-11 8-9 20-6 24 0 13-3 18 8 13 15 8 7 4 21-1 29Z" />
        )}
        {id === 1 && (
          <path d="M28 57c-8-10-3-30 4-32 4-11 20-12 28-9 10-6 23-1 23-1s0 7-4 11q12 4 5 31Z" />
        )}
        {id === 2 && (
          <>
            <circle cx="64" cy="20" r="16" />
            <path fill={cloth} d="M48 16q10-5 23 5l-3 6-23-6Z" />
            <path d="M25 55Q18 15 55 17q37 1 33 39L75 74H36Z" />
          </>
        )}
        {id === 3 && <path d="M20 82c12-15-7-69 35-69 41-2 29 52 39 67Q81 94 55 91T20 82" />}
      </g>
      <path d="M11 115Q13 86 46 82H66q32 4 35 33" fill={cloth} />
      <path d="M35 85q20 31 42 0L65 81H47Z" fill={dark} />
      <path d="M46 67v16l-5 1q16 19 30 0l-5-2V67" fill={skin} />
      <path d="M46 73q7 12 20 8V67H46" fill="#a94e37" opacity=".32" />
      <g fill={skin}>
        <ellipse cx="31" cy="54" rx="7" ry="8" />
        <ellipse cx="81" cy="54" rx="7" ry="8" />
        <path d="M31 47Q31 21 56 21T81 47v7c0 13-12 25-25 25S31 67 31 54Z" />
      </g>
      <g fill={hair}>
        {[
          'M29 51q-7-35 30-34 29-1 24 33l-5 1-3-19Q68 39 60 34q-10 6-17 0l-6 1-3 17Z',
          'M29 54Q21 23 49 20h24q16 4 10 33l-5-6-3-16q-15 5-36 1l-5 17Z',
          'M28 53Q20 18 55 19t29 34Q65 45 59 29 53 42 28 53',
          'M29 64Q17 22 50 17q37-5 35 34l-5 8Q77 40 67 30 54 45 34 44Z',
        ].map((d, i) => id === i && <path key={i} d={d} />)}
      </g>
      <g stroke="#392337" strokeLinecap="round" fill="none">
        <path strokeWidth="2.4" d="M40 45q4-2 8-1m16 0q4-1 8 1M50 65q6 6 12 0" />
        <path strokeWidth="3.6" d="M44 52v2m24-2v2" />
        <path stroke="#be6949" strokeWidth="1.7" d="m55 54-1 5 3 1" />
        {id === 1 && (
          <g strokeWidth="2.25">
            <circle cx="44" cy="53" r="10" />
            <circle cx="68" cy="53" r="10" />
            <path d="M54 52h4m20-3 5-2m-49 2-5-2" />
          </g>
        )}
      </g>
      {id !== 1 && (
        <g fill="#f3776b" opacity=".55">
          <ellipse cx="39" cy="60" rx="4.5" ry="2.6" />
          <ellipse cx="73" cy="60" rx="4.5" ry="2.6" />
        </g>
      )}
      {id >= 2 && (
        <g fill="#fff4b5">
          <circle cx="28" cy="61" r="3" />
          <circle cx="84" cy="61" r="3" />
        </g>
      )}
      {id === 0 && (
        <>
          <path d="M38 82Q22 74 21 90l21 13m32-21q16-8 17 8l-21 13" fill={cloth} />
          <path d="m25 89 17 10m45-10L70 99" stroke={dark} strokeWidth="2" />
          <path d="M42 99v12m28-12v12" stroke="white" strokeWidth="3" />
        </>
      )}
      {id === 2 && <path d="M20 98h72m-78 10h87" stroke="#fff1d8" strokeWidth="4" />}
      {id === 3 && <path d="M43 83q13 19 26 0l7 2q-19 26-40 0" fill="#fff0ef" />}
    </svg>
  );
}
