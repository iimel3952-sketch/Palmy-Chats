import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as SQLite from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

/* Palmy Chats — real features, no fake anything.
   - Everything lives in a real SQLite database on the phone (palmy-chats.db):
     people, messages, labels, views, platform setup, reminders, alerts.
     Close the app, reopen it: your data is still there.
   - Search runs real SQL across names, messages and labels.
   - Pin / labels / views are saved in SQLite and filter the inbox for real.
   - Notifications are real local notifications (expo-notifications):
     follow-up reminders you schedule fire on the phone. No fake push server.
   - Share / import is real: export your whole database as JSON through the
     iOS share sheet or clipboard; import a JSON file or pasted JSON back in.
   - Platform connect is honest, official routes only. No fake logins, no
     passwords collected, no tokens stored in the app. Each card links to the
     platform's official developer docs and tracks your real setup steps. */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

type Platform = 'WhatsApp' | 'Instagram' | 'Messenger' | 'Discord' | 'Google Chat' | 'Google Messages'
  | 'Google Voice' | 'LINE' | 'LinkedIn' | 'Signal' | 'Slack' | 'Telegram' | 'Tumblr' | 'X'
  | 'Viber' | 'Snapchat' | 'WeChat' | 'ChatGPT' | 'Dots' | 'Grok' | 'GroupMe' | 'Reddit'
  | 'iMessage' | 'Threads' | 'TikTok' | 'Microsoft Teams';
type Tab = 'Inbox' | 'Accounts' | 'Search' | 'Views' | 'More';

type Message = { id: string; personId: string; platform: Platform; text: string; mine: boolean; read: boolean; at: number };
type Person = { id: string; name: string; platforms: Platform[]; labels: string[]; pinned: boolean; archived: boolean; createdAt: number; messages: Message[] };
type ViewDef = { id: string; name: string; filterType: 'all' | 'pinned' | 'unread' | 'label' | 'platform'; filter: string; icon: string; color: string };
type Space = { id: string; name: string; icon: string; color: string };
type AccountInstance = { id: string; platform: Platform; label: string; spaceId: string };
type Reminder = { id: string; personId: string; personName: string; fireAt: number; notificationId: string | null };
type Draft = { personId: string; personName: string; platform: Platform; text: string; updatedAt: number };
type SearchCategory = 'All' | 'Images' | 'Videos' | 'Links' | 'Files' | 'Drafts' | 'Audio' | 'Recent';
type AlertRow = { id: string; text: string; at: number; read: boolean };
type Setup = { platform: Platform; identifier: string; steps: Record<string, boolean> };

type PlatformInfo = { name: Platform; color: string; icon: string; route: string; note: string; docs: string; idLabel: string; steps: string[] };
const mk = (name: Platform, color: string, icon: string, route: string, note: string, docs: string, idLabel: string): PlatformInfo => ({
  name, color, icon, route, note, docs, idLabel,
  steps: [`Open / create your ${name} account`, `Use the official route: ${route}`, 'Any token stays on your server — never in this app', 'Save the account name below, add it to a Space, then log chats'],
});
/* Photo-2 "Connect / Add Account" grid — every app Ji named, plus Threads,
   TikTok and Teams. Original Palmy icons (initials in brand colors), no
   copied logos. Routes stay honest: business / bot / API / manual only. */
const PLATFORMS: PlatformInfo[] = [
  mk('WhatsApp', '#25d366', 'WA', 'Business number only', 'Official WhatsApp Cloud API needs a registered WhatsApp Business number on a verified Meta business. Personal WhatsApp has no official API — no fake login here, ever.', 'https://developers.facebook.com/docs/whatsapp/cloud-api', 'Business phone number (not a token)'),
  mk('Instagram', '#e1306c', 'IG', 'Business / creator only', 'Meta messaging APIs cover Instagram business and creator accounts linked to a Facebook Page — not a personal inbox.', 'https://developers.facebook.com/docs/instagram-platform', 'Instagram business username'),
  mk('Messenger', '#0084ff', 'M', 'Facebook Page only', 'Connects a Facebook Page inbox through the Messenger Platform, not your personal Messenger account.', 'https://developers.facebook.com/docs/messenger-platform', 'Facebook Page name / ID'),
  mk('Discord', '#5865f2', 'D', 'Bot / server only', 'Discord officially connects bots to servers you manage. Personal DMs cannot be connected; self-bots break Discord rules.', 'https://discord.com/developers/docs/intro', 'Discord server name'),
  mk('Google Chat', '#00ac47', 'GC', 'Workspace app / bot', 'Google Chat apps connect to a Google Workspace space through the official Chat API — not a personal Gmail inbox.', 'https://developers.google.com/workspace/chat', 'Workspace / space name'),
  mk('Google Messages', '#1a73e8', 'GM', 'Manual log only', 'Google Messages (RCS/SMS) has no third-party inbox API. Log important threads here by hand — that is the honest route.', 'https://support.google.com/messages', 'Phone number (label only)'),
  mk('Google Voice', '#f9ab00', 'GV', 'Manual log only', 'Google Voice has no public messaging API for apps like this. Save the number here and log threads manually.', 'https://voice.google.com', 'Google Voice number (label only)'),
  mk('LINE', '#06c755', 'L', 'Official Account / bot', 'LINE Messaging API connects a LINE Official Account, not your personal LINE chats.', 'https://developers.line.biz/en/docs/messaging-api/', 'LINE Official Account ID'),
  mk('LinkedIn', '#0a66c2', 'in', 'Manual log / partner API', 'LinkedIn messaging APIs are partner-only. Save your profile name here and log important threads manually.', 'https://learn.microsoft.com/en-us/linkedin/', 'LinkedIn profile / Page name'),
  mk('Signal', '#3a76f0', 'S', 'Manual log only', 'Signal has no official API for other apps and personal chats stay end-to-end encrypted in Signal. Manual log only.', 'https://signal.org', 'Signal username / number (label only)'),
  mk('Slack', '#611f69', 'Sl', 'Workspace bot / app', 'Slack apps connect to a workspace you admin through the official Slack API — not personal DMs in other workspaces.', 'https://api.slack.com/messaging', 'Slack workspace name'),
  mk('Telegram', '#229ed9', 'T', 'Bot only', 'Telegram bots can message people who start the bot. Your personal Telegram chats stay in Telegram — no official personal-inbox API.', 'https://core.telegram.org/bots', 'Bot username (e.g. @yourbot)'),
  mk('Tumblr', '#36465d', 'Tu', 'API / manual log', 'Tumblr API covers blogs and posts; ask/message access is limited, so threads are logged manually here.', 'https://www.tumblr.com/docs/en/api/v2', 'Tumblr blog name'),
  mk('X', '#e7e9ea', 'X', 'API (paid tiers) / manual', 'X API direct-message access needs a developer account and paid tier. Save your handle and log threads until then.', 'https://developer.x.com/en/docs', 'X handle (@name)'),
  mk('Viber', '#7360f2', 'V', 'Bot / public account', 'Viber connects bots and public accounts through its official API, not personal chats.', 'https://developers.viber.com/docs/api/rest-bot-api/', 'Viber bot / public account name'),
  mk('Snapchat', '#b8a600', 'Sn', 'Manual log only', 'Snapchat has no messaging API for other apps. Save your username and log important threads manually.', 'https://developers.snap.com', 'Snapchat username'),
  mk('WeChat', '#07c160', 'Wc', 'Official Account only', 'WeChat connects Official Accounts / mini programs through Tencent APIs, not personal WeChat chats.', 'https://developers.weixin.qq.com/doc/offiaccount/en/Getting_Started/Overview.html', 'WeChat Official Account ID'),
  mk('ChatGPT', '#10a37f', 'AI', 'API key on your server', 'ChatGPT chats are not an inbox API. With an OpenAI API key on your own server you can log AI threads here; no key is stored in this app.', 'https://platform.openai.com/docs', 'Account email (label only)'),
  mk('Dots', '#ff7a59', 'Do', 'Manual log only', 'Dots has no public messaging API for apps like this yet. Save the account name and log threads manually.', 'https://openai.com', 'Dots account name'),
  mk('Grok', '#9aa0a6', 'G', 'API key on your server', 'Grok is an xAI API, not a personal inbox. A server-side xAI key can log AI threads here; no key in this app.', 'https://docs.x.ai', 'Account email (label only)'),
  mk('GroupMe', '#00aff0', 'Gr', 'Bot / API', 'GroupMe bots post to groups you add them to through the official API.', 'https://dev.groupme.com', 'GroupMe group name'),
  mk('Reddit', '#ff4500', 'R', 'API / manual log', 'Reddit API covers your account with OAuth on a server. Save your username; chat threads log manually until connected.', 'https://www.reddit.com/dev/api', 'Reddit username (u/name)'),
  mk('iMessage', '#34c759', 'iM', 'Manual log only', 'Apple has no iMessage API for other apps. Log important threads here by hand — that is the honest route.', 'https://developer.apple.com/messages/', 'Your Apple ID email (label only)'),
  mk('Threads', '#c9c9d6', 'Th', 'API / manual log', 'Threads API covers profiles and posts; DMs run through Instagram business messaging. Log threads manually until connected.', 'https://developers.facebook.com/docs/threads', 'Threads username'),
  mk('TikTok', '#fe2c55', 'Tk', 'Manual log only', 'TikTok has no DM API for other apps. Save your username and log important threads manually.', 'https://developers.tiktok.com', 'TikTok username (@name)'),
  mk('Microsoft Teams', '#6264a7', 'Tm', 'Bot / app in a team', 'Teams apps and bots connect to a team/tenant you admin through Microsoft Graph — not personal chats.', 'https://learn.microsoft.com/en-us/microsoftteams/platform/', 'Teams team / tenant name'),
];
const VIEW_ICONS = ['★', '●', '◆', '♥', '⚑', '✦', '⬢', '☰'];
const BLUE = '#0a84ff';
const VIEW_COLORS = ['#0a84ff', '#2563eb', '#0ea5e9', '#00a3a3', '#25a244', '#f59e0b', '#e5484d', '#64748b'];
const PURPLES = new Set(['#7c5cff', '#5865f2', '#611f69', '#7360f2', '#6264a7', '#2b2350']);
const uiColor = (c?: string) => (!c || PURPLES.has(c.toLowerCase()) ? BLUE : c);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const avatarColor = (name: string) => VIEW_COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % VIEW_COLORS.length];

const db = SQLite.openDatabaseSync('palmy-chats.db');

function initDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, platforms TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, person_id TEXT NOT NULL, platform TEXT NOT NULL,
      text TEXT NOT NULL, mine INTEGER NOT NULL, is_read INTEGER NOT NULL DEFAULT 1,
      at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_messages_person ON messages(person_id, at);
    CREATE TABLE IF NOT EXISTS labels (
      person_id TEXT NOT NULL, label TEXT NOT NULL,
      PRIMARY KEY (person_id, label));
    CREATE TABLE IF NOT EXISTS views (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, filter_type TEXT NOT NULL, filter TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS platform_setup (
      platform TEXT PRIMARY KEY, identifier TEXT NOT NULL DEFAULT '', steps TEXT NOT NULL DEFAULT '{}');
    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY, person_id TEXT NOT NULL, person_name TEXT NOT NULL,
      fire_at INTEGER NOT NULL, notification_id TEXT);
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY, text TEXT NOT NULL, at INTEGER NOT NULL, is_read INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS spaces (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL DEFAULT '★', color TEXT NOT NULL DEFAULT '#0a84ff');
    CREATE TABLE IF NOT EXISTS drafts (
      person_id TEXT NOT NULL, platform TEXT NOT NULL, text TEXT NOT NULL,
      updated_at INTEGER NOT NULL, PRIMARY KEY (person_id, platform));
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, platform TEXT NOT NULL, label TEXT NOT NULL,
      space_id TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
  `);
  // v2 migrations (photos redesign): custom view icon/color + archive.
  for (const sql of [
    "ALTER TABLE views ADD COLUMN icon TEXT NOT NULL DEFAULT '★'",
    "ALTER TABLE views ADD COLUMN color TEXT NOT NULL DEFAULT '#0a84ff'",
    'ALTER TABLE people ADD COLUMN archived INTEGER NOT NULL DEFAULT 0',
  ]) { try { db.execSync(sql); } catch { /* already migrated */ } }
  try { db.execSync("UPDATE views SET color='#0a84ff' WHERE color='#7c5cff'; UPDATE spaces SET color='#0a84ff' WHERE color IN ('#7c5cff','#e1306c');"); } catch { /* fresh db */ }
  const spaceCount = db.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM spaces');
  if (!spaceCount || spaceCount.c === 0) {
    db.runSync('INSERT INTO spaces (id,name,icon,color) VALUES (?,?,?,?)', 's-personal', 'Personal', '♥', '#0a84ff');
    db.runSync('INSERT INTO spaces (id,name,icon,color) VALUES (?,?,?,?)', 's-business', 'Business', '⚑', '#25a244');
    db.runSync('INSERT INTO spaces (id,name,icon,color) VALUES (?,?,?,?)', 's-trucks', 'Trucks', '★', '#f59e0b');
  }
  const count = db.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM views');
  if (!count || count.c === 0) {
    db.runSync('INSERT INTO views (id,name,filter_type,filter) VALUES (?,?,?,?)', 'v-all', 'All chats', 'all', '');
    db.runSync('INSERT INTO views (id,name,filter_type,filter) VALUES (?,?,?,?)', 'v-pinned', 'Pinned', 'pinned', '');
    db.runSync('INSERT INTO views (id,name,filter_type,filter) VALUES (?,?,?,?)', 'v-unread', 'Unread', 'unread', '');
  }
}

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const colorOf = (p: Platform) => PLATFORMS.find((x) => x.name === p)?.color ?? '#888';
const mediaKind = (text: string): SearchCategory | null => {
  const t = text.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|heic)\b|\[image\]|\[photo\]/.test(t)) return 'Images';
  if (/\.(mp4|mov|webm|mkv)\b|\[video\]|youtube\.com|youtu\.be/.test(t)) return 'Videos';
  if (/\.(mp3|m4a|wav|ogg|aac)\b|\[audio\]|\[voice/.test(t)) return 'Audio';
  if (/\.(pdf|docx?|xlsx?|pptx?|zip|csv|txt)\b|\[file\]/.test(t)) return 'Files';
  if (/https?:\/\/|www\./.test(t)) return 'Links';
  return null;
};
const fmtTime = (at: number) => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

type PersonRow = { id: string; name: string; platforms: string; pinned: number; archived?: number; created_at: number };
type MessageRow = { id: string; person_id: string; platform: string; text: string; mine: number; is_read: number; at: number };

function loadPeople(): Person[] {
  const people = db.getAllSync<PersonRow>('SELECT * FROM people ORDER BY pinned DESC, created_at DESC');
  const messages = db.getAllSync<MessageRow>('SELECT * FROM messages ORDER BY at ASC');
  const labels = db.getAllSync<{ person_id: string; label: string }>('SELECT * FROM labels ORDER BY label ASC');
  return people.map((p) => ({
    id: p.id,
    name: p.name,
    platforms: JSON.parse(p.platforms) as Platform[],
    pinned: p.pinned === 1,
    archived: p.archived === 1,
    createdAt: p.created_at,
    labels: labels.filter((l) => l.person_id === p.id).map((l) => l.label),
    messages: messages
      .filter((m) => m.person_id === p.id)
      .map((m) => ({ id: m.id, personId: m.person_id, platform: m.platform as Platform, text: m.text, mine: m.mine === 1, read: m.is_read === 1, at: m.at })),
  }));
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('Inbox');
  const [people, setPeople] = useState<Person[]>([]);
  const [views, setViews] = useState<ViewDef[]>([]);
  const [setups, setSetups] = useState<Record<string, Setup>>({});
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [activePlatform, setActivePlatform] = useState<Platform>('WhatsApp');
  const [incoming, setIncoming] = useState(false);
  const [draft, setDraft] = useState('');
  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<Platform>('WhatsApp');
  const [query, setQuery] = useState('');
  const [labelDraft, setLabelDraft] = useState('');
  const [viewName, setViewName] = useState('');
  const [activeView, setActiveView] = useState('v-all');
  const [notifStatus, setNotifStatus] = useState<string>('unknown');
  const [pasteImport, setPasteImport] = useState('');
  const [notice, setNotice] = useState('');
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [accounts, setAccounts] = useState<AccountInstance[]>([]);
  const [activeSpace, setActiveSpace] = useState('all');
  const [inboxSegment, setInboxSegment] = useState<'Inbox' | 'Archive' | 'Requests'>('Inbox');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>('WhatsApp');
  const [accountLabel, setAccountLabel] = useState('');
  const [accountSpace, setAccountSpace] = useState('s-personal');
  const [viewIcon, setViewIcon] = useState('★');
  const [viewColor, setViewColor] = useState(BLUE);
  const [spaceName, setSpaceName] = useState('');
  const [searchFilter, setSearchFilter] = useState<'All' | 'Names' | 'Labels' | 'Messages'>('All');
  const [searchPlatform, setSearchPlatform] = useState<'All apps' | Platform>('All apps');
  const [searchCategory, setSearchCategory] = useState<SearchCategory>('All');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [connectQuery, setConnectQuery] = useState('');
  const [inboxMenuOpen, setInboxMenuOpen] = useState(false);
  const [switchSheetOpen, setSwitchSheetOpen] = useState(false);
  const [spacesSheetOpen, setSpacesSheetOpen] = useState(false);

  const reload = useCallback(() => {
    setPeople(loadPeople());
    setViews(db.getAllSync<{ id: string; name: string; filter_type: ViewDef['filterType']; filter: string; icon?: string; color?: string }>(
      'SELECT * FROM views ORDER BY rowid ASC',
    ).map((v) => ({ id: v.id, name: v.name, filterType: v.filter_type, filter: v.filter, icon: v.icon ?? '★', color: uiColor(v.color) })));
    setSpaces(db.getAllSync<Space>('SELECT * FROM spaces ORDER BY rowid ASC'));
    setAccounts(db.getAllSync<{ id: string; platform: string; label: string; space_id: string }>(
      'SELECT * FROM accounts ORDER BY created_at ASC',
    ).map((a) => ({ id: a.id, platform: a.platform as Platform, label: a.label, spaceId: a.space_id })));
    const setupRows = db.getAllSync<{ platform: string; identifier: string; steps: string }>('SELECT * FROM platform_setup');
    const map: Record<string, Setup> = {};
    for (const s of setupRows) map[s.platform] = { platform: s.platform as Platform, identifier: s.identifier, steps: JSON.parse(s.steps) };
    setSetups(map);
    setReminders(db.getAllSync<{ id: string; person_id: string; person_name: string; fire_at: number; notification_id: string | null }>(
      'SELECT * FROM reminders ORDER BY fire_at ASC',
    ).map((r) => ({ id: r.id, personId: r.person_id, personName: r.person_name, fireAt: r.fire_at, notificationId: r.notification_id })));
    try {
      setDrafts(db.getAllSync<{ person_id: string; name: string; platform: string; text: string; updated_at: number }>(
        `SELECT d.person_id, p.name, d.platform, d.text, d.updated_at FROM drafts d
         JOIN people p ON p.id=d.person_id ORDER BY d.updated_at DESC`,
      ).map((d) => ({ personId: d.person_id, personName: d.name, platform: d.platform as Platform, text: d.text, updatedAt: d.updated_at })));
    } catch { setDrafts([]); }
    setAlerts(db.getAllSync<{ id: string; text: string; at: number; is_read: number }>(
      'SELECT * FROM alerts ORDER BY at DESC LIMIT 50',
    ).map((a) => ({ id: a.id, text: a.text, at: a.at, read: a.is_read === 1 })));
  }, []);

  useEffect(() => {
    initDb();
    reload();
    setReady(true);
    Notifications.getPermissionsAsync().then((p) => setNotifStatus(p.status)).catch(() => setNotifStatus('unavailable'));
  }, [reload]);

  const open = people.find((p) => p.id === openId) ?? null;
  const unreadTotal = useMemo(
    () => people.reduce((n, p) => n + p.messages.filter((m) => !m.mine && !m.read).length, 0),
    [people],
  );
  const messageTotal = useMemo(() => people.reduce((n, p) => n + p.messages.length, 0), [people]);

  useEffect(() => {
    Notifications.setBadgeCountAsync(unreadTotal).catch(() => undefined);
  }, [unreadTotal]);

  function addAlert(text: string) {
    db.runSync('INSERT INTO alerts (id,text,at,is_read) VALUES (?,?,?,0)', uid(), text, Date.now());
  }

  const visiblePeople = useMemo(() => {
    const v = views.find((x) => x.id === activeView);
    let list = [...people];
    if (inboxSegment === 'Archive') list = list.filter((p) => p.archived);
    else if (inboxSegment === 'Requests') list = list.filter((p) => !p.archived && p.messages.some((m) => !m.mine && !m.read));
    else list = list.filter((p) => !p.archived);
    if (activeSpace !== 'all') {
      const spacePlatforms = new Set(accounts.filter((a) => a.spaceId === activeSpace).map((a) => a.platform));
      list = list.filter((p) => p.platforms.some((pl) => spacePlatforms.has(pl)));
    }
    if (v?.filterType === 'pinned') list = list.filter((p) => p.pinned);
    else if (v?.filterType === 'unread') list = list.filter((p) => p.messages.some((m) => !m.mine && !m.read));
    else if (v?.filterType === 'label') list = list.filter((p) => p.labels.some((l) => l.toLowerCase() === v.filter.toLowerCase()));
    else if (v?.filterType === 'platform') list = list.filter((p) => p.platforms.some((pl) => pl.toLowerCase() === v.filter.toLowerCase()));
    const lastAt = (p: Person) => p.messages[p.messages.length - 1]?.at ?? p.createdAt;
    return list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || lastAt(b) - lastAt(a));
  }, [people, views, activeView, inboxSegment, activeSpace, accounts]);

  /* Real SQL search across names, message text and labels, plus the photo
     categories: Images / Videos / Links / Files / Audio are detected from the
     saved message text, Drafts are real saved drafts, Recent is latest first. */
  const searchHits = useMemo(() => {
    const q = query.trim();
    if (!ready) return [] as { personId: string; personName: string; detail: string; platform?: Platform }[];
    const hits: { personId: string; personName: string; detail: string; platform?: Platform }[] = [];
    const msgRows = (where: string, args: (string | number)[]) => db.getAllSync<{ person_id: string; name: string; platform: string; text: string; at: number }>(
      `SELECT m.person_id, p.name, m.platform, m.text, m.at FROM messages m
       JOIN people p ON p.id=m.person_id ${where} ORDER BY m.at DESC LIMIT 100`, ...args);
    if (searchCategory === 'Drafts') {
      for (const d of drafts) {
        if (q && !`${d.personName} ${d.text}`.toLowerCase().includes(q.toLowerCase())) continue;
        hits.push({ personId: d.personId, personName: d.personName, detail: `Draft · ${d.platform} · ${fmtTime(d.updatedAt)}: ${d.text}`, platform: d.platform });
      }
    } else if (searchCategory === 'Recent') {
      for (const r of msgRows(q ? 'WHERE m.text LIKE ? COLLATE NOCASE' : '', q ? [`%${q}%`] : [])) {
        hits.push({ personId: r.person_id, personName: r.name, detail: `${r.platform} · ${fmtTime(r.at)}: ${r.text}`, platform: r.platform as Platform });
      }
    } else if (searchCategory !== 'All') {
      for (const r of msgRows(q ? 'WHERE m.text LIKE ? COLLATE NOCASE' : '', q ? [`%${q}%`] : [])) {
        if (mediaKind(r.text) !== searchCategory) continue;
        hits.push({ personId: r.person_id, personName: r.name, detail: `${searchCategory} · ${r.platform} · ${fmtTime(r.at)}: ${r.text}`, platform: r.platform as Platform });
      }
    } else if (q) {
      const like = `%${q}%`;
      if (searchFilter === 'All' || searchFilter === 'Names') for (const r of db.getAllSync<{ id: string; name: string }>(
        'SELECT id,name FROM people WHERE name LIKE ? COLLATE NOCASE', like)) {
        hits.push({ personId: r.id, personName: r.name, detail: 'Name match' });
      }
      if (searchFilter === 'All' || searchFilter === 'Labels') for (const r of db.getAllSync<{ person_id: string; name: string; label: string }>(
        `SELECT l.person_id, p.name, l.label FROM labels l JOIN people p ON p.id=l.person_id
         WHERE l.label LIKE ? COLLATE NOCASE`, like)) {
        hits.push({ personId: r.person_id, personName: r.name, detail: `Label: ${r.label}` });
      }
      if (searchFilter === 'All' || searchFilter === 'Messages') for (const r of msgRows('WHERE m.text LIKE ? COLLATE NOCASE', [like])) {
        const kind = mediaKind(r.text);
        hits.push({ personId: r.person_id, personName: r.name, detail: `${kind ? `${kind} · ` : ''}${r.platform} · ${fmtTime(r.at)}: ${r.text}`, platform: r.platform as Platform });
      }
    }
    return searchPlatform === 'All apps' ? hits : hits.filter((h) => !h.platform || h.platform === searchPlatform);
  }, [query, ready, people, drafts, searchFilter, searchPlatform, searchCategory]);

  function addPerson() {
    const name = newName.trim();
    if (!name) return;
    const id = uid();
    db.runSync('INSERT INTO people (id,name,platforms,pinned,created_at) VALUES (?,?,?,0,?)',
      id, name, JSON.stringify([newPlatform]), Date.now());
    setNewName('');
    reload();
    setOpenId(id);
    setActivePlatform(newPlatform);
  }

  function openChat(person: Person, platform?: Platform) {
    const plat = platform ?? person.platforms[0] ?? 'WhatsApp';
    db.runSync('UPDATE messages SET is_read=1 WHERE person_id=? AND mine=0', person.id);
    let savedDraft = '';
    try {
      savedDraft = db.getFirstSync<{ text: string }>(
        'SELECT text FROM drafts WHERE person_id=? AND platform=?', person.id, plat)?.text ?? '';
    } catch { savedDraft = ''; }
    reload();
    setOpenId(person.id);
    setActivePlatform(plat);
    setDraft(savedDraft);
    setSwitchSheetOpen(false);
  }

  function changeDraft(text: string) {
    setDraft(text);
    if (!open) return;
    try {
      if (text.trim()) {
        db.runSync(
          `INSERT INTO drafts (person_id,platform,text,updated_at) VALUES (?,?,?,?)
           ON CONFLICT(person_id,platform) DO UPDATE SET text=excluded.text, updated_at=excluded.updated_at`,
          open.id, activePlatform, text, Date.now());
      } else {
        db.runSync('DELETE FROM drafts WHERE person_id=? AND platform=?', open.id, activePlatform);
      }
    } catch { /* drafts table migrates on next launch */ }
  }

  function send() {
    const text = draft.trim();
    if (!text || !open) return;
    const platforms = open.platforms.includes(activePlatform) ? open.platforms : [...open.platforms, activePlatform];
    db.runSync('UPDATE people SET platforms=? WHERE id=?', JSON.stringify(platforms), open.id);
    db.runSync('INSERT INTO messages (id,person_id,platform,text,mine,is_read,at) VALUES (?,?,?,?,?,?,?)',
      uid(), open.id, activePlatform, text, incoming ? 0 : 1, incoming ? 0 : 1, Date.now());
    if (incoming) addAlert(`New ${activePlatform} message logged from ${open.name}`);
    try { db.runSync('DELETE FROM drafts WHERE person_id=? AND platform=?', open.id, activePlatform); } catch { /* ignore */ }
    setDraft('');
    reload();
  }

  function togglePin(person: Person) {
    db.runSync('UPDATE people SET pinned=? WHERE id=?', person.pinned ? 0 : 1, person.id);
    reload();
  }

  function addLabel() {
    const label = labelDraft.trim();
    if (!label || !open) return;
    db.runSync('INSERT OR IGNORE INTO labels (person_id,label) VALUES (?,?)', open.id, label);
    setLabelDraft('');
    reload();
  }

  function removeLabel(personId: string, label: string) {
    db.runSync('DELETE FROM labels WHERE person_id=? AND label=?', personId, label);
    reload();
  }

  function deletePerson(person: Person) {
    Alert.alert('Delete chat?', `Delete ${person.name} and all ${person.messages.length} saved messages from this phone?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: () => {
          db.runSync('DELETE FROM messages WHERE person_id=?', person.id);
          db.runSync('DELETE FROM labels WHERE person_id=?', person.id);
          db.runSync('DELETE FROM reminders WHERE person_id=?', person.id);
          try { db.runSync('DELETE FROM drafts WHERE person_id=?', person.id); } catch { /* ignore */ }
          db.runSync('DELETE FROM people WHERE id=?', person.id);
          setOpenId(null);
          reload();
        },
      },
    ]);
  }

  function createView() {
    const name = viewName.trim();
    if (!name) return;
    const isPlatform = PLATFORMS.some((p) => p.name.toLowerCase() === name.toLowerCase());
    const id = uid();
    db.runSync('INSERT INTO views (id,name,filter_type,filter,icon,color) VALUES (?,?,?,?,?,?)',
      id, name, isPlatform ? 'platform' : 'label', name, viewIcon, viewColor);
    setViewName('');
    reload();
    setActiveView(id);
    setTab('Inbox');
  }

  function deleteView(v: ViewDef) {
    if (v.id.startsWith('v-')) return;
    db.runSync('DELETE FROM views WHERE id=?', v.id);
    if (activeView === v.id) setActiveView('v-all');
    reload();
  }

  function toggleArchive(person: Person) {
    db.runSync('UPDATE people SET archived=? WHERE id=?', person.archived ? 0 : 1, person.id);
    setNotice(person.archived ? `${person.name} moved back to Inbox.` : `${person.name} archived.`);
    reload();
  }

  function addAccount() {
    const label = accountLabel.trim() || (setups[selectedPlatform]?.identifier ?? '').trim();
    if (!label) { setNotice(`Type the ${selectedPlatform} account name/number first — no password, no token.`); return; }
    db.runSync('INSERT INTO accounts (id,platform,label,space_id,created_at) VALUES (?,?,?,?,?)',
      uid(), selectedPlatform, label, accountSpace, Date.now());
    setAccountLabel('');
    addAlert(`Account added: ${selectedPlatform} · ${label}`);
    setNotice(`${selectedPlatform} account "${label}" saved. Add as many accounts per app as you need — each can sit in a different Space.`);
    reload();
  }

  function createSpace() {
    const name = spaceName.trim();
    if (!name) return;
    const id = uid();
    db.runSync('INSERT INTO spaces (id,name,icon,color) VALUES (?,?,?,?)', id, name, viewIcon, viewColor);
    setSpaceName('');
    reload();
    setActiveSpace(id);
    setNotice(`Space "${name}" created. Add accounts to it in the Accounts tab.`);
  }

  /* ---- Notifications: real local notifications, scheduled on the phone ---- */
  async function enableNotifications() {
    const res = await Notifications.requestPermissionsAsync();
    setNotifStatus(res.status);
    setNotice(res.status === 'granted'
      ? 'Notifications on. Follow-up reminders will fire on this phone.'
      : 'Notifications not granted. Turn them on in iPhone Settings → Expo Go → Notifications.');
  }

  async function scheduleReminder(person: Person, seconds: number, label: string) {
    let notificationId: string | null = null;
    try {
      const perm = await Notifications.getPermissionsAsync();
      if (perm.status !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        setNotifStatus(req.status);
        if (req.status !== 'granted') {
          setNotice('Reminder saved in the app, but iPhone notifications are off — enable them in the More tab.');
        }
      }
      notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: `Follow up: ${person.name}`,
          body: `Palmy Chats reminder (${label}) — open the chat to reply.`,
          data: { personId: person.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
      });
    } catch {
      notificationId = null;
    }
    db.runSync('INSERT INTO reminders (id,person_id,person_name,fire_at,notification_id) VALUES (?,?,?,?,?)',
      uid(), person.id, person.name, Date.now() + seconds * 1000, notificationId);
    addAlert(`Reminder set for ${person.name} (${label})`);
    setNotice(`Reminder set for ${person.name} — ${label}.`);
    reload();
  }

  async function cancelReminder(r: Reminder) {
    if (r.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(r.notificationId).catch(() => undefined);
    }
    db.runSync('DELETE FROM reminders WHERE id=?', r.id);
    reload();
  }

  /* ---- Share / import: real JSON export of the SQLite data ---- */
  function exportJson(): string {
    return JSON.stringify({
      app: 'palmy-chats', version: 2, exportedAt: new Date().toISOString(),
      people, views: views.filter((v) => !v.id.startsWith('v-')),
      platformSetup: setups, spaces, accounts,
    }, null, 2);
  }

  async function shareExport() {
    await Share.share({ title: 'Palmy Chats export', message: exportJson() });
  }

  async function copyExport() {
    await Clipboard.setStringAsync(exportJson());
    setNotice(`Export copied — ${people.length} people, ${messageTotal} messages. Paste it anywhere safe.`);
  }

  async function shareChat(person: Person) {
    const lines = person.messages.map((m) => `[${fmtTime(m.at)}] ${m.platform} ${m.mine ? 'Me' : person.name}: ${m.text}`);
    await Share.share({
      title: `Palmy Chats — ${person.name}`,
      message: `Palmy Chats — ${person.name}\n${person.platforms.join(' · ')}${person.labels.length ? `\nLabels: ${person.labels.join(', ')}` : ''}\n\n${lines.join('\n') || 'No messages yet.'}`,
    });
  }

  function importJson(raw: string) {
    let data: { app?: string; people?: Person[]; views?: ViewDef[] };
    try {
      data = JSON.parse(raw);
    } catch {
      setNotice('Import failed: that is not valid JSON.');
      return;
    }
    if (!Array.isArray(data.people)) {
      setNotice('Import failed: no people list found. Use a Palmy Chats export.');
      return;
    }
    let addedPeople = 0;
    let addedMessages = 0;
    for (const p of data.people) {
      if (!p || typeof p.name !== 'string' || !p.name.trim()) continue;
      const existing = db.getFirstSync<{ id: string }>(
        'SELECT id FROM people WHERE name=? COLLATE NOCASE', p.name.trim());
      const personId = existing?.id ?? uid();
      if (!existing) {
        const platforms = Array.isArray(p.platforms) && p.platforms.length ? p.platforms : ['WhatsApp'];
        db.runSync('INSERT INTO people (id,name,platforms,pinned,created_at) VALUES (?,?,?,?,?)',
          personId, p.name.trim(), JSON.stringify(platforms), p.pinned ? 1 : 0, p.createdAt ?? Date.now());
        addedPeople += 1;
      }
      for (const label of p.labels ?? []) {
        if (typeof label === 'string' && label.trim()) {
          db.runSync('INSERT OR IGNORE INTO labels (person_id,label) VALUES (?,?)', personId, label.trim());
        }
      }
      for (const m of p.messages ?? []) {
        if (!m || typeof m.text !== 'string' || !m.text.trim()) continue;
        const dupe = db.getFirstSync<{ id: string }>(
          'SELECT id FROM messages WHERE person_id=? AND text=? AND at=?', personId, m.text, m.at ?? 0);
        if (dupe) continue;
        db.runSync('INSERT INTO messages (id,person_id,platform,text,mine,is_read,at) VALUES (?,?,?,?,?,?,?)',
          uid(), personId, PLATFORMS.some((x) => x.name === m.platform) ? m.platform : 'WhatsApp',
          m.text, m.mine ? 1 : 0, 1, typeof m.at === 'number' ? m.at : Date.now());
        addedMessages += 1;
      }
    }
    for (const v of data.views ?? []) {
      if (v && typeof v.name === 'string' && v.name.trim()) {
        db.runSync('INSERT OR IGNORE INTO views (id,name,filter_type,filter) VALUES (?,?,?,?)',
          uid(), v.name.trim(), v.filterType === 'platform' ? 'platform' : 'label', v.filter ?? v.name.trim());
      }
    }
    addAlert(`Import done: ${addedPeople} new people, ${addedMessages} new messages`);
    setNotice(`Import done: ${addedPeople} new people, ${addedMessages} new messages. Duplicates were skipped.`);
    setPasteImport('');
    reload();
  }

  async function importFile() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain'], copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const text = await new File(picked.assets[0].uri).text();
    importJson(text);
  }

  /* ---- Platform setup: official routes only, steps saved in SQLite ---- */
  function saveSetup(platform: Platform, patch: Partial<Setup>) {
    const current = setups[platform] ?? { platform, identifier: '', steps: {} };
    const next = { ...current, ...patch };
    db.runSync(
      `INSERT INTO platform_setup (platform,identifier,steps) VALUES (?,?,?)
       ON CONFLICT(platform) DO UPDATE SET identifier=excluded.identifier, steps=excluded.steps`,
      platform, next.identifier, JSON.stringify(next.steps));
    reload();
  }

  const chip = (label: string, selected: boolean, onPress: () => void, color?: string) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: uiColor(color), borderColor: uiColor(color) }]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  if (!ready) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.title}>Palmy Chats</Text>
        <Text style={styles.subtitle}>Opening your saved chats…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>Palmy Chats</Text>
        <Text style={styles.subtitle}>
          {people.length} people · {messageTotal} messages · {unreadTotal} unread · {accounts.length} accounts · {PLATFORMS.length} apps — saved on this phone (SQLite).
        </Text>
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </View>

      {open ? (
        <View style={styles.flex}>
          <View style={styles.chatHead}>
            <Pressable onPress={() => setOpenId(null)}><Text style={styles.back}>‹ Inbox</Text></Pressable>
            <Pressable onPress={() => setSwitchSheetOpen(true)} style={styles.rowCenter}>
              <View style={[styles.avatarSmall, { backgroundColor: avatarColor(open.name) }]}>
                <Text style={styles.avatarSmallText}>{initials(open.name)}</Text>
              </View>
              <Text style={styles.chatName}>{open.pinned ? '📌 ' : ''}{open.name} ▾</Text>
            </Pressable>
            <Pressable onPress={() => togglePin(open)}>
              <Text style={styles.back}>{open.pinned ? 'Unpin' : 'Pin'}</Text>
            </Pressable>
          </View>
          <Pressable style={styles.switchBar} onPress={() => setSwitchSheetOpen(true)}>
            <View style={[styles.accountIconSmall, { backgroundColor: uiColor(colorOf(activePlatform)) }]}>
              <Text style={styles.accountIconText}>{PLATFORMS.find((x) => x.name === activePlatform)?.icon}</Text>
            </View>
            <Text style={styles.switchBarText}>Same person on {activePlatform} — tap to switch app or person</Text>
            <Text style={styles.back}>Switch ▾</Text>
          </Pressable>
          <View style={styles.chipRowWrap}>
            {open.labels.map((l) => (
              <Pressable key={l} style={styles.label} onPress={() => removeLabel(open.id, l)}>
                <Text style={styles.labelText}>{l} ×</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.row}>
            <TextInput value={labelDraft} onChangeText={setLabelDraft} placeholder="Add label (e.g. Business)" placeholderTextColor="#8a94a6" style={[styles.input, styles.flex]} />
            <Pressable style={styles.smallBtn} onPress={addLabel}><Text style={styles.btnText}>Label</Text></Pressable>
          </View>
          <FlatList
            style={styles.flex}
            data={open.messages}
            keyExtractor={(m) => m.id}
            ListEmptyComponent={<Text style={styles.empty}>No messages saved yet. Log one below — it stays saved after you close the app.</Text>}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleTheirs]}
                onLongPress={() => {
                  db.runSync('DELETE FROM messages WHERE id=?', item.id);
                  reload();
                }}
              >
                <Text style={[styles.bubblePlatform, { color: uiColor(colorOf(item.platform)) }]}>
                  {item.platform} · {fmtTime(item.at)}{!item.mine && !item.read ? ' · unread' : ''}
                </Text>
                <Text style={styles.bubbleText}>{item.text}</Text>
              </Pressable>
            )}
          />
          <View style={styles.row}>
            {chip('From me', !incoming, () => setIncoming(false))}
            {chip(`From ${open.name}`, incoming, () => setIncoming(true), '#e1306c')}
          </View>
          <View style={styles.row}>
            <TextInput value={draft} onChangeText={changeDraft} placeholder={`Log a ${activePlatform} message…`} placeholderTextColor="#8a94a6" style={[styles.input, styles.flex]} />
            <Pressable style={styles.sendBtn} onPress={send}><Text style={styles.btnText}>Save</Text></Pressable>
          </View>
          <View style={styles.rowWrap}>
            <Pressable style={styles.smallBtn} onPress={() => scheduleReminder(open, 3600, 'in 1 hour')}>
              <Text style={styles.btnText}>🔔 Remind 1h</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => scheduleReminder(open, 86400, 'tomorrow')}>
              <Text style={styles.btnText}>🔔 Remind tomorrow</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => shareChat(open)}>
              <Text style={styles.btnText}>Share chat</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => toggleArchive(open)}>
              <Text style={styles.btnText}>{open.archived ? 'Unarchive' : 'Archive'}</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => deletePerson(open)}>
              <Text style={[styles.btnText, { color: '#d92d20' }]}>Delete</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>
            Saved in SQLite on this phone. Nothing is sent to {activePlatform} until that platform is connected through its official route (Accounts tab). Long-press a message to delete it.
          </Text>
        </View>
      ) : tab === 'Inbox' ? (
        <View style={styles.flex}>
          <View style={styles.rowBetween}>
            <Pressable style={styles.dropdownBtn} onPress={() => setInboxMenuOpen(!inboxMenuOpen)}>
              <Text style={styles.dropdownText}>{inboxSegment}{unreadTotal ? `  ·  ${unreadTotal} unread` : ''}  ▾</Text>
            </Pressable>
            <Pressable style={styles.dropdownBtn} onPress={() => setSpacesSheetOpen(true)}>
              <Text style={styles.dropdownText}>Spaces ▾</Text>
            </Pressable>
          </View>
          {inboxMenuOpen ? (
            <View style={styles.menuCard}>
              {(['Inbox', 'Archive', 'Requests'] as const).map((seg) => {
                const count = seg === 'Archive'
                  ? people.filter((pp) => pp.archived).length
                  : seg === 'Requests'
                    ? people.filter((pp) => !pp.archived && pp.messages.some((m) => !m.mine && !m.read)).length
                    : people.filter((pp) => !pp.archived).length;
                return (
                  <Pressable key={seg} style={styles.menuRow} onPress={() => { setInboxSegment(seg); setInboxMenuOpen(false); }}>
                    <Text style={[styles.menuText, inboxSegment === seg && styles.menuTextOn]}>{inboxSegment === seg ? '✓ ' : ''}{seg}</Text>
                    <Text style={styles.threadSub}>{count}</Text>
                  </Pressable>
                );
              })}
              <Pressable style={styles.menuRow} onPress={() => { setInboxMenuOpen(false); setSpacesSheetOpen(true); }}>
                <Text style={styles.menuText}>Multiple accounts / Spaces…</Text>
                <Text style={styles.threadSub}>{accounts.length} accounts</Text>
              </Pressable>
            </View>
          ) : null}
          {visiblePeople.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {visiblePeople.map((pp) => {
                const unread = pp.messages.filter((m) => !m.mine && !m.read).length;
                return (
                  <Pressable key={pp.id} onPress={() => openChat(pp)} style={styles.switcherItem}>
                    <View>
                      <View style={[styles.avatar, { backgroundColor: avatarColor(pp.name) }]}>
                        <Text style={styles.avatarText}>{initials(pp.name)}</Text>
                      </View>
                      <View style={[styles.platformBadge, { backgroundColor: uiColor(colorOf(pp.platforms[0] ?? 'WhatsApp')) }]}>
                        <Text style={styles.platformBadgeText}>{PLATFORMS.find((x) => x.name === pp.platforms[0])?.icon ?? '?'}</Text>
                      </View>
                      {unread ? <View style={styles.unreadBadge}><Text style={styles.unreadBadgeText}>{unread}</Text></View> : null}
                    </View>
                    <Text style={styles.switcherName} numberOfLines={1}>{pp.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {chip('All spaces', activeSpace === 'all', () => setActiveSpace('all'))}
            {spaces.map((sp) => chip(`${sp.icon} ${sp.name}`, activeSpace === sp.id, () => setActiveSpace(sp.id), sp.color))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {views.map((v) => chip(`${v.icon} ${v.name}`, activeView === v.id, () => setActiveView(v.id), v.color))}
          </ScrollView>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Add a person</Text>
            <TextInput value={newName} onChangeText={setNewName} placeholder="Name" placeholderTextColor="#8a94a6" style={styles.input} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {PLATFORMS.map((p) => chip(p.name, newPlatform === p.name, () => setNewPlatform(p.name), p.color))}
            </ScrollView>
            <Pressable style={styles.sendBtn} onPress={addPerson}><Text style={styles.btnText}>Add to inbox</Text></Pressable>
          </View>
          <FlatList
            style={styles.flex}
            data={visiblePeople}
            keyExtractor={(p) => p.id}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {people.length ? 'Nobody matches this view yet.' : 'Your single inbox is empty. Add a person above — they stay saved on this phone.'}
              </Text>
            }
            renderItem={({ item }) => {
              const unread = item.messages.filter((m) => !m.mine && !m.read).length;
              const last = item.messages[item.messages.length - 1];
              return (
                <Pressable style={styles.thread} onPress={() => openChat(item)}>
                  <View>
                    <View style={[styles.avatar, { backgroundColor: avatarColor(item.name) }]}>
                      <Text style={styles.avatarText}>{initials(item.name)}</Text>
                    </View>
                    <View style={[styles.platformBadge, { backgroundColor: uiColor(colorOf(item.platforms[0] ?? 'WhatsApp')) }]}>
                      <Text style={styles.platformBadgeText}>{PLATFORMS.find((x) => x.name === item.platforms[0])?.icon ?? '?'}</Text>
                    </View>
                    {unread ? <View style={styles.unreadBadge}><Text style={styles.unreadBadgeText}>{unread}</Text></View> : null}
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.threadName}>{item.pinned ? '📌 ' : ''}{item.name}{unread ? `  (${unread} unread)` : ''}</Text>
                    <Text style={styles.threadSub} numberOfLines={1}>
                      {last ? `${last.platform}: ${last.text}` : 'No messages yet'}
                    </Text>
                    <Text style={styles.threadSub}>
                      {item.platforms.join(' · ')}{item.labels.length ? `  ·  ${item.labels.join(', ')}` : ''}  ·  {item.messages.length} saved
                    </Text>
                  </View>
                  <Pressable onPress={() => togglePin(item)} style={styles.pinBtn}>
                    <Text style={styles.back}>{item.pinned ? 'Unpin' : 'Pin'}</Text>
                  </Pressable>
                </Pressable>
              );
            }}
          />
        </View>
      ) : tab === 'Accounts' ? (
        <View style={styles.flex}>
        <ScrollView style={styles.flex}>
          <Text style={styles.cardTitle}>Connect Chat Accounts</Text>
          <Text style={styles.hint}>
            All {PLATFORMS.length} apps from your photo grid. Tap an app, save the account name/number
            (never a password or token), add it to a Space. Multiple accounts per app are fine.
            Official routes only — no fake logins.
          </Text>
          <View style={styles.accountGrid}>
            {PLATFORMS.filter((p) => !connectQuery.trim()
              || `${p.name} ${p.route}`.toLowerCase().includes(connectQuery.trim().toLowerCase())).map((p) => {
              const count = accounts.filter((a) => a.platform === p.name).length;
              return (
                <Pressable
                  key={p.name}
                  onPress={() => setSelectedPlatform(p.name)}
                  style={[styles.accountTile, selectedPlatform === p.name && { borderColor: uiColor(p.color), borderWidth: 2 }]}
                >
                  <View style={[styles.accountIcon, { backgroundColor: uiColor(p.color) }]}>
                    <Text style={styles.accountIconText}>{p.icon}</Text>
                  </View>
                  <Text style={styles.accountTileName} numberOfLines={2}>{p.name}</Text>
                  <Text style={styles.accountTileSub}>{count ? `${count} account${count === 1 ? '' : 's'}` : 'Add'}</Text>
                </Pressable>
              );
            })}
            {connectQuery.trim() && !PLATFORMS.some((p) => `${p.name} ${p.route}`.toLowerCase().includes(connectQuery.trim().toLowerCase()))
              ? <Text style={styles.empty}>No app matches “{connectQuery}”.</Text> : null}
          </View>
          {(() => {
            const p = PLATFORMS.find((x) => x.name === selectedPlatform) ?? PLATFORMS[0];
            const setup = setups[p.name] ?? { platform: p.name, identifier: '', steps: {} };
            const done = p.steps.filter((st) => setup.steps[st]).length;
            const mine = accounts.filter((a) => a.platform === p.name);
            return (
              <View style={[styles.accountCard, { borderColor: uiColor(p.color) }]}>
                <Text style={[styles.accountName, { color: uiColor(p.color) }]}>{p.icon}  {p.name}</Text>
                <Text style={styles.accountRoute}>{p.route} · {done}/{p.steps.length} steps · {mine.length} saved account{mine.length === 1 ? '' : 's'} · not live-connected yet</Text>
                <Text style={styles.accountNote}>{p.note}</Text>
                <TextInput
                  value={accountLabel}
                  onChangeText={setAccountLabel}
                  placeholder={p.idLabel}
                  placeholderTextColor="#8a94a6"
                  style={styles.input}
                />
                <Text style={styles.accountNote}>Space for this account:</Text>
                <View style={styles.chipRowWrap}>
                  {spaces.map((sp) => chip(`${sp.icon} ${sp.name}`, accountSpace === sp.id, () => setAccountSpace(sp.id), sp.color))}
                </View>
                <Pressable style={styles.sendBtn} onPress={addAccount}>
                  <Text style={styles.btnText}>Add {p.name} account</Text>
                </Pressable>
                {mine.map((a) => (
                  <View key={a.id} style={styles.rowBetween}>
                    <Text style={styles.threadSub}>
                      {a.label} · {spaces.find((sp) => sp.id === a.spaceId)?.name ?? 'No space'}
                    </Text>
                    <Pressable onPress={() => { db.runSync('DELETE FROM accounts WHERE id=?', a.id); reload(); }}>
                      <Text style={[styles.back, { color: '#d92d20' }]}>Remove</Text>
                    </Pressable>
                  </View>
                ))}
                <Text style={styles.accountNote}>Setup checklist (saved on this phone):</Text>
                {p.steps.map((st) => (
                  <Pressable key={st} onPress={() => saveSetup(p.name, { steps: { ...setup.steps, [st]: !setup.steps[st] } })}>
                    <Text style={styles.accountCheck}>{setup.steps[st] ? '☑' : '☐'} {st}</Text>
                  </Pressable>
                ))}
                <Pressable style={styles.smallBtn} onPress={() => Linking.openURL(p.docs)}>
                  <Text style={styles.btnText}>Open official {p.name} docs</Text>
                </Pressable>
              </View>
            );
          })()}
        </ScrollView>
        <View style={styles.bottomSearch}>
          <TextInput
            value={connectQuery}
            onChangeText={setConnectQuery}
            placeholder="🔎  Search apps to connect…"
            placeholderTextColor="#8a94a6"
            style={[styles.input, styles.flex, styles.bottomSearchInput]}
          />
          {connectQuery ? (
            <Pressable style={styles.smallBtn} onPress={() => setConnectQuery('')}><Text style={styles.btnText}>Clear</Text></Pressable>
          ) : null}
        </View>
        </View>
      ) : tab === 'Search' ? (
        <View style={styles.flex}>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search every chat (real SQL)…" placeholderTextColor="#8a94a6" style={styles.input} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {(['All', 'Images', 'Videos', 'Links', 'Files', 'Drafts', 'Audio', 'Recent'] as SearchCategory[]).map((c) =>
              chip(c === 'Drafts' && drafts.length ? `Drafts (${drafts.length})` : c, searchCategory === c, () => setSearchCategory(c)))}
          </ScrollView>
          <View style={styles.rowWrap}>
            {(['All', 'Names', 'Labels', 'Messages'] as const).map((f) =>
              chip(f, searchFilter === f, () => setSearchFilter(f)))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {chip('All apps', searchPlatform === 'All apps', () => setSearchPlatform('All apps'))}
            {PLATFORMS.map((p) => chip(`${p.icon} ${p.name}`, searchPlatform === p.name, () => setSearchPlatform(p.name), p.color))}
          </ScrollView>
          <Text style={styles.hint}>
            {searchCategory === 'All'
              ? (query.trim() ? `${searchHits.length} result${searchHits.length === 1 ? '' : 's'} across names, labels and saved messages.` : 'Search names, labels and messages across all apps — or pick Images, Videos, Links, Files, Drafts, Audio or Recent above.')
              : `${searchHits.length} ${searchCategory.toLowerCase()} result${searchHits.length === 1 ? '' : 's'} from your saved chats${searchCategory === 'Drafts' ? ' — drafts save automatically while you type' : ''}.`}
          </Text>
          <FlatList
            style={styles.flex}
            data={searchHits}
            keyExtractor={(h, i) => `${h.personId}-${i}`}
            ListEmptyComponent={<Text style={styles.empty}>{searchCategory === 'Drafts' ? 'No drafts yet — start typing in a chat and it saves here.' : searchCategory !== 'All' ? `No ${searchCategory.toLowerCase()} in your saved chats yet. Log a message with a link or file name (photo.jpg, clip.mp4, song.mp3, doc.pdf) and it shows here.` : query ? 'No matches in your saved chats.' : 'Type to search, or pick a category above.'}</Text>}
            renderItem={({ item }) => (
              <Pressable
                style={styles.thread}
                onPress={() => {
                  const person = people.find((p) => p.id === item.personId);
                  if (person) openChat(person, item.platform);
                }}
              >
                <View style={styles.flex}>
                  <Text style={styles.threadName}>{item.personName}</Text>
                  <Text style={styles.threadSub}>{item.detail}</Text>
                </View>
              </Pressable>
            )}
          />
        </View>
      ) : tab === 'Views' ? (
        <ScrollView style={styles.flex}>
          <Text style={styles.hint}>
            Custom views: pick a name, icon and color. Saved in SQLite and really filter your inbox.
            Type a label (Business) or an app name (WhatsApp, Slack, Reddit…).
          </Text>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput value={viewName} onChangeText={setViewName} placeholder="Name — a label (Business) or an app (WhatsApp)" placeholderTextColor="#8a94a6" style={styles.input} />
            <Text style={styles.fieldLabel}>Icon</Text>
            <View style={styles.rowWrap}>
              {VIEW_ICONS.map((ic) => chip(ic, viewIcon === ic, () => setViewIcon(ic), viewColor))}
            </View>
            <Text style={styles.fieldLabel}>Color</Text>
            <View style={styles.rowWrap}>
              {VIEW_COLORS.map((c) => (
                <Pressable key={c} onPress={() => setViewColor(c)}
                  style={[styles.swatch, { backgroundColor: c }, viewColor === c && styles.swatchOn]} />
              ))}
            </View>
            <View style={styles.rowWrap}>
              <View style={[styles.chip, { backgroundColor: viewColor, borderColor: viewColor }]}>
                <Text style={styles.chipTextOn}>{viewIcon} {viewName.trim() || 'Preview'}</Text>
              </View>
            </View>
            <Pressable style={[styles.sendBtn, { backgroundColor: viewColor }]} onPress={createView}>
              <Text style={styles.btnText}>Create view {viewIcon}</Text>
            </Pressable>
          </View>
          <Text style={styles.cardTitle}>Spaces (multiple accounts)</Text>
          <Text style={styles.hint}>
            A Space groups accounts — Personal, Business, Trucks, or your own. The Inbox Space chips
            filter to chats on that Space's apps. Uses the icon/color picked above.
          </Text>
          <View style={styles.card}>
            <Pressable style={styles.sendBtn} onPress={() => setSpacesSheetOpen(true)}>
              <Text style={styles.btnText}>Open Spaces sheet ({spaces.length} spaces · {accounts.length} accounts)</Text>
            </Pressable>
            <TextInput value={spaceName} onChangeText={setSpaceName} placeholder="New space name" placeholderTextColor="#8a94a6" style={styles.input} />
            <Pressable style={styles.sendBtn} onPress={createSpace}><Text style={styles.btnText}>Create space</Text></Pressable>
            {spaces.map((sp) => (
              <View key={sp.id} style={styles.rowBetween}>
                <Text style={[styles.threadName, { color: uiColor(sp.color) }]}>{sp.icon} {sp.name}</Text>
                <Text style={styles.threadSub}>{accounts.filter((a) => a.spaceId === sp.id).length} accounts</Text>
              </View>
            ))}
          </View>
          {views.map((v) => (
            <View key={v.id} style={styles.thread}>
              <Pressable style={styles.flex} onPress={() => { setActiveView(v.id); setTab('Inbox'); }}>
                <Text style={[styles.threadName, { color: uiColor(v.color) }]}>{v.icon} {v.name}</Text>
                <Text style={styles.threadSub}>
                  {v.filterType === 'all' ? 'Everyone' : v.filterType === 'pinned' ? 'Pinned people' : v.filterType === 'unread' ? 'Chats with unread messages' : `${v.filterType}: ${v.filter}`}
                </Text>
              </Pressable>
              {!v.id.startsWith('v-') ? (
                <Pressable onPress={() => deleteView(v)}><Text style={[styles.back, { color: '#d92d20' }]}>Delete</Text></Pressable>
              ) : null}
            </View>
          ))}
          <Text style={styles.cardTitle}>Labels in use</Text>
          <View style={styles.chipRowWrap}>
            {[...new Set(people.flatMap((p) => p.labels))].map((l) =>
              chip(l, false, () => {
                const existing = views.find((v) => v.filterType === 'label' && v.filter.toLowerCase() === l.toLowerCase());
                if (existing) { setActiveView(existing.id); setTab('Inbox'); }
                else { setViewName(l); }
              }))}
          </View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.flex}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📱 Phone ↔ Desk</Text>
            <Text style={styles.accountNote}>
              Phone: this app — {people.length} people, {messageTotal} messages, {accounts.length} accounts,
              {' '}{spaces.length} spaces, all in SQLite on this phone. Desk: export the JSON below and
              import it on the other side (share sheet, clipboard, or file). That is the real sync today —
              no fake cloud server. Live phone-desk sync needs a server holding platform tokens.
            </Text>
            <Pressable style={styles.sendBtn} onPress={shareExport}><Text style={styles.btnText}>Send to desk (share export)</Text></Pressable>
            <Pressable style={styles.smallBtn} onPress={copyExport}><Text style={styles.btnText}>Copy for desk (clipboard)</Text></Pressable>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🔔 Notifications</Text>
            <Text style={styles.accountNote}>
              Status: {notifStatus}. Reminders are real local notifications scheduled on this phone —
              set them from any chat (Remind 1h / tomorrow). No fake push server.
            </Text>
            <Pressable style={styles.sendBtn} onPress={enableNotifications}>
              <Text style={styles.btnText}>Turn on notifications</Text>
            </Pressable>
            {reminders.length === 0 ? <Text style={styles.accountNote}>No reminders scheduled.</Text> : null}
            {reminders.map((r) => (
              <View key={r.id} style={styles.rowBetween}>
                <Text style={styles.threadSub}>{r.personName} · {fmtTime(r.fireAt)}</Text>
                <Pressable onPress={() => cancelReminder(r)}><Text style={[styles.back, { color: '#d92d20' }]}>Cancel</Text></Pressable>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Share / export</Text>
            <Text style={styles.accountNote}>
              Export all {people.length} people and {messageTotal} messages as JSON through the share sheet or clipboard.
            </Text>
            <Pressable style={styles.sendBtn} onPress={shareExport}><Text style={styles.btnText}>Share export (JSON)</Text></Pressable>
            <Pressable style={styles.smallBtn} onPress={copyExport}><Text style={styles.btnText}>Copy export to clipboard</Text></Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Import</Text>
            <Text style={styles.accountNote}>
              Import a Palmy Chats JSON export from a file, or paste it below. Duplicates are skipped; nothing is overwritten.
            </Text>
            <Pressable style={styles.sendBtn} onPress={importFile}><Text style={styles.btnText}>Import from file</Text></Pressable>
            <TextInput
              value={pasteImport}
              onChangeText={setPasteImport}
              placeholder="Paste export JSON here…"
              placeholderTextColor="#8a94a6"
              multiline
              style={[styles.input, styles.multiline]}
            />
            <Pressable style={styles.smallBtn} onPress={() => importJson(pasteImport)}>
              <Text style={styles.btnText}>Import pasted JSON</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Activity</Text>
            {alerts.length === 0 ? <Text style={styles.accountNote}>Nothing yet. Imports, reminders and incoming logs show here.</Text> : null}
            {alerts.map((a) => (
              <Text key={a.id} style={styles.threadSub}>• {a.text} · {fmtTime(a.at)}</Text>
            ))}
            {alerts.length ? (
              <Pressable
                style={styles.smallBtn}
                onPress={() => { db.runSync('DELETE FROM alerts'); reload(); }}
              >
                <Text style={styles.btnText}>Clear activity</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.hint}>
            Data lives in SQLite (palmy-chats.db) on this phone. Export regularly if you want a backup.
          </Text>
        </ScrollView>
      )}

      <View style={styles.tabs}>
        {(['Inbox', 'Accounts', 'Search', 'Views', 'More'] as Tab[]).map((t) => (
          <Pressable key={t} onPress={() => { setTab(t); setOpenId(null); }} style={[styles.tab, tab === t && !open && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t && !open && styles.tabTextOn]}>
              {t === 'Accounts' ? 'Connect' : t}{t === 'Inbox' && unreadTotal ? ` (${unreadTotal})` : ''}
            </Text>
          </Pressable>
        ))}
      </View>

      <Modal visible={switchSheetOpen && !!open} transparent animationType="slide" onRequestClose={() => setSwitchSheetOpen(false)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Same person — switch</Text>
              <Pressable onPress={() => setSwitchSheetOpen(false)}><Text style={styles.back}>Done</Text></Pressable>
            </View>
            {open ? (
              <ScrollView>
                <View style={styles.rowCenter}>
                  <View style={[styles.avatar, { backgroundColor: avatarColor(open.name) }]}>
                    <Text style={styles.avatarText}>{initials(open.name)}</Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.threadName}>{open.name}</Text>
                    <Text style={styles.threadSub}>{open.platforms.join(' · ') || 'No apps yet'} · {open.messages.length} saved messages</Text>
                  </View>
                </View>
                <Text style={styles.fieldLabel}>Switch app for {open.name}</Text>
                {[...PLATFORMS].sort((a, b) => Number(open.platforms.includes(b.name)) - Number(open.platforms.includes(a.name))).map((pl) => {
                  const count = accounts.filter((a) => a.platform === pl.name).length;
                  return (
                    <Pressable
                      key={pl.name}
                      style={styles.menuRow}
                      onPress={() => {
                        let saved = '';
                        try {
                          saved = db.getFirstSync<{ text: string }>(
                            'SELECT text FROM drafts WHERE person_id=? AND platform=?', open.id, pl.name)?.text ?? '';
                        } catch { saved = ''; }
                        setActivePlatform(pl.name);
                        setDraft(saved);
                        setSwitchSheetOpen(false);
                      }}
                    >
                      <View style={styles.rowCenter}>
                        <View style={[styles.accountIconSmall, { backgroundColor: uiColor(pl.color) }]}>
                          <Text style={styles.accountIconText}>{pl.icon}</Text>
                        </View>
                        <Text style={[styles.menuText, activePlatform === pl.name && styles.menuTextOn]}>
                          {activePlatform === pl.name ? '✓ ' : ''}{pl.name}
                        </Text>
                      </View>
                      <Text style={styles.threadSub}>
                        {open.platforms.includes(pl.name) ? 'in this chat' : pl.route}{count ? ` · ${count} account${count === 1 ? '' : 's'}` : ''}
                      </Text>
                    </Pressable>
                  );
                })}
                <Text style={styles.fieldLabel}>Switch person</Text>
                <View style={styles.avatarGrid}>
                  {people.filter((pp) => !pp.archived).map((pp) => {
                    const unread = pp.messages.filter((m) => !m.mine && !m.read).length;
                    return (
                      <Pressable key={pp.id} onPress={() => openChat(pp)} style={styles.switcherItem}>
                        <View>
                          <View style={[styles.avatar, { backgroundColor: avatarColor(pp.name) }, pp.id === open.id && styles.avatarOn]}>
                            <Text style={styles.avatarText}>{initials(pp.name)}</Text>
                          </View>
                          {unread ? <View style={styles.unreadBadge}><Text style={styles.unreadBadgeText}>{unread}</Text></View> : null}
                        </View>
                        <Text style={styles.switcherName} numberOfLines={1}>{pp.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={spacesSheetOpen} transparent animationType="slide" onRequestClose={() => setSpacesSheetOpen(false)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Spaces — multiple accounts</Text>
              <Pressable onPress={() => setSpacesSheetOpen(false)}><Text style={styles.back}>Done</Text></Pressable>
            </View>
            <ScrollView>
              <Pressable style={styles.menuRow} onPress={() => { setActiveSpace('all'); setSpacesSheetOpen(false); setTab('Inbox'); }}>
                <Text style={[styles.menuText, activeSpace === 'all' && styles.menuTextOn]}>{activeSpace === 'all' ? '✓ ' : ''}All spaces</Text>
                <Text style={styles.threadSub}>{accounts.length} accounts · {spaces.length} spaces</Text>
              </Pressable>
              {spaces.map((sp) => {
                const mine = accounts.filter((a) => a.spaceId === sp.id);
                return (
                  <View key={sp.id} style={styles.spaceBlock}>
                    <Pressable style={styles.menuRow} onPress={() => { setActiveSpace(sp.id); setSpacesSheetOpen(false); setTab('Inbox'); }}>
                      <Text style={[styles.menuText, { color: uiColor(sp.color) }]}>{activeSpace === sp.id ? '✓ ' : ''}{sp.icon} {sp.name}</Text>
                      <Text style={styles.threadSub}>{mine.length} account{mine.length === 1 ? '' : 's'}</Text>
                    </Pressable>
                    {mine.length ? mine.map((a) => (
                      <Text key={a.id} style={styles.threadSub}>   {a.platform} · {a.label}</Text>
                    )) : <Text style={styles.threadSub}>   No accounts yet — add one in Connect.</Text>}
                  </View>
                );
              })}
              <Text style={styles.fieldLabel}>New space (uses the icon/color picked in Views)</Text>
              <TextInput value={spaceName} onChangeText={setSpaceName} placeholder="New space name" placeholderTextColor="#8a94a6" style={styles.input} />
              <Pressable
                style={styles.sendBtn}
                onPress={() => { if (!spaceName.trim()) return; createSpace(); setSpacesSheetOpen(false); setTab('Inbox'); }}
              >
                <Text style={styles.btnText}>Create space</Text>
              </Pressable>
              <Pressable style={styles.smallBtn} onPress={() => { setSpacesSheetOpen(false); setTab('Accounts'); }}>
                <Text style={styles.btnText}>Add another account (Connect)</Text>
              </Pressable>
              <Text style={styles.hint}>
                📱 Phone ↔ Desk: export/import JSON in the More tab is the real sync today.
                Live sync still needs a server holding platform tokens — no fake cloud.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* Light white/blue design (Ji's 7 photos) — white surfaces, blue accent,
   no dark background, no dark purple chips. */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff', paddingHorizontal: 16, paddingTop: 8 },
  flex: { flex: 1 },
  header: { paddingVertical: 8 },
  title: { color: '#0b2a5b', fontSize: 28, fontWeight: '800' },
  subtitle: { color: '#5b6b82', marginTop: 2, lineHeight: 19 },
  notice: { color: '#157347', marginTop: 6, lineHeight: 19, fontWeight: '600' },
  tabs: { flexDirection: 'row', gap: 6, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#dbeafe', backgroundColor: '#ffffff' },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 999, backgroundColor: '#eef5ff', alignItems: 'center' },
  tabOn: { backgroundColor: '#0a84ff' },
  tabText: { color: '#0b4ea8', fontWeight: '700', fontSize: 13 },
  tabTextOn: { color: '#ffffff' },
  card: { backgroundColor: '#f5f9ff', borderWidth: 1, borderColor: '#dbeafe', borderRadius: 16, padding: 14, marginBottom: 12, gap: 10 },
  cardTitle: { color: '#0b2a5b', fontWeight: '800', fontSize: 17, marginBottom: 8 },
  fieldLabel: { color: '#0b4ea8', fontWeight: '800', fontSize: 13, marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: '#ffffff', color: '#111827', borderWidth: 1, borderColor: '#c7ddfb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  chipRow: { flexGrow: 0, marginBottom: 10 },
  chipRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#c7ddfb', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8, marginBottom: 4 },
  chipText: { color: '#0b4ea8', fontWeight: '600' },
  chipTextOn: { color: '#ffffff', fontWeight: '700' },
  sendBtn: { backgroundColor: '#0a84ff', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
  smallBtn: { backgroundColor: '#2563eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginLeft: 8, marginBottom: 10, alignItems: 'center' },
  btnText: { color: '#ffffff', fontWeight: '800' },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2edfd', borderRadius: 16, padding: 14, marginBottom: 10 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#0a84ff', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#ffffff', fontWeight: '800', fontSize: 18 },
  avatarSmall: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#0a84ff', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  avatarSmallText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  avatarOn: { borderWidth: 3, borderColor: '#0a84ff' },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 12 },
  threadName: { color: '#111827', fontWeight: '800', fontSize: 16 },
  threadSub: { color: '#5b6b82', marginTop: 2, lineHeight: 18 },
  empty: { color: '#5b6b82', textAlign: 'center', padding: 24, lineHeight: 21 },
  hint: { color: '#5b6b82', marginBottom: 10, lineHeight: 19 },
  accountCard: { backgroundColor: '#f5f9ff', borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginBottom: 12 },
  accountName: { fontSize: 17, fontWeight: '800' },
  accountRoute: { color: '#0b2a5b', fontWeight: '700' },
  accountNote: { color: '#40536e', lineHeight: 18 },
  accountCheck: { color: '#1f3a5f', fontWeight: '600', paddingVertical: 3 },
  chatHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  back: { color: '#0a84ff', fontWeight: '800', fontSize: 15 },
  chatName: { color: '#0b2a5b', fontWeight: '800', fontSize: 19 },
  label: { backgroundColor: '#e8f1fe', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  labelText: { color: '#0b4ea8', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pinBtn: { paddingLeft: 8, paddingVertical: 6 },
  bubble: { maxWidth: '82%', borderRadius: 16, padding: 12, marginBottom: 10 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#dbeafe' },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  bubblePlatform: { fontWeight: '800', fontSize: 12, marginBottom: 3 },
  bubbleText: { color: '#111827', lineHeight: 20 },
  accountGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  accountTile: { width: '31%', backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#dbeafe', paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', gap: 6 },
  accountIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  accountIconSmall: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  accountIconText: { color: '#ffffff', fontWeight: '900', fontSize: 14 },
  accountTileName: { color: '#111827', fontWeight: '700', fontSize: 13, textAlign: 'center' },
  accountTileSub: { color: '#5b6b82', fontSize: 12, fontWeight: '600' },
  platformBadge: { position: 'absolute', right: -4, bottom: -4, minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: '#ffffff' },
  platformBadgeText: { color: '#ffffff', fontSize: 9, fontWeight: '900' },
  unreadBadge: { position: 'absolute', right: -4, top: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#0a84ff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: '#ffffff' },
  unreadBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
  switcherItem: { alignItems: 'center', width: 64, marginRight: 6, marginBottom: 6 },
  switcherName: { color: '#40536e', fontSize: 11, fontWeight: '600', marginTop: 4, maxWidth: 62 },
  swatch: { width: 34, height: 34, borderRadius: 17, marginRight: 8, marginBottom: 8, borderWidth: 1, borderColor: '#dbeafe' },
  swatchOn: { borderWidth: 3, borderColor: '#0b2a5b' },
  dropdownBtn: { backgroundColor: '#eef5ff', borderWidth: 1, borderColor: '#c7ddfb', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginBottom: 10 },
  dropdownText: { color: '#0b4ea8', fontWeight: '800', fontSize: 15 },
  menuCard: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#c7ddfb', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6, marginBottom: 12 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#eef5ff' },
  menuText: { color: '#111827', fontWeight: '700', fontSize: 15 },
  menuTextOn: { color: '#0a84ff' },
  switchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#eef5ff', borderWidth: 1, borderColor: '#c7ddfb', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10 },
  switchBarText: { flex: 1, color: '#0b2a5b', fontWeight: '600', lineHeight: 18 },
  bottomSearch: { flexDirection: 'row', alignItems: 'flex-start', borderTopWidth: 1, borderTopColor: '#dbeafe', backgroundColor: '#ffffff', paddingTop: 10 },
  bottomSearchInput: { borderRadius: 999, backgroundColor: '#f5f9ff' },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(11,42,91,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 24, maxHeight: '88%' },
  spaceBlock: { borderBottomWidth: 1, borderBottomColor: '#eef5ff', paddingBottom: 8, marginBottom: 4 },
});
