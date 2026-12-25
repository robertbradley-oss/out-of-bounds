// Coordinates are in the 1671 × 941 painting. Keep the signal
// aligned with the window, even when the frame is cropped on a phone.
export const windowLight = `
  <div class="window-art">
    <svg viewBox="0 0 1671 941" aria-hidden="true">
      <defs>
        <radialGradient id="halo">
          <stop stop-color="#fff6b7"/>
          <stop offset=".22" stop-color="#ffbc55" stop-opacity=".55"/>
          <stop offset="1" stop-color="#ff8c42" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g class="call" opacity="0">
        <circle cx="1329" cy="649" r="114" fill="url(#halo)" opacity=".48"/>
        <ellipse cx="1320" cy="710" rx="130" ry="10" fill="url(#halo)" opacity=".69"/>
        <circle cx="1259" cy="605" r="33" fill="url(#halo)" opacity=".23"/>
        <ellipse cx="1122" cy="532" rx="9" ry="21" transform="rotate(41 1122 532)" fill="url(#halo)" opacity=".87"/>
      </g>
      <g class="reply" opacity="0">
        <circle cx="1369" cy="440" r="47" fill="url(#halo)" />
        <circle cx="1369" cy="440" r="3" fill="#fffce9"/>
        <path d="M1338 440H1400M1369 424V456" stroke="#fffbe2" stroke-width="1.4" opacity=".68" />
        <ellipse cx="1369" cy="498" rx="123" ry="25" fill="url(#halo)" opacity=".58"/>
        <ellipse cx="1142" cy="487" rx="14" ry="24" fill="url(#halo)" opacity=".56"/>
      </g>
      <path class="causeway" d="M1374 504L1387 510Q1374 513 1429 518Q1390 527 1446 535Q1474 541 1426 548" pathLength="100" fill="none" stroke="#ffcf8e" stroke-width="2.5" opacity="0"/>
    </svg>
  </div>`
