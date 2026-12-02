// Extracted once (2026-12-02) from design/terpbook-hifi-mockup.html + the design system Icons group (team, undo); 'minus' drawn to match plus.
// 24 px frame, stroke 1.75, round caps/joins; `fill: true` = filled with the icon colour.

export type IconEl =
  | { t: 'path'; d: string; fill?: boolean }
  | { t: 'circle'; cx: number; cy: number; r: number; fill?: boolean }
  | { t: 'rect'; x: number; y: number; width: number; height: number; rx?: number };

export const ICONS = {
  'alert': [{t:'path',d:'M12 7v6'},{t:'circle',cx:12,cy:16.8,r:0.6,fill:true},{t:'circle',cx:12,cy:12,r:9}],
  'arrow-r': [{t:'path',d:'M5 12h14M13.5 6.5L19 12l-5.5 5.5'}],
  'bang': [{t:'path',d:'M12 5v9'},{t:'circle',cx:12,cy:18.5,r:0.8,fill:true}],
  'bell': [{t:'path',d:'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z'},{t:'path',d:'M10 20.5h4'}],
  'book': [{t:'path',d:'M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z'},{t:'path',d:'M5 17a3 3 0 0 1 3-3h9.5M9 8.5h5'}],
  'building': [{t:'rect',x:5,y:3.5,width:14,height:17,rx:1.5},{t:'path',d:'M9 8h2M13 8h2M9 12h2M13 12h2M10.5 20.5v-4h3v4'}],
  'calendar': [{t:'rect',x:3.5,y:5,width:17,height:15.5,rx:3},{t:'path',d:'M3.5 10h17M8 3v4M16 3v4'}],
  'car': [{t:'path',d:'M5 16.5V12l2-5h10l2 5v4.5'},{t:'rect',x:3.5,y:12,width:17,height:5,rx:1.5},{t:'circle',cx:7.5,cy:19,r:1.3},{t:'circle',cx:16.5,cy:19,r:1.3}],
  'check': [{t:'path',d:'M5 12.5l4.5 4.5L19 7.5'}],
  'chev-d': [{t:'path',d:'M6 9.5l6 6 6-6'}],
  'chev-l': [{t:'path',d:'M14.5 6l-6 6 6 6'}],
  'chev-r': [{t:'path',d:'M9.5 6l6 6-6 6'}],
  'clock': [{t:'circle',cx:12,cy:12,r:8.5},{t:'path',d:'M12 7.5V12l3 2'}],
  'cloud': [{t:'path',d:'M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.6 4.2 4.2 0 0 1 17.5 18z'},{t:'path',d:'M12 16v-5M9.5 13.5L12 11l2.5 2.5'}],
  'copy': [{t:'rect',x:8,y:8,width:12,height:12,rx:2.5},{t:'path',d:'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2'}],
  'dollar': [{t:'path',d:'M16.5 7.5c-.8-1.2-2.4-2-4.3-2-2.5 0-4.2 1.3-4.2 3.1 0 4.4 8.6 2.4 8.6 6.9 0 1.9-1.9 3.3-4.5 3.3-1.9 0-3.6-.9-4.4-2.3M12 3v2.5M12 18.8v2.2'}],
  'download': [{t:'path',d:'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14'}],
  'half': [{t:'circle',cx:12,cy:12,r:8},{t:'path',d:'M12 4a8 8 0 0 1 0 16z',fill:true}],
  'hand': [{t:'path',d:'M7.5 11V6.5a1.5 1.5 0 0 1 3 0V11M10.5 10V5a1.5 1.5 0 0 1 3 0v5M13.5 10.5V6.5a1.5 1.5 0 0 1 3 0V14c0 3.6-2.4 6.5-6 6.5-2.4 0-3.9-1.2-5-3l-2-3.6a1.5 1.5 0 0 1 2.6-1.5L7.5 14'}],
  'info': [{t:'circle',cx:12,cy:12,r:9},{t:'path',d:'M12 11v5.5'},{t:'circle',cx:12,cy:7.8,r:0.6,fill:true}],
  'invoices': [{t:'path',d:'M6 3h12v18l-3-2-3 2-3-2-3 2z'},{t:'path',d:'M9 8h6M9 12h6M9 16h3'}],
  'jobs': [{t:'rect',x:3,y:7,width:18,height:13,rx:2.5},{t:'path',d:'M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18'}],
  'key': [{t:'circle',cx:8,cy:15,r:4},{t:'path',d:'M11 12l8-8M16 7l2.5 2.5M14 9l2 2'}],
  'lock': [{t:'rect',x:5,y:10.5,width:14,height:10,rx:2.5},{t:'path',d:'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'}],
  'mail': [{t:'rect',x:3,y:5.5,width:18,height:13,rx:2.5},{t:'path',d:'M4 7l8 6 8-6'}],
  'moon': [{t:'path',d:'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'}],
  'minus': [{t:'path',d:'M5 12h14'}],
  'more': [{t:'circle',cx:5.5,cy:12,r:1.3},{t:'circle',cx:12,cy:12,r:1.3},{t:'circle',cx:18.5,cy:12,r:1.3}],
  'neq': [{t:'path',d:'M5 9.5h14M5 14.5h14M15 5L9 19'}],
  'noshow': [{t:'circle',cx:12,cy:12,r:8},{t:'path',d:'M6.5 17.5l11-11'}],
  'note': [{t:'path',d:'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V16.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5z'},{t:'path',d:'M8 9h8M8 12.5h5'}],
  'palette': [{t:'path',d:'M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 1.8-1 1.3-2-.6-1.2.2-2.5 1.6-2.5H17a3.5 3.5 0 0 0 3.5-3.5c0-5-3.8-9-8.5-9z'},{t:'circle',cx:7.5,cy:11.5,r:1.1},{t:'circle',cx:10.5,cy:7.5,r:1.1},{t:'circle',cx:15,cy:8,r:1.1}],
  'pencil': [{t:'path',d:'M4 20h4L19 9l-4-4L4 16z'},{t:'path',d:'M13.5 6.5l4 4'}],
  'percent': [{t:'path',d:'M18 6L6 18'},{t:'circle',cx:7.5,cy:7.5,r:2.2},{t:'circle',cx:16.5,cy:16.5,r:2.2}],
  'pin': [{t:'path',d:'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z'},{t:'circle',cx:12,cy:10,r:2.3}],
  'plus': [{t:'path',d:'M12 5v14M5 12h14'}],
  'portal': [{t:'rect',x:3.5,y:7.5,width:11,height:11,rx:2},{t:'path',d:'M8.5 7.5V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-4'}],
  'refresh': [{t:'path',d:'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4'}],
  'reports': [{t:'path',d:'M4 20h16'},{t:'rect',x:5.5,y:11,width:3,height:6,rx:1},{t:'rect',x:10.5,y:6,width:3,height:11,rx:1},{t:'rect',x:15.5,y:9,width:3,height:8,rx:1}],
  'search': [{t:'circle',cx:11,cy:11,r:6.5},{t:'path',d:'M16 16l4 4'}],
  'send': [{t:'path',d:'M5 12h13M13 6l6 6-6 6'}],
  'share': [{t:'path',d:'M12 15V4M8 7.5L12 3.5l4 4'},{t:'path',d:'M6 11H5.5A1.5 1.5 0 0 0 4 12.5v6A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H18'}],
  'shield': [{t:'path',d:'M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z'},{t:'path',d:'M9 12l2 2 4-4'}],
  'sliders': [{t:'path',d:'M4 7h10M18 7h2M4 17h4M12 17h8'},{t:'circle',cx:16,cy:7,r:2},{t:'circle',cx:10,cy:17,r:2}],
  'team': [{t:'circle',cx:9,cy:9,r:3.2},{t:'circle',cx:16.5,cy:10,r:2.6},{t:'path',d:'M3.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5M15 14.2c2.6-.3 4.8 1.4 5.5 4.3'}],
  'today': [{t:'rect',x:3.5,y:5,width:17,height:15.5,rx:3},{t:'path',d:'M3.5 10h17M8 3v4M16 3v4'},{t:'path',d:'M9 15l2 2 4-4'}],
  'trash': [{t:'path',d:'M4.5 7h15M10 4h4M6.5 7l1 13h9l1-13M10 11v6M14 11v6'}],
  'undo': [{t:'path',d:'M9 7L4.5 11.5 9 16'},{t:'path',d:'M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-2'}],
  'user': [{t:'circle',cx:12,cy:8.5,r:3.8},{t:'path',d:'M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6'}],
  'x': [{t:'path',d:'M6 6l12 12M18 6L6 18'}],
  'xdollar': [{t:'path',d:'M4 6l7 7M11 6l-7 7'},{t:'path',d:'M19 6.5c-.6-.9-1.6-1.4-2.7-1.4-1.6 0-2.8.9-2.8 2.2 0 3 5.8 1.8 5.8 4.9 0 1.3-1.3 2.3-3 2.3-1.2 0-2.3-.6-2.9-1.5M16.3 3.5v2M16.3 14.5v2'}],
} as const satisfies Record<string, readonly IconEl[]>;

export type IconName = keyof typeof ICONS;
