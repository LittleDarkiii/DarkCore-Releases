// Postet eine einmalige Ankündigung (kein Update) auf Discord.
// Läuft in GitHub Actions, siehe .github/workflows/discord-ankuendigung.yml
import { setTimeout as warte } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { sende, WEBHOOK_FORM, PROFILBILD } from './post.mjs';

const WEBSITE = 'https://darkcore.radtrack.live';
const GOLD = 0xe8b53a;

export const ANKUENDIGUNGEN = {
  'neujahr-2027': {
    de: {
      titel: 'Frohes neues Jahr! 🎆',
      text: `DARKCORE wünscht euch einen guten Start ins Jahr 2027: wenig Lags, viele Siege und immer jemanden zum Mitspielen. 🎮

**Danke, dass ihr dabei seid!** Mit jedem Fehlerbericht, jeder Idee und jedem Feedback macht ihr DARKCORE besser. ❤️`,
      felder: [
        ['🎂 Schon 40 Tage alt', 'Am 21. November 2026 erschien Version 1.0.0. Am letzten Tag des Jahres wurde DARKCORE genau 40 Tage alt.'],
        ['🚀 34 Versionen', 'So viele gab es 2026, von 1.0.0 bis 1.22.0. Das ist fast jeden Tag eine.'],
        ['✨ Das kam 2026 dazu', '🏆 Erfolge und Ränge von IRON bis CORE\n🎧 Musik mit Rückblicken\n🧠 Quiz mit über 240 Fragen\n🔭 Game Discovery\n🧩 Mod Manager\n🎄 Saison-Modi'],
        ['🎇 Schon gesehen?', 'An Silvester und Neujahr gibt es in DARKCORE goldenes Feuerwerk. Schaut mal rein!'],
      ],
      fuss: 'Auf ein starkes 2027!',
      knoepfe: [['DARKCORE herunterladen', `${WEBSITE}/#download`, '⬇️'], ['Alle Neuerungen', `${WEBSITE}/changelog`, '📋']],
    },
    en: {
      titel: 'Happy New Year! 🎆',
      text: `DARKCORE wishes you a great start to 2027: few lags, many wins and always someone to play with. 🎮

**Thank you for being here!** Every bug report, every idea and all your feedback make DARKCORE better. ❤️`,
      felder: [
        ['🎂 Already 40 days old', 'Version 1.0.0 was released on 21 November 2026. On the last day of the year, DARKCORE turned exactly 40 days old.'],
        ['🚀 34 versions', "That's how many there were in 2026, from 1.0.0 to 1.22.0. Almost one every day."],
        ['✨ Added in 2026', '🏆 Achievements and ranks from IRON to CORE\n🎧 Music with recaps\n🧠 Quiz with over 240 questions\n🔭 Game Discovery\n🧩 Mod Manager\n🎄 Season themes'],
        ['🎇 Seen it yet?', "On New Year's Eve and New Year's Day there are golden fireworks in DARKCORE. Take a look!"],
      ],
      fuss: "Here's to a great 2027!",
      knoepfe: [['Download DARKCORE', `${WEBSITE}/en/#download`, '⬇️'], ["What's new", `${WEBSITE}/en/changelog`, '📋']],
    },
  },
};

export function baueAnkuendigung(name, sprache) {
  const a = Object.hasOwn(ANKUENDIGUNGEN, name) ? ANKUENDIGUNGEN[name][sprache] : undefined;
  if (!a) throw new Error('Diese Ankündigung gibt es nicht.');
  const bild = `${name}-${sprache}.png`;
  return {
    username: 'DARKCORE', avatar_url: PROFILBILD, content: '', allowed_mentions: { parse: [] },
    embeds: [
      { color: GOLD, image: { url: `attachment://${bild}` } },
      { color: GOLD, title: a.titel, description: a.text, fields: a.felder.map(([titel, wert]) => ({ name: titel, value: wert })), footer: { text: a.fuss } },
    ],
    components: [{ type: 1, components: a.knoepfe.map(([label, url, emoji]) => ({ type: 2, style: 5, label, url, emoji: { name: emoji } })) }],
    attachments: [{ id: 0, filename: bild }],
  };
}

/** Millisekunden bis zum Wunschzeitpunkt. Leer oder vorbei: sofort. */
export function wartezeit(um, jetzt = Date.now()) {
  if (!um) return 0;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d$/.test(um)) throw new Error('Der Zeitpunkt muss so aussehen: 2027-01-01T00:00+01:00');
  const ms = Date.parse(um) - jetzt;
  if (Number.isNaN(ms)) throw new Error('Diesen Zeitpunkt gibt es nicht.');
  // GitHub beendet einen Lauf nach 6 Stunden.
  if (ms > 5.75 * 3600_000) throw new Error('Das ist noch zu lange hin. Starte höchstens fünfeinhalb Stunden vorher.');
  return Math.max(0, ms);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { NAME, SPRACHE, UM, WEBHOOK } = process.env;
    if (!WEBHOOK_FORM.test(WEBHOOK ?? '')) throw new Error('Das Webhook-Secret fehlt oder ist ungültig.');
    const nachricht = baueAnkuendigung(NAME, SPRACHE);
    const ms = wartezeit(UM);
    if (ms) console.log(`Warte ${Math.round(ms / 60_000)} Minuten.`);
    await warte(ms);
    await sende(WEBHOOK, nachricht);
    console.log(`${NAME} gepostet (${SPRACHE}).`);
  } catch (fehler) {
    console.error(fehler.message);
    process.exitCode = 1;
  }
}
