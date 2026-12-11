import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Platform = 'WhatsApp' | 'Instagram' | 'Messenger' | 'Discord' | 'Telegram' | 'iMessage';
type Tab = 'Inbox' | 'Accounts' | 'Search' | 'Views';

type Message = { id: string; platform: Platform; text: string; mine: boolean; at: number };
type Person = { id: string; name: string; platforms: Platform[]; labels: string[]; pinned: boolean; messages: Message[] };
type ViewDef = { id: string; name: string; filter: string };

const PLATFORMS: { name: Platform; color: string; note: string; route: string }[] = [
  { name: 'WhatsApp', color: '#25d366', route: 'Business number only', note: 'Official Cloud API needs a registered WhatsApp Business number. Personal WhatsApp has no official API — no fake login here.' },
  { name: 'Instagram', color: '#e1306c', route: 'Business / creator only', note: 'Meta messaging APIs cover business and creator accounts, not a personal inbox.' },
  { name: 'Messenger', color: '#0084ff', route: 'Facebook Page only', note: 'Connects a Facebook Page inbox through Meta, not your personal Messenger.' },
  { name: 'Discord', color: '#5865f2', route: 'Bot / server only', note: 'Discord connects bots to servers. Personal DMs cannot be connected; self-bots break Discord rules.' },
  { name: 'Telegram', color: '#229ed9', route: 'Bot only', note: 'Telegram bots can message people who start the bot. Your personal chats stay in Telegram.' },
  { name: 'iMessage', color: '#34c759', route: 'Manual log', note: 'Apple has no iMessage API for other apps. Log important threads here by hand.' },
];

const uid = () => Math.random().toString(36).slice(2, 10);
const colorOf = (p: Platform) => PLATFORMS.find((x) => x.name === p)?.color ?? '#888';

export default function App() {
  const [tab, setTab] = useState<Tab>('Inbox');
  const [people, setPeople] = useState<Person[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [activePlatform, setActivePlatform] = useState<Platform>('WhatsApp');
  const [draft, setDraft] = useState('');
  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<Platform>('WhatsApp');
  const [query, setQuery] = useState('');
  const [labelDraft, setLabelDraft] = useState('');
  const [views, setViews] = useState<ViewDef[]>([
    { id: 'v-all', name: 'All chats', filter: '' },
    { id: 'v-pinned', name: 'Pinned', filter: 'pinned' },
  ]);
  const [viewName, setViewName] = useState('');
  const [activeView, setActiveView] = useState('v-all');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});

  const open = people.find((p) => p.id === openId) ?? null;

  const visiblePeople = useMemo(() => {
    const v = views.find((x) => x.id === activeView);
    let list = [...people];
    if (v?.filter === 'pinned') list = list.filter((p) => p.pinned);
    else if (v?.filter) {
      const f = v.filter.toLowerCase();
      list = list.filter(
        (p) =>
          p.labels.some((l) => l.toLowerCase() === f) ||
          p.platforms.some((pl) => pl.toLowerCase() === f),
      );
    }
    return list.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [people, views, activeView]);

  const searchHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: { person: Person; message?: Message }[] = [];
    for (const person of people) {
      if (person.name.toLowerCase().includes(q)) hits.push({ person });
      for (const message of person.messages) {
        if (message.text.toLowerCase().includes(q)) hits.push({ person, message });
      }
    }
    return hits;
  }, [people, query]);

  function addPerson() {
    const name = newName.trim();
    if (!name) return;
    const person: Person = {
      id: uid(), name, platforms: [newPlatform], labels: [], pinned: false, messages: [],
    };
    setPeople((prev) => [person, ...prev]);
    setNewName('');
    setOpenId(person.id);
    setActivePlatform(newPlatform);
  }

  function send() {
    const text = draft.trim();
    if (!text || !open) return;
    setPeople((prev) =>
      prev.map((p) =>
        p.id === open.id
          ? {
              ...p,
              platforms: p.platforms.includes(activePlatform) ? p.platforms : [...p.platforms, activePlatform],
              messages: [...p.messages, { id: uid(), platform: activePlatform, text, mine: true, at: Date.now() }],
            }
          : p,
      ),
    );
    setDraft('');
  }

  function patchOpen(fn: (p: Person) => Person) {
    if (!open) return;
    setPeople((prev) => prev.map((p) => (p.id === open.id ? fn(p) : p)));
  }

  const chip = (label: string, selected: boolean, onPress: () => void, color?: string) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: color ?? '#7c5cff', borderColor: color ?? '#7c5cff' }]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.title}>Palmy All Chats</Text>
        <Text style={styles.subtitle}>All chats, one place — same person, many apps, one chat.</Text>
      </View>

      <View style={styles.tabs}>
        {(['Inbox', 'Accounts', 'Search', 'Views'] as Tab[]).map((t) => (
          <Pressable key={t} onPress={() => { setTab(t); setOpenId(null); }} style={[styles.tab, tab === t && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t}</Text>
          </Pressable>
        ))}
      </View>

      {open ? (
        <View style={styles.flex}>
          <View style={styles.chatHead}>
            <Pressable onPress={() => setOpenId(null)}><Text style={styles.back}>‹ Inbox</Text></Pressable>
            <Text style={styles.chatName}>{open.name}</Text>
            <Pressable onPress={() => patchOpen((p) => ({ ...p, pinned: !p.pinned }))}>
              <Text style={styles.back}>{open.pinned ? 'Pinned' : 'Pin'}</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>Switch app for this person — one merged timeline:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {PLATFORMS.map((p) => chip(p.name, activePlatform === p.name, () => setActivePlatform(p.name), p.color))}
          </ScrollView>
          <View style={styles.chipRowWrap}>
            {open.labels.map((l) => (
              <View key={l} style={styles.label}><Text style={styles.labelText}>{l}</Text></View>
            ))}
          </View>
          <View style={styles.row}>
            <TextInput value={labelDraft} onChangeText={setLabelDraft} placeholder="Add label (e.g. Business)" placeholderTextColor="#777" style={[styles.input, styles.flex]} />
            <Pressable
              style={styles.smallBtn}
              onPress={() => {
                const l = labelDraft.trim();
                if (l) patchOpen((p) => ({ ...p, labels: p.labels.includes(l) ? p.labels : [...p.labels, l] }));
                setLabelDraft('');
              }}
            >
              <Text style={styles.btnText}>Label</Text>
            </Pressable>
          </View>
          <FlatList
            style={styles.flex}
            data={open.messages}
            keyExtractor={(m) => m.id}
            ListEmptyComponent={<Text style={styles.empty}>No messages logged yet. Type below to log one on {activePlatform}.</Text>}
            renderItem={({ item }) => (
              <View style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text style={[styles.bubblePlatform, { color: colorOf(item.platform) }]}>{item.platform}</Text>
                <Text style={styles.bubbleText}>{item.text}</Text>
              </View>
            )}
          />
          <View style={styles.row}>
            <TextInput value={draft} onChangeText={setDraft} placeholder={`Log a ${activePlatform} message…`} placeholderTextColor="#777" style={[styles.input, styles.flex]} />
            <Pressable style={styles.sendBtn} onPress={send}><Text style={styles.btnText}>Send</Text></Pressable>
          </View>
          <Text style={styles.hint}>Test build: messages are logged in this app only — nothing is sent to {activePlatform}.</Text>
        </View>
      ) : tab === 'Inbox' ? (
        <View style={styles.flex}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {views.map((v) => chip(v.name, activeView === v.id, () => setActiveView(v.id)))}
          </ScrollView>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Add a person</Text>
            <TextInput value={newName} onChangeText={setNewName} placeholder="Name" placeholderTextColor="#777" style={styles.input} />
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
                Your single inbox is empty. Add a person above, then open them and switch between their apps in one chat.
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                style={styles.thread}
                onPress={() => { setOpenId(item.id); setActivePlatform(item.platforms[0] ?? 'WhatsApp'); }}
              >
                <View style={styles.avatar}><Text style={styles.avatarText}>{item.name.slice(0, 1).toUpperCase()}</Text></View>
                <View style={styles.flex}>
                  <Text style={styles.threadName}>{item.pinned ? '📌 ' : ''}{item.name}</Text>
                  <Text style={styles.threadSub} numberOfLines={1}>
                    {item.messages.length ? item.messages[item.messages.length - 1].text : 'No messages yet'}
                  </Text>
                  <Text style={styles.threadSub}>{item.platforms.join(' · ')}{item.labels.length ? `  ·  ${item.labels.join(', ')}` : ''}</Text>
                </View>
              </Pressable>
            )}
          />
        </View>
      ) : tab === 'Accounts' ? (
        <ScrollView style={styles.flex}>
          <Text style={styles.hint}>Connect Chat Accounts — honest limits, no fake logins. Tap a card to track its real setup steps.</Text>
          <View style={styles.grid}>
            {PLATFORMS.map((p) => (
              <Pressable
                key={p.name}
                style={[styles.accountCard, { borderColor: p.color }]}
                onPress={() => setChecklist((c) => ({ ...c, [p.name]: !c[p.name] }))}
              >
                <Text style={[styles.accountName, { color: p.color }]}>{p.name}</Text>
                <Text style={styles.accountRoute}>{p.route}</Text>
                <Text style={styles.accountNote}>{p.note}</Text>
                <Text style={styles.accountCheck}>{checklist[p.name] ? '☑ Setup tracked' : '☐ Track setup'}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : tab === 'Search' ? (
        <View style={styles.flex}>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search every chat…" placeholderTextColor="#777" style={styles.input} />
          <FlatList
            style={styles.flex}
            data={searchHits}
            keyExtractor={(h, i) => `${h.person.id}-${h.message?.id ?? 'name'}-${i}`}
            ListEmptyComponent={<Text style={styles.empty}>{query ? 'No matches.' : 'Search names and messages across all apps.'}</Text>}
            renderItem={({ item }) => (
              <Pressable style={styles.thread} onPress={() => { setOpenId(item.person.id); if (item.message) setActivePlatform(item.message.platform); }}>
                <View style={styles.flex}>
                  <Text style={styles.threadName}>{item.person.name}</Text>
                  <Text style={styles.threadSub}>{item.message ? `${item.message.platform}: ${item.message.text}` : item.person.platforms.join(' · ')}</Text>
                </View>
              </Pressable>
            )}
          />
        </View>
      ) : (
        <ScrollView style={styles.flex}>
          <Text style={styles.hint}>Custom views filter your inbox by a label or an app name (e.g. Business, WhatsApp).</Text>
          <View style={styles.card}>
            <TextInput value={viewName} onChangeText={setViewName} placeholder="View name / label / app" placeholderTextColor="#777" style={styles.input} />
            <Pressable
              style={styles.sendBtn}
              onPress={() => {
                const name = viewName.trim();
                if (!name) return;
                const v = { id: uid(), name, filter: name };
                setViews((prev) => [...prev, v]);
                setActiveView(v.id);
                setViewName('');
                setTab('Inbox');
              }}
            >
              <Text style={styles.btnText}>Create view</Text>
            </Pressable>
          </View>
          {views.map((v) => (
            <Pressable key={v.id} style={styles.thread} onPress={() => { setActiveView(v.id); setTab('Inbox'); }}>
              <Text style={styles.threadName}>{v.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0d0d12', paddingHorizontal: 16, paddingTop: 8 },
  flex: { flex: 1 },
  header: { paddingVertical: 10 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800' },
  subtitle: { color: '#a7a7b8', marginTop: 2 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: '#1b1b24', alignItems: 'center' },
  tabOn: { backgroundColor: '#7c5cff' },
  tabText: { color: '#a7a7b8', fontWeight: '700' },
  tabTextOn: { color: '#fff' },
  card: { backgroundColor: '#17171f', borderRadius: 16, padding: 14, marginBottom: 12, gap: 10 },
  cardTitle: { color: '#fff', fontWeight: '800', fontSize: 16 },
  input: { backgroundColor: '#1b1b24', color: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 },
  chipRow: { flexGrow: 0, marginBottom: 10 },
  chipRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { borderWidth: 1, borderColor: '#333344', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8 },
  chipText: { color: '#c9c9d6', fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  sendBtn: { backgroundColor: '#7c5cff', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
  smallBtn: { backgroundColor: '#2a2a38', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginLeft: 8, marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: '800' },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#17171f', borderRadius: 16, padding: 14, marginBottom: 10 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#7c5cff', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  threadName: { color: '#fff', fontWeight: '800', fontSize: 16 },
  threadSub: { color: '#a7a7b8', marginTop: 2 },
  empty: { color: '#a7a7b8', textAlign: 'center', padding: 24, lineHeight: 21 },
  hint: { color: '#8b8b9e', marginBottom: 10, lineHeight: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 24 },
  accountCard: { width: '48%', backgroundColor: '#17171f', borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  accountName: { fontSize: 17, fontWeight: '800' },
  accountRoute: { color: '#fff', fontWeight: '700' },
  accountNote: { color: '#a7a7b8', lineHeight: 18 },
  accountCheck: { color: '#c9c9d6', fontWeight: '700' },
  chatHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  back: { color: '#9d86ff', fontWeight: '800', fontSize: 16 },
  chatName: { color: '#fff', fontWeight: '800', fontSize: 19 },
  label: { backgroundColor: '#2a2a38', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  labelText: { color: '#fff', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  bubble: { maxWidth: '82%', borderRadius: 16, padding: 12, marginBottom: 10 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#2b2350' },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#1b1b24' },
  bubblePlatform: { fontWeight: '800', fontSize: 12, marginBottom: 3 },
  bubbleText: { color: '#fff', lineHeight: 20 },
});
