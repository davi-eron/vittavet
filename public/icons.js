const paths = {
  house: '<path d="M3 10.2 12 3l9 7.2v9a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 19.2Z"/><circle cx="9" cy="12" r=".85"/><circle cx="12" cy="10.5" r=".85"/><circle cx="15" cy="12" r=".85"/><path d="M9.3 16.4c0-.9 1.6-2.4 2.7-2.4s2.7 1.5 2.7 2.4c0 1.1-1.2 1.3-2 .9a1.7 1.7 0 0 0-1.4 0c-.8.4-2 .2-2-.9Z"/>',
  paw: '<ellipse cx="5.2" cy="9" rx="2" ry="2.8" transform="rotate(-22 5.2 9)"/><ellipse cx="10" cy="5.8" rx="2" ry="2.8"/><ellipse cx="15.2" cy="5.8" rx="2" ry="2.8"/><ellipse cx="19.5" cy="9.4" rx="2" ry="2.8" transform="rotate(22 19.5 9.4)"/><path d="M6 17.7c0-2 4.1-6.4 6.4-6.4s6.4 4.4 6.4 6.4c0 2.6-2.4 3.1-4 2.3a5 5 0 0 0-4.8 0c-1.6.8-4 .3-4-2.3Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4m-7 8h2m3 0h2"/>',
  box: '<path d="m12 3 9 5v8l-9 5-9-5V8l9-5Zm0 10 9-5m-9 5L3 8m9 5v8M7.7 5.5l9 5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m5 9v-2a4 4 0 0 0-3-3.9"/>',
  chat: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-3.4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11.5h8"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  exit: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m4-13 5 5-5 5m-5-5h10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  heart: '<path d="M20.4 5.6a5 5 0 0 0-7.1 0L12 6.9l-1.3-1.3a5 5 0 0 0-7.1 7.1L12 21l8.4-8.3a5 5 0 0 0 0-7.1Z"/>',
  search: '<circle cx="10.8" cy="10.8" r="5.8"/><path d="m15 15 4 4"/>',
  alert: '<path d="M12 9v4m0 3h.01M10.3 4.8 3.2 18a1.4 1.4 0 0 0 1.2 2h15.2a1.4 1.4 0 0 0 1.2-2L13.7 4.8a1.9 1.9 0 0 0-3.4 0Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
};

export const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
