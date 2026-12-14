// أغلفة أصلية خفيفة للبوابة. لا تُحمِّل المشغّل أو ملف الفيلم قبل اختيار المشاهد.
export const highlights = {
  physics: { n: 1, chapter: 2, title: 'قانون أوم وأجهزة القياس' },
  chemistry: { n: 1, chapter: 4, shot: 100, at: 1096, title: 'تكسير خام الحديد', aliases: 'الكسّارة تفتيت تفتت الحديد' },
  biology: { n: 3, chapter: 7, title: 'دورة حياة الفوجير' },
  arabic: { n: 7, chapter: 1, title: 'الأيام', story: true, aliases: 'قصة طه حسين العربي رواية الأيام الجزء الأول' },
  english: { n: 29, chapter: 1, title: 'كونت مونت كريستو', story: true, aliases: 'قصة الكونت الإنجليزي رواية مونتي كريستو' },
};

function gradient(id, colors, radial = false) {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  const stops = colors.map((c, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>').join('');
  return '<' + tag + ' id="' + id + '"' + (radial ? '' : ' x2="0" y2="1"') + '>' + stops + '</' + tag + '>';
}

function repeat(count, draw) {
  return Array.from({ length: count }, (_, i) => draw(i)).join('');
}

function physics() {
  const ticks = repeat(31, i => '<path transform="rotate(' + (i * 3.6 - 54) + ' 146 144)" d="M146 44v' + (i % 5 ? 6 : 13) + '"/>');
  return `<defs>
    ${gradient('cu-case', ['#96cdd0', '#1c5869', '#132937', '#436678'])}
    ${gradient('cu-dial', ['#c2cec0', '#fff6cb', '#bfaa86'])}
    ${gradient('cu-lamp', ['#fffdeb', '#ffcc64', '#ff963100'], true)}
    <pattern id="cu-grid" patternUnits="userSpaceOnUse" width="19" height="19"><path d="M0 19V0H19" fill="none" stroke="#86fbf7" opacity=".18"/></pattern>
  </defs>
  <rect width="400" height="204" fill="url(#cu-grid)"/>
  <path d="M241 143Q340 175 343 130M311 130Q300 180 36 176" fill="none" stroke="#0c1621" stroke-width="11"/>
  <path d="M241 141Q340 173 343 128" fill="none" stroke="#e26749" stroke-width="5"/>
  <rect x="24" y="20" rx="22" width="244" height="164" fill="#0c202a" stroke="#0e222c" stroke-width="6"/>
  <rect x="22" y="16" rx="20" width="244" height="164" fill="url(#cu-case)"/>
  <rect x="28" y="22" rx="16" width="232" height="151" fill="#162f3d" stroke="#173245" stroke-width="3"/>
  <path d="M39 52Q146 6 250 52V132H39Z" fill="url(#cu-dial)" stroke="#081c26" stroke-width="4"/>
  <path d="M62 83Q146-10 230 83" fill="none" stroke="#546266" stroke-width="1.3" opacity=".35"/>
  <g stroke="#253848" stroke-width="2">${ticks}</g>
  <path d="M206 57L216 44M214 64L225 52M221 71L233 61" stroke="#bc462d" stroke-width="3"/>
  <path d="M137 98L146 73L155 98M140 90H152" fill="none" stroke="#2e4142" stroke-width="3.5" stroke-linejoin="round"/>
  <g class="scene-motion meter-arm"><path d="M146 144L146 39" stroke="#56282b" stroke-width="3"/><path d="M146 144L146 44" stroke="#f35e39" stroke-width="1.7"/></g>
  <path d="M41 53Q120 22 188 35L110 120H41" fill="#fff" opacity=".14"/>
  <circle cx="146" cy="144" r="20" fill="#153344" stroke="#91a9a8" stroke-width="4"/>
  <path d="M135 144h22" stroke="#0a1a24" stroke-width="4"/>
  <g stroke="#b5cdd0" fill="#0f2532" stroke-width="2"><circle cx="48" cy="149" r="8"/><circle cx="238" cy="149" r="8" fill="#c4483e"/></g>
  <g transform="translate(324 73)">
    <circle class="scene-motion filament" r="76" fill="url(#cu-lamp)"/>
    <path d="M-13 34C-13 15-33 15-33-8A33 33 0 0 1 33-8C33 13 13 15 13 34Z" stroke="#ffe6b5" fill="#ffd47b" fill-opacity=".2" stroke-width="2"/>
    <path d="M-8 34L-14-7L-7 0L0-9L7 0L14-7L8 34M-24-15Q-20-26-9-30" fill="none" stroke="#ffffdb" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M-15 35H15V49L7 57H-7L-15 49Z" fill="url(#cu-case)"/>
    <path d="M-16 40L16 37M-16 46L16 43M-13 52L13 49" stroke="#bfcebd" stroke-width="3"/>
  </g>`;
}

function chemistry() {
  const fragments = repeat(13, i => '<path transform="translate(' + (173 + (i * 41) % 60) + ' ' + (75 + i * 13 % 38) + ') rotate(' + i * 70 + ')" d="M-5 1L-2-5L5-3L6 2L-1 6Z" fill="' + ['#f39d47','#a84d24','#ffce84','#dc6f33'][i%4] + '"/>');
  return `<defs>
    ${gradient('fe-steel',['#a7b5b4','#425568','#6f7984','#213349'])}
    ${gradient('fe-glow',['#f47921a8','#94331100'],true)}
    <g id="fe-jaw">
      <path d="M-20 24H99L168 131L135 170H-20Z" fill="#172633"/>
      <path d="M-5 13H103L171 130L135 148H-5Z" fill="url(#fe-steel)" stroke="#13212e" stroke-width="3"/>
      <path d="M0 30H94L147 126H0Z" fill="#253546"/>
      <path d="M0 36H86L90 45H0M0 115H135L141 124H0" fill="#ffb856"/>
      <circle cx="67" cy="81" r="30" fill="#142330" stroke="#68727d" stroke-width="5"/>
      <path transform="translate(67 81)" d="M-18 0L-9-16H9L18 0L9 16H-9Z" fill="url(#fe-steel)"/>
      <path d="M104 7l18 27 3-7 15 26-2 8 8 2 12 21-2 8 8 1 15 28-10 9L100 13Z" fill="#efdfc9"/>
    </g>
  </defs>
  <circle cx="196" cy="79" r="139" fill="url(#fe-glow)"/>
  <path d="M153 139L187 118L224 127L241 145L286 143L321 192H100Z" fill="#854726"/>
  <g class="scene-motion ore">
    <path d="M148 45L170 9L219 2L256 34L246 76L205 104L166 83Z" fill="#c66334" stroke="#592922" stroke-width="2"/>
    <path d="M148 45L171 10L219 2L192 34Z" fill="#ffb660"/>
    <path d="M219 2L256 34L215 50L192 34Z" fill="#e98a48"/>
    <path d="M148 45L192 34L215 50L177 68Z" fill="#964324"/>
    <path d="M177 68L215 50L205 104L166 83Z" fill="#5d3327"/>
    <path d="M215 50L256 34L246 76L205 104Z" fill="#ac5028"/>
    <path d="M219 3L204 28L215 50L201 61L205 104" fill="none" stroke="#422e28" stroke-width="3"/>
    <path d="M160 41L181 31M236 48L225 59L230 58" stroke="#ffc08a" stroke-width="3"/>
  </g>
  <g class="scene-motion chips">${fragments}</g>
  <g class="scene-motion jaw"><use href="#fe-jaw"/></g>
  <g transform="translate(400 0) scale(-1 1)"><g class="scene-motion jaw"><use href="#fe-jaw"/></g></g>`;
}

function biology() {
  const leaves = repeat(16, i => {
    const y = 158 - i * 9.5, x = 5 * Math.sin(i / 5);
    const scale = ((1 - (i / 16) ** 2) * (i < 4 ? .8 + .05 * i : 1)).toFixed(3);
    return [1,-1].map(sign => '<use href="#fr-branch" transform="translate(' + x + ' ' + (y + sign*2) + ') scale(' + (sign * scale) + ' ' + scale + ')" fill="' + (sign > 0 ? '#c2ec71' : '#77c174') + '"/>').join('');
  });
  const pinnae = repeat(8, i => '<path transform="translate(' + 6*i + ' ' + -i*2.4 + ') scale(' + (1-i*.065) + ')" d="M0 0Q-1-8 5-12Q7-6 1 0Q7 0 10 5Q4 5 0 0"/>');
  return `<defs>
    ${gradient('fr-haze',['#c2ec7188','#5eb38700'],true)}
    <g id="fr-branch"><path d="M0 1L51-21L0-1Z"/>${pinnae}</g>
    <g id="fr-stem">${leaves}<path d="M0 191Q-3 138 5 86T0 9" fill="none" stroke="#cae783" stroke-width="2.8"/></g>
  </defs>
  <circle cx="166" cy="61" r="178" fill="url(#fr-haze)"/>
  <g opacity=".26"><use href="#fr-stem" transform="translate(358 -40) rotate(22) scale(1.6)"/><use href="#fr-stem" transform="translate(3 7) rotate(-26) scale(1.6)"/></g>
  <g class="scene-motion fronds">
    <use href="#fr-stem" transform="translate(174 6) rotate(15 0 180) scale(1.1)"/>
    <use href="#fr-stem" transform="translate(166 13) rotate(-28 0 177) scale(.87 1)"/>
  </g>
  <path d="M277 178C283 120 259 92 280 71A23 23 0 0 1 318 98C305 121 276 98 291 86Q302 78 303 93" fill="none" stroke="#204338" stroke-width="15"/>
  <path d="M275 176C282 120 258 92 279 69A23 23 0 0 1 317 96C304 119 275 96 290 84Q301 76 302 91" fill="none" stroke="#a5d46c" stroke-width="8" stroke-linecap="round"/>
  <g class="scene-motion motes" fill="#ffefad">${repeat(14,i=>'<circle cx="'+(30+i*127%337)+'" cy="'+(22+i*109%94)+'" r="'+(1+i%3*.7)+'"/>')}</g>`;
}

function arabic() {
  return `<defs>
    ${gradient('eg-sun',['#ffe3b7','#f9b05e'])}
    <g id="eg-palm">
      <path d="M0 0Q-5-60 2-118L-5-121Q-17-52-12 0Z"/>
      <path d="M0-113Q-13-157-57-132Q-29-133-12-116Q-53-137-70-98Q-42-118-9-109Q-45-111-44-77Q-26-105-6-103Q30-104 37-70Q45-97 15-111Q43-111 61-92Q55-130 6-117Q23-140 48-135Q23-154-2-125Q1-151 19-166Q-8-161 0-113"/>
    </g>
  </defs>
  <circle cx="245" cy="80" r="53" opacity=".19" fill="#fff3b5"/>
  <circle cx="245" cy="80" r="45" fill="url(#eg-sun)"/>
  <path d="M0 87Q43 55 102 85Q177 120 257 97T400 76V193H0Z" fill="#a65552"/>
  <path d="M0 144V102H29V79H74V109H98V98H137V127H151V95H159V83Q179 52 200 83V95H215V67H219V52L215 47H221V38L224 21L227 38V47H233L229 52V67L232 71V98H254V112H281V78H314V84H340V132H370V89H400V205H0Z" fill="#623947"/>
  <path d="M34 95H42M59 95H67M114 111H120M172 108H179M193 108H200M287 93H294M304 93H311M287 105H294" stroke="#ffc17b" stroke-width="7"/>
  <g fill="#382838">
    <use href="#eg-palm" transform="translate(57 168) scale(.95)"/>
    <use href="#eg-palm" transform="translate(346 168) scale(-.82 .82)"/>
    <use href="#eg-palm" transform="translate(373 166) scale(.55)"/>
    <path d="M0 143Q80 108 179 142T400 110V204H0"/>
  </g>
  <path d="M0 132L224 128L400 140V147H0M38 113H49V172H38M90 114H100V169H90M145 113H154V163H145M300 117H308V177H300M371 117H380V189H371" fill="#281e30"/>
  <g fill="#19192a">
    <path d="M122 180L128 123Q126 108 145 101L144 95Q133 92 134 75Q136 59 150 59Q169 59 167 79L170 87L166 88Q166 98 155 98V102L168 111L179 127L209 128L213 135L173 136L163 130L168 191Z"/>
    <path d="M132 80Q126 62 140 57Q163 50 171 69L170 76Q147 70 132 80"/>
  </g>
  <path d="M132 76Q142 61 169 71M140 104L155 112L160 128" fill="none" stroke="#c98161" stroke-width="2.5"/>
  <g class="scene-motion ibis" stroke="#482c40" fill="none" stroke-width="2.4" stroke-linecap="round">
    <path d="M248 51Q255 48 260 56Q264 46 273 45M285 33Q291 32 294 38Q297 29 306 29M296 62Q302 59 306 67Q308 60 316 59"/>
  </g>`;
}

function english() {
  const waves = repeat(17,i=>'<path d="M'+(12+i*53%332)+' '+(120+i*23%65)+'q12 3 24 0t26 0"/>');
  return `<defs>${gradient('en-sea',['#5f8da2','#123653','#101e39'])}</defs>
  <g fill="#fff1d8">${repeat(23,i=>'<circle cx="'+(10+i*113%371)+'" cy="'+(7+i*43%74)+'" r="'+(.6+i%2*.55)+'"/>')}</g>
  <circle cx="110" cy="59" r="47" fill="#ddd3f8" opacity=".14"/>
  <circle cx="110" cy="59" r="36" fill="#fff1d7"/>
  <path d="M0 91L27 75L104 110L183 78L220 90L308 67L357 79L400 68V143H0" fill="#4f4d76"/>
  <path d="M0 82L70 98L99 117H0M301 120L329 98V69H334V63H346V72H354V88H361V53H366V43H379V57H400V125Z" fill="#212441"/>
  <path d="M367 59H377M336 82H341M385 82H390" stroke="#f6c085" stroke-width="5"/>
  <rect y="115" width="400" height="90" fill="url(#en-sea)"/>
  <g class="scene-motion foam" fill="none" stroke="#a7d8ee" stroke-width="2" opacity=".64">${waves}</g>
  <path d="M83 118H138M91 124H127M78 129H122M103 134H134M84 139H110M91 144H123M71 152H128M94 158H124" stroke="#ffe5bc" stroke-width="2.5"/>
  <g class="scene-motion vessel">
    <path d="M132 104L295 129M158 115L227 15L286 120M177 112L187 42L213 128M187 42L268 48L297 134" stroke="#232139" stroke-width="1.5" fill="none"/>
    <path d="M227 14V134M187 39V131M268 41V137" stroke="#252236" stroke-width="4"/>
    <path d="M227 14L207 17L227 24" fill="#f8886c"/>
    <path d="M201 40L250 36Q241 55 253 68L201 72Q188 53 201 40M197 77L254 72Q243 96 258 107L201 112Q180 97 197 77M180 54L151 103L180 109Q171 88 180 54M275 61Q305 93 303 116L275 111Q290 88 275 61" fill="#ffe1b2" stroke="#8b6671" stroke-width="1"/>
    <path d="M203 42L217 40Q202 51 212 71L202 71Q193 55 203 42M199 78L213 77Q201 93 211 111H202Q187 94 199 78" fill="#bf9093"/>
    <path d="M141 107Q198 125 267 117L278 111H306L295 136Q217 145 168 132Z" fill="#251f36"/>
    <path d="M155 116Q220 134 298 122" fill="none" stroke="#fbd699" stroke-width="2" stroke-dasharray="7 6"/>
  </g>`;
}

const plates = {
  physics: [['#0b243b','#2c6673','#17313d'], physics],
  chemistry: [['#311e26','#7d3824','#ffb957'], chemistry],
  biology: [['#052734','#235844','#10221f'], biology],
  arabic: [['#884767','#ffac68','#f46246'], arabic],
  english: [['#171c44','#8268a0','#ecada1'], english],
};

export function courseScene(id) {
  const [sky, draw] = plates[id];
  return `<svg class="course-scene scene-${id}" viewBox="0 0 400 204" aria-hidden="true" focusable="false">
    <defs>${gradient('sky-' + id, sky)}</defs>
    <rect width="400" height="204" fill="url(#sky-${id})"/>
    ${draw()}
  </svg>`;
}
