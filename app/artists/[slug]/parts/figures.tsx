// The small animated drawings beside the name, from the client's design.

export const DjFigure = () => (
  <figure className="djfx" aria-label="Animated illustration of a DJ performing">
            <svg viewBox="0 0 240 150" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <g className="beams"><path className="bm b1" d="M120 0 L60 150 L90 150Z"/><path className="bm b2" d="M120 0 L150 150 L180 150Z"/></g>
              <g className="dj">
                <path d="M92 104c0-26 12-40 28-40s28 14 28 40" fill="#1B1D23" stroke="#fff" strokeWidth="2"/>
                <path className="armL" d="M98 80 C86 88 78 96 72 104" stroke="#fff" strokeWidth="3"/>
                <path className="armR" d="M142 80 C150 88 156 96 160 104" stroke="#fff" strokeWidth="3"/>
                <g className="head"><circle cx="120" cy="44" r="14" fill="#1B1D23" stroke="#fff" strokeWidth="2"/><path d="M104 44a16 16 0 0 1 32 0" stroke="#E8DCC0" strokeWidth="3"/><rect x="100" y="40" width="7" height="12" rx="3.5" fill="#E8DCC0"/><rect x="133" y="40" width="7" height="12" rx="3.5" fill="#E8DCC0"/></g>
              </g>
              <rect x="30" y="96" width="180" height="40" rx="8" fill="#1B1D23" stroke="#2A2D35" strokeWidth="1.5"/>
              <g className="plat p1"><circle cx="70" cy="110" r="15" stroke="#C0C0C0" strokeWidth="1.6"/><circle cx="70" cy="110" r="3" fill="#C0C0C0"/><path d="M70 96 L70 102" stroke="#E8DCC0" strokeWidth="2"/></g>
              <g className="plat p2"><circle cx="170" cy="110" r="15" stroke="#C0C0C0" strokeWidth="1.6"/><circle cx="170" cy="110" r="3" fill="#C0C0C0"/><path d="M170 96 L170 102" stroke="#E8DCC0" strokeWidth="2"/></g>
              <g className="mix"><rect x="104" y="102" width="32" height="26" rx="4" stroke="#2A2D35" strokeWidth="1.4"/>
                <rect className="lv l1" x="109" y="106" width="3" height="18" rx="1.5"/><rect className="lv l2" x="115" y="106" width="3" height="18" rx="1.5"/><rect className="lv l3" x="122" y="106" width="3" height="18" rx="1.5"/><rect className="lv l4" x="128" y="106" width="3" height="18" rx="1.5"/></g>
              <g className="notes"><path className="nt n1" d="M196 70v-12l8-2v12" stroke="#E8DCC0" strokeWidth="1.6"/><circle className="nt n1" cx="194" cy="70" r="2.4" fill="#E8DCC0"/><path className="nt n2" d="M40 64v-10" stroke="#C0C0C0" strokeWidth="1.6"/><circle className="nt n2" cx="38" cy="64" r="2.4" fill="#C0C0C0"/></g>
            </svg>
          </figure>
);

export const SpeakerFigure = () => (
  <figure className="djfx spk" aria-label="Animated illustration of a speaker on stage">
            <svg viewBox="0 0 240 150" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <g className="beams"><path className="bm b1" d="M120 0 L80 150 L160 150Z"/></g>
              <g className="sp">
                <g className="head"><circle cx="120" cy="40" r="13" fill="#1B1D23" stroke="#fff" strokeWidth="2"/><path d="M108 42 C110 50 116 52 124 51" stroke="#E8DCC0" strokeWidth="1.8"/><circle cx="125" cy="51" r="2" fill="#E8DCC0"/></g>
                <path d="M100 112 V78 C100 64 108 58 120 58 S140 64 140 78 V112" fill="#1B1D23" stroke="#fff" strokeWidth="2"/>
                <path className="armG" d="M138 70 C150 66 158 58 164 48" stroke="#fff" strokeWidth="3"/>
                <path d="M102 70 C96 80 96 90 102 98" stroke="#fff" strokeWidth="3"/>
              </g>
              <g className="wav"><path className="w1" d="M176 40 a10 10 0 0 1 0 16" stroke="#E8DCC0" strokeWidth="1.8"/><path className="w2" d="M182 34 a18 18 0 0 1 0 28" stroke="#E8DCC0" strokeWidth="1.6"/><path className="w3" d="M188 28 a26 26 0 0 1 0 40" stroke="#C0C0C0" strokeWidth="1.4"/></g>
              <rect x="70" y="112" width="100" height="4" rx="2" fill="#2A2D35"/>
              <g className="aud"><circle className="a1" cx="44" cy="132" r="7" fill="#2A2D35"/><circle className="a2" cx="72" cy="136" r="7" fill="#2A2D35"/><circle className="a3" cx="100" cy="134" r="7" fill="#2A2D35"/><circle className="a4" cx="140" cy="134" r="7" fill="#2A2D35"/><circle className="a5" cx="168" cy="136" r="7" fill="#2A2D35"/><circle className="a6" cx="196" cy="132" r="7" fill="#2A2D35"/></g>
              <g className="idea"><circle cx="212" cy="64" r="2" fill="#E8DCC0"/><circle cx="34" cy="70" r="1.6" fill="#C0C0C0"/></g>
            </svg>
          </figure>
);
