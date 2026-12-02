import {
  Activity, AppWindow, Box, Cloud, Cog, Container, Database, DatabaseZap, Globe, HardDrive, Inbox, KeyRound, Radio,
  Router, Search, Server, ShieldCheck, Signpost, Smartphone, Split, Square, SquareFunction, User, Zap,
  Layers, Network, MapPin, Boxes, FolderTree, Scaling, Grid2x2, Vault, FileBadge, FileKey, Braces, Component, Puzzle, SquareCode,
  Table2, FileText, Shapes, ListOrdered, Parentheses, Brackets, Package, Bell, CircleDot, Webhook,
  Play, Flag, RectangleHorizontal, GitBranch, Repeat, ArrowLeftRight, CornerDownRight, Variable, Columns3, SquareStack, Hash, GitFork, Circle,
  PersonStanding, Target, SquareDashed,
  CirclePlay, CircleStop, Timer, Mail, ClipboardList, Layers2, X, Plus, Rows3, Archive, Users, Disc3, Warehouse, Waypoints, EthernetPort, Laptop, Earth, Wifi, Lock, Briefcase, ServerCog,
} from 'lucide';

type IconNode = [string, Record<string, string | number>][];

const ICONS: Record<string, IconNode> = {
  Activity, AppWindow, Box, Cloud, Cog, Container, Database, DatabaseZap, Globe, HardDrive, Inbox, KeyRound, Radio,
  Router, Search, Server, ShieldCheck, Signpost, Smartphone, Split, Square, SquareFunction, User, Zap,
  Layers, Network, MapPin, Boxes, FolderTree, Scaling, Grid2x2, Vault, FileBadge, FileKey, Braces, Component, Puzzle, SquareCode,
  Table2, FileText, Shapes, ListOrdered, Parentheses, Brackets, Package, Bell, CircleDot, Webhook,
  Play, Flag, RectangleHorizontal, GitBranch, Repeat, ArrowLeftRight, CornerDownRight, Variable, Columns3, SquareStack, Hash, GitFork, Circle,
  PersonStanding, Target, SquareDashed,
  CirclePlay, CircleStop, Timer, Mail, ClipboardList, Layers2, X, Plus, Rows3, Archive, Users, Disc3, Warehouse, Waypoints, EthernetPort, Laptop, Earth, Wifi, Lock, Briefcase, ServerCog,
} as unknown as Record<string, IconNode>;

const esc = (v: string | number) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** Inline SVG for a lucide icon, positioned at (x, y) with the given size. */
export function iconSvg(name: string, x: number, y: number, size: number, color: string, strokeWidth = 2): string {
  const node = ICONS[name] ?? ICONS.Square;
  const inner = node
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${esc(v)}"`).join(' ')}/>`)
    .join('');
  const s = size / 24;
  return `<g transform="translate(${x},${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
}

export const GROUP_ICONS: Record<string, string> = {
  region: 'MapPin', vpc: 'Network', zone: 'Grid2x2', subnet: 'Layers', cluster: 'Boxes', namespace: 'FolderTree', asg: 'Scaling', system: 'SquareDashed', pool: 'Briefcase', lane: 'Rows3', host: 'ServerCog', group: 'Square',
};
