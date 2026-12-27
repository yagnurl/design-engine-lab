export interface Note {
  app: keyof typeof ICONS
  title: string
  body: string
  time: string
}

const glyph = (path: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`

/** Drawn for this piece; only the idea of each app is borrowed. */
export const ICONS = {
  mail: ['#4aa8ff', '#1668e0', glyph('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m4 8 8 6 8-6"/>')],
  time: ['#8d7bff', '#4b39c9', glyph('<path d="M7 4h10M7 20h10M8 4c0 5 8 6 8 8s-8 3-8 8M16 4c0 5-8 6-8 8s8 3 8 8"/>')],
  photos: ['#ffb14a', '#f0486b', glyph('<circle cx="8.5" cy="9" r="1.6"/><path d="m4 18 6-6 4 4 3-3 3 3"/>')],
  calendar: ['#ff6b5e', '#d92d3a', glyph('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>')],
  health: ['#ff6f9f', '#e0245e', glyph('<path d="M12 19s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 1.8C19 14.6 12 19 12 19Z"/>')],
  messages: ['#6ee07a', '#18a83f', glyph('<path d="M12 5c4.4 0 8 2.7 8 6s-3.6 6-8 6c-.8 0-1.6-.1-2.4-.3L5 19l1.3-3.2C4.9 14.700 4 12.900 4 11c0-3.3 3.6-6 8-6Z"/>')],
  update: ['#a7abb3', '#5d626c', glyph('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>')],
} as const

/** In the order they arrive; the last one ends up on top. */
export const INBOX: Note[] = [
  { app: 'calendar', title: 'Calendar', body: 'Dentist, tomorrow at 09:00', time: '2h ago' },
  { app: 'photos', title: 'Photos', body: 'You have a new memory', time: '1h ago' },
  { app: 'mail', title: 'Mail', body: 'Your storage is almost full', time: '34m ago' },
  { app: 'health', title: 'Health', body: 'Time to stand up', time: '12m ago' },
  { app: 'time', title: 'Screen Time', body: 'Your screen time was up 31% last week', time: '3m ago' },
  { app: 'messages', title: 'Mom', body: 'Call me when you see this', time: 'now' },
]

/** It will not leave; each failed try changes what it says. */
export const UPDATES = [
  'An update is ready to install',
  'Still ready to install',
  'Update tonight? You always say later',
  'No rush. I will wait',
]
