// Postet eine veröffentlichte DARKCORE-Version auf Discord.
// Läuft in GitHub Actions, siehe .github/workflows/discord-update.yml
import { readFile } from 'node:fs/promises';
import { setTimeout as warte } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const WEBSITE = 'https://darkcore.radtrack.live';
export const PROFILBILD = 'https://raw.githubusercontent.com/LittleDarkiii/DarkCore-Releases/main/.github/discord/avatar.png';
const ROT = 0xe04444;
const WORTE = {
  de: { abschnitt: 'Deutsch', titel: (v) => `DARKCORE ${v} ist da! 🚀`, kopf: 'Neues Update', groesse: 'Größe', datum: 'Erschienen', mehr: '… und noch mehr im Changelog.', laden: 'Herunterladen', alles: 'Alle Neuerungen', pfad: '', fuss: 'DARKCORE bietet dir das Update beim nächsten Start von selbst an.' },
  en: { abschnitt: 'English', titel: (v) => `DARKCORE ${v} is here! 🚀`, kopf: 'New update', groesse: 'Size', datum: 'Released', mehr: '… and more in the changelog.', laden: 'Download', alles: "What's new", pfad: '/en', fuss: 'DARKCORE will offer you the update the next time it starts.' },
};
const PLATZ = 3500; // Discord erlaubt 4096 Zeichen

/** Holt die Punkte einer Sprache aus dem Release-Text. Ohne Abschnitte gilt der ganze Text. */
export function punkte(text, sprache) {
  const teile = (text ?? '').replace(/\r/g, '').split(/^\*\*(Deutsch|English)\*\*\s*$/m);
  const stelle = teile.indexOf(WORTE[sprache].abschnitt);
  const inhalt = stelle > 0 ? teile[stelle + 1] : teile.length === 1 ? teile[0] : '';
  return inhalt.split('\n').map((z) => z.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean);
}

/** Passendes Symbol davor, das Stichwort am Anfang fett. */
export function huebsch(punkt) {
  const symbol = /^(neu|new)\b/i.test(punkt) ? '✨' : /\b(behoben|fehler|fixed|bug)/i.test(punkt) ? '🔧' : '🔻';
  // "Neu: Saison-Modi. Mehr Text" oder "Quiz: Mehr Text". Versionsnummern wie 1.18 trennen nicht.
  const teil = /^((?:neu|new): [^.:!?*]{1,60}[.:!?]|[^.:!?*]{1,25}:)\s+(.+)$/is.exec(punkt);
  return `${symbol} ${teil ? `**${teil[1]}** ${teil[2]}` : punkt}`;
}

function infos(release, w, sprache) {
  const felder = [{ name: '📦 Version', value: release.tag_name.replace(/^v/, ''), inline: true }];
  const installer = release.assets?.find((a) => a.name.endsWith('-setup.exe'));
  if (installer) {
    const mb = (installer.size / 1024 / 1024).toLocaleString(sprache, { maximumFractionDigits: 1 });
    felder.push({ name: `💾 ${w.groesse}`, value: `${mb} MB`, inline: true });
  }
  const zeit = Math.floor(Date.parse(release.published_at) / 1000);
  if (zeit) felder.push({ name: `📅 ${w.datum}`, value: `<t:${zeit}:D>`, inline: true });
  return felder;
}

export function baueNachricht(release, sprache, pingRolle) {
  const w = WORTE[sprache];
  const zeilen = [];
  let laenge = 0;
  for (const p of punkte(release.body, sprache)) {
    const zeile = huebsch(p.slice(0, 1000));
    if (laenge + zeile.length > PLATZ) { zeilen.push(w.mehr); break; }
    zeilen.push(zeile);
    laenge += zeile.length + 2;
  }
  const bild = `update-${sprache}.png`;
  const ping = /^\d+$/.test(pingRolle ?? '') ? pingRolle : undefined;
  return {
    username: 'DARKCORE Updates',
    avatar_url: PROFILBILD,
    content: ping ? `<@&${ping}>` : '',
    allowed_mentions: ping ? { roles: [ping] } : { parse: [] },
    embeds: [
      { color: ROT, image: { url: `attachment://${bild}` } },
      { color: ROT, author: { name: w.kopf, icon_url: PROFILBILD }, title: w.titel(release.tag_name.replace(/^v/, '')), url: `${WEBSITE}${w.pfad}/changelog`,
        description: zeilen.length ? zeilen.join('\n\n') : undefined,
        fields: infos(release, w, sprache), footer: { text: w.fuss } },
    ],
    components: [{ type: 1, components: [
      { type: 2, style: 5, label: w.laden, url: `${WEBSITE}${w.pfad}/#download`, emoji: { name: '⬇️' } },
      { type: 2, style: 5, label: w.alles, url: `${WEBSITE}${w.pfad}/changelog`, emoji: { name: '📋' } },
    ] }],
    attachments: [{ id: 0, filename: bild }],
  };
}

export const WEBHOOK_FORM = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/;

export async function sende(webhook, nachricht, { schlafe = warte } = {}) {
  const bild = nachricht.attachments[0].filename;
  const daten = new FormData();
  daten.set('payload_json', JSON.stringify(nachricht));
  daten.set('files[0]', new Blob([await readFile(new URL(bild, import.meta.url))], { type: 'image/png' }), bild);
  for (let versuch = 1; ; versuch++) {
    let antwort;
    try {
      antwort = await fetch(`${webhook}?wait=true&with_components=true`, { method: 'POST', body: daten, redirect: 'error', signal: AbortSignal.timeout(30_000) });
    } catch {
      // Nicht wiederholen: Der Post könnte trotzdem angekommen sein.
      throw new Error('Keine Antwort von Discord. Bitte im Kanal nachsehen, ob der Post da ist, bevor du den Lauf wiederholst.');
    }
    if (antwort.ok) return;
    const inhalt = await antwort.json().catch(() => ({}));
    if (antwort.status === 429 && versuch < 5 && (inhalt.retry_after ?? 5) <= 60) {
      await schlafe((inhalt.retry_after ?? 5) * 1000 + 100);
      continue;
    }
    if ([401, 404].includes(antwort.status)) throw new Error('Den Webhook gibt es nicht mehr. Bitte neu verbinden.');
    throw new Error(`Discord hat den Post abgelehnt (${antwort.status}${inhalt.code ? `/${inhalt.code}` : ''}).`);
  }
}

async function holeRelease(env) {
  if (!env.TAG) return JSON.parse(await readFile(env.GITHUB_EVENT_PATH, 'utf8')).release;
  if (!/^v\d+\.\d+\.\d+$/.test(env.TAG)) throw new Error('Die Version muss so aussehen: v1.18.0');
  const antwort = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/releases/tags/${env.TAG}`, {
    headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'darkcore-discord' },
  });
  if (!antwort.ok) throw new Error(`Die Version ${env.TAG} wurde nicht gefunden (${antwort.status}).`);
  return antwort.json();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { SPRACHE, WEBHOOK, PING_ROLLE } = process.env;
    if (!WORTE[SPRACHE]) throw new Error('SPRACHE muss de oder en sein.');
    if (!WEBHOOK) throw new Error(`Das Secret DISCORD_WEBHOOK_${SPRACHE.toUpperCase()} fehlt.`);
    if (!WEBHOOK_FORM.test(WEBHOOK)) throw new Error('Das Secret ist keine Discord-Webhook-Adresse.');
    const release = await holeRelease(process.env);
    await sende(WEBHOOK, baueNachricht(release, SPRACHE, PING_ROLLE));
    console.log(`${release.tag_name} gepostet (${SPRACHE}).`);
  } catch (fehler) {
    console.error(fehler.message);
    process.exitCode = 1;
  }
}
