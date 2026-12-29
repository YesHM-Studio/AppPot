const P = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></>,
  home: <path d="M4 11.2 12 4l8 7.2V20h-5.5v-5h-5v5H4z" />,
  list: <><rect x="4" y="4" width="7" height="7" rx="1.6" /><rect x="13" y="4" width="7" height="7" rx="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" /><rect x="13" y="13" width="7" height="7" rx="1.6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  chat: <path d="M4 5.5h16v11H11l-4.5 3.5v-3.5H4z" />,
  user: <><circle cx="12" cy="8.2" r="3.7" /><path d="M4.8 20c.9-3.7 3.7-5.6 7.2-5.6s6.300 1.900 7.200 5.600" /></>,
  heart: <path d="M12 20s-7.500-4.600-7.500-10.200A4.200 4.200 0 0 1 12 7.300a4.200 4.200 0 0 1 7.500 2.5C19.500 15.400 12 20 12 20z" />,
  web: <><rect x="3.500" y="5" width="17" height="14" rx="2.5" /><path d="M3.500 9.500h17M6.800 7.300h.01M9.300 7.300h.01" /></>,
  app: <><rect x="7" y="3" width="10" height="18" rx="2.600" /><path d="M11 18h2" /></>,
  etc: <><path d="M5 4.500h14v15H5z" /><path d="M8.500 9h7M8.500 12.5h7M8.500 16h4" /></>,
  cart: <><path d="M3.500 5h2.300l2 10.500h9.700l2-7.500H7" /><circle cx="9.500" cy="19" r="1.300" /><circle cx="16.500" cy="19" r="1.300" /></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.500" rx="2.5" /><path d="M4 10h16M8.500 3.500v4M15.5 3.500v4" /></>,
  people: <><circle cx="9" cy="9" r="3" /><path d="M3.500 19c.6-3 2.8-4.600 5.5-4.600s4.900 1.600 5.5 4.600" /><path d="M15.5 6.300a3 3 0 0 1 0 5.5M17.300 14.900c1.700.6 2.8 2 3.200 4.100" /></>,
  work: <><rect x="3.500" y="7.500" width="17" height="12" rx="2.300" /><path d="M9 7.500V5h6v2.5M3.500 12.5h17" /></>,
  play: <><rect x="3.500" y="5" width="17" height="14" rx="2.5" /><path d="m10.300 9.300 4.700 2.700-4.700 2.700z" /></>,
  book: <path d="M12 6.500C10 5 7 4.700 4 5v13c3-.3 6 0 8 1.500 2-1.500 5-1.800 8-1.500V5c-3-.3-6 0-8 1.500zm0 0v13" />,
  pin: <><path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z" /><circle cx="12" cy="10" r="2.300" /></>,
  game: <><rect x="3" y="7.500" width="18" height="10" rx="5" /><path d="M8 10.700v3.600M6.200 12.5h3.600M15.5 11.300h.01M17.500 13.700h.01" /></>,
  more: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />,
  check: <path d="m5 12.5 4.500 4.500L19 7.500" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  left: <path d="m14.500 5.5-6.500 6.500 6.500 6.500" />,
  right: <path d="m9.500 5.5 6.500 6.500-6.500 6.500" />,
  clip: <path d="m19.500 11.500-7.700 7.700a4.700 4.700 0 0 1-6.700-6.700l8.200-8.200a3.200 3.200 0 0 1 4.500 4.500l-8.100 8.100a1.600 1.600 0 0 1-2.300-2.300l7.200-7.200" />,
  send: <path d="M12 19.500v-15M5.5 11 12 4.500l6.500 6.500" />,
  camera: <><path d="M4 7.500h3.500L9 5h6l1.500 2.5H20V19H4z" /><circle cx="12" cy="13" r="3.400" /></>,
  eye: <><path d="M2.5 12C5 7.8 8.3 5.7 12 5.7s7 2.1 9.5 6.3c-2.5 4.2-5.8 6.3-9.5 6.3S5 16.2 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  link: <path d="M14 5h5v5M19 5l-8 8M10 6H5v13h13v-5" />,
  flag: <path d="M6 21V4h11.500l-2.300 4 2.300 4H6" />,
  shield: <><path d="M12 3.500 5 6v5.5c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6z" /><path d="m9 12 2.200 2.200L15.300 10" /></>,
};
export default function Icon({ n, s = 22, fill }) {
  return <svg className="ic" width={s} height={s} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
}
export const CAT_ICON = { '쇼핑·판매': 'cart', '예약·매장': 'calendar', '커뮤니티': 'people', '업무·관리': 'work', '콘텐츠·미디어': 'play', '교육': 'book', '생활·지역': 'pin', '게임·취미': 'game', '기타': 'more' };
export const CATEGORIES = Object.keys(CAT_ICON);
