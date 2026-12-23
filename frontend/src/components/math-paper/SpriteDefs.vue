<template>
  <!-- 预定义高对比度、圆润风格的参数化矢量图标库，零外链依赖 -->
  <svg width="0" height="0" class="absolute overflow-hidden pointer-events-none" aria-hidden="true">
    <defs>
      <symbol id="mp-icon-apple" viewBox="0 0 40 40">
        <path d="M20 9 C22 4, 27 4, 28 8 C25 10, 22 10, 20 9Z" fill="#22C55E" />
        <path d="M20 11 L20 6" stroke="#78350F" stroke-width="2.5" stroke-linecap="round" />
        <path d="M20 13 C14 10, 7 14, 8 23 C9 31, 15 35, 20 33 C25 35, 31 31, 32 23 C33 14, 26 10, 20 13Z" fill="#EF4444" stroke="#B91C1C" stroke-width="1.8" />
        <ellipse cx="14" cy="19" rx="3" ry="5" fill="#FCA5A5" opacity="0.6" transform="rotate(-15 14 19)" />
      </symbol>

      <symbol id="mp-icon-peach" viewBox="0 0 40 40">
        <path d="M20 9 C24 4, 29 5, 29 9 C25 11, 22 10, 20 9Z" fill="#22C55E" />
        <path d="M20 12 C12 10, 7 18, 9 26 C11 32, 18 35, 20 36 C22 35, 29 32, 31 26 C33 18, 28 10, 20 12Z" fill="#FB7185" stroke="#E11D48" stroke-width="1.8" />
        <path d="M20 12 C21 19, 19 28, 20 36" stroke="#F43F5E" stroke-width="1.2" opacity="0.5" fill="none" />
        <ellipse cx="14" cy="20" rx="2.5" ry="4" fill="#FFE4E6" opacity="0.7" />
      </symbol>

      <symbol id="mp-icon-duck" viewBox="0 0 40 40">
        <ellipse cx="20" cy="26" rx="12" ry="8" fill="#FDE047" stroke="#CA8A04" stroke-width="1.8" />
        <circle cx="24" cy="15" r="7" fill="#FEF08A" stroke="#CA8A04" stroke-width="1.8" />
        <circle cx="26" cy="13.5" r="1.4" fill="#1C1917" />
        <path d="M30 15 L36 16.5 L30 18.5 Z" fill="#F97316" stroke="#C2410C" stroke-width="1" />
        <path d="M13 24 C17 20, 23 22, 24 27" fill="none" stroke="#EAB308" stroke-width="2" stroke-linecap="round" />
      </symbol>

      <symbol id="mp-icon-pencil" viewBox="0 0 40 40">
        <g transform="rotate(-35 20 20)">
          <rect x="7" y="15" width="21" height="10" rx="2" fill="#FBBF24" stroke="#B45309" stroke-width="1.6" />
          <rect x="4" y="15" width="5" height="10" rx="2" fill="#F472B6" stroke="#BE185D" stroke-width="1.4" />
          <polygon points="28,15 36,20 28,25" fill="#FDE68A" stroke="#B45309" stroke-width="1.5" />
          <polygon points="33,18.2 36,20 33,21.8" fill="#1E293B" />
        </g>
      </symbol>

      <symbol id="mp-icon-star" viewBox="0 0 40 40">
        <polygon
          points="20,4 24.8,14 35.8,15.5 27.8,23.2 29.8,34 20,28.8 10.2,34 12.2,23.2 4.2,15.5 15.2,14"
          fill="#FACC15"
          stroke="#CA8A04"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </symbol>

      <symbol id="mp-icon-ball" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="14" fill="#FB923C" stroke="#C2410C" stroke-width="2" />
        <path d="M6 20 H34 M20 6 V34 M10 10 C15 16, 15 24, 10 30 M30 10 C25 16, 25 24, 30 30" fill="none" stroke="#9A3412" stroke-width="1.6" />
      </symbol>

      <symbol id="mp-icon-circle" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="13" fill="#38BDF8" stroke="#0284C7" stroke-width="2.5" />
        <circle cx="15" cy="15" r="3" fill="#E0F2FE" opacity="0.8" />
      </symbol>

      <symbol id="mp-icon-triangle" viewBox="0 0 40 40">
        <polygon points="20,6 35,33 5,33" fill="#34D399" stroke="#059669" stroke-width="2.5" stroke-linejoin="round" />
      </symbol>

      <symbol id="mp-icon-cube" viewBox="0 0 40 40">
        <polygon points="20,6 34,13 20,20 6,13" fill="#93C5FD" stroke="#1D4ED8" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="6,13 20,20 20,35 6,28" fill="#60A5FA" stroke="#1D4ED8" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="34,13 34,28 20,35 20,20" fill="#3B82F6" stroke="#1D4ED8" stroke-width="1.5" stroke-linejoin="round" />
      </symbol>

      <symbol id="mp-icon-cuboid" viewBox="0 0 40 40">
        <polygon points="15,8 36,12 25,19 4,15" fill="#FCD34D" stroke="#B45309" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="4,15 25,19 25,33 4,29" fill="#FBBF24" stroke="#B45309" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="36,12 36,26 25,33 25,19" fill="#D97706" stroke="#92400E" stroke-width="1.5" stroke-linejoin="round" />
      </symbol>

      <symbol id="mp-icon-cylinder" viewBox="0 0 40 40">
        <path d="M10 11 V29 A10 5 0 0 0 30 29 V11 Z" fill="#A78BFA" stroke="#6D28D9" stroke-width="1.6" />
        <ellipse cx="20" cy="11" rx="10" ry="5" fill="#DDD6FE" stroke="#6D28D9" stroke-width="1.6" />
      </symbol>
    </defs>
  </svg>
</template>
