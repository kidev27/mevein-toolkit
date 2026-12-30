/* Turns an equipped item's tooltip lines into a MeveinX share code, and a set of them into the export. */

// The bot's own units: percent bonuses as fractions, e.g. "+1.4%" is 0.014. toPrecision drops float noise.
function meveinGearNumber(text, percent) {
  const value = Number(text.replace(/,/g, ''));
  return percent ? Number((value / 100).toPrecision(12)) : value;
}

/**
 * Reads one tooltip (its lines of text, title first) for the given equipment slot and returns
 * { name, code }. Throws an Error with a player-facing message when anything can't be read for sure.
 */
function meveinGearCode(data, slot, lines) {
  const text = lines.map(line => line.replace(/ /g, ' ').trim());
  if (slot === 'mount' || slot === 'pet') return meveinCompanionCode(data, slot, text);
  const upgradeLine = text.map(line => line.match(/^Upgrade level\s+\+(\d+)\s*\/\s*\+\d+(?:\s+Bonuses\s+(\d+)\s*\/\s*\d+)?/)).find(Boolean);
  const name = (text[0] ?? '').replace(/\s+\+\d+$/, '');
  const item = data.items[name.toLowerCase()];
  if (!upgradeLine) throw new Error(item ? `Couldn't find the upgrade level of your ${name}.`
    : 'The tooltip isn\'t in English. Switch the game to English to export.');
  if (!item) throw new Error(`${name} isn't in the toolkit's item list yet.`);
  if (item[1] !== slot) throw new Error(`${name} isn't a ${slot} item.`);

  const quality = text.map(line => line.match(/^\S+\s+(\d+(?:\.\d+)?)%\s+·\s+.+\s+tier\s+·/)).find(Boolean);
  if (!quality) throw new Error(`Couldn't find the quality of your ${name}.`);
  const upgrade = Number(upgradeLine[1]);
  const titlePlus = Number((text[0].match(/\s\+(\d+)$/) ?? [, 0])[1]);
  if (titlePlus !== upgrade) throw new Error(`Your ${name}'s tooltip shows two different upgrade levels.`);
  const corruption = Number((text.map(line => line.match(/^Corruption:\s*(\d+)$/)).find(Boolean) ?? [, 0])[1]);

  const parts = ['mv1', item[0], `q${quality[1]}`, `u${upgrade}`];
  if (corruption) parts.push(`c${corruption}`);
  const bonusLines = meveinBonusParts(data, name, text, parts);
  // The tooltip states how many bonuses and jewels the item holds, so a line that was missed shows up.
  if (upgradeLine[2] !== undefined && Number(upgradeLine[2]) !== bonusLines) {
    throw new Error(`Couldn't read every bonus on your ${name}.`);
  }
  const jewelLines = text.filter(line => line.startsWith('◆'));
  for (const line of jewelLines) {
    const jewel = line.match(/^◆\s+Jewel:\s+(.+?)(?:\s+\+(\d+))?\s+\(\+([\d,.]+)(%?)\s+.+\)$/);
    const kind = jewel && data.jewels[jewel[1].toLowerCase()];
    if (!kind || !!kind[1] !== !!jewel[4]) throw new Error(`Couldn't read the jewel "${line}" on your ${name}.`);
    parts.push(`j${kind[0]}+${jewel[2] ?? 0}=${meveinGearNumber(jewel[3], kind[1])}`);
  }
  // "Jewel slot N / M" counts open slots; each has a line, "◆ Jewel: …" when filled or "◇ Empty jewel slot".
  const emptySlots = text.filter(line => line.startsWith('◇')).length;
  const socketed = text.map(line => line.match(/^Jewel slot\s+(\d+)\s*\/\s*\d+$/)).find(Boolean);
  if (socketed && Number(socketed[1]) !== jewelLines.length + emptySlots) throw new Error(`Couldn't read every jewel on your ${name}.`);
  return { name, code: parts.join(':') };
}

// Resolve the catalog item when the player hovers any slot or item link.
function meveinTooltipItem(data, title, species) {
  const pet = data.items[species?.trim().toLowerCase()];
  if (pet?.[1] === 'pet') return pet;
  const name = title.trim().replace(/\s+\+\d+$/, '').toLowerCase();
  return Object.hasOwn(data.items, name) ? data.items[name] : null;
}

// An item's own lines start at its title: a merchant stall puts the price above it.
function meveinItemLines(rows) {
  return rows.slice(Math.max(0, rows.findIndex(row => row.title))).map(row => row.text);
}

function meveinItemCode(data, item, lines) {
  const [id, slot] = item;
  if (slot !== 'tool') return meveinGearCode(data, slot, lines).code;
  const level = lines.map(line => line.match(/^Level\s+\+(\d+)\s*\/\s*\+\d+/)).find(Boolean);
  if (!level) throw new Error("Couldn't read the tool's upgrade level.");
  const titlePlus = lines[0].match(/\s\+(\d+)$/);
  if (titlePlus && Number(titlePlus[1]) !== Number(level[1])) {
    throw new Error('The tooltip shows two different upgrade levels.');
  }
  return `mv1:${id}:u${level[1]}`;
}

// Bonus lines start with a star: ✦ on gear, ✸ for ancient bonuses, and other star dingbats on mounts and pets.
const meveinBonusMark = /^[\u2726\u2727\u2731-\u274B]/;

/** Adds a `b<stat>@<roll>=<value>` part per bonus line to `parts`, and returns how many lines it read. */
function meveinBonusParts(data, name, text, parts) {
  const bonusLines = text.filter(line => meveinBonusMark.test(line));
  for (const line of bonusLines) {
    const bonus = line.match(/^\S\s+(.+?)\s+\+([\d,.]+)(%?)\s+(\d+(?:\.\d+)?)%(?:\s+\(off\))?$/);
    const stat = bonus && data.stats[bonus[1].toLowerCase()];
    if (!stat || !!stat[1] !== !!bonus[3]) throw new Error(`Couldn't read the bonus "${line}" on your ${name}.`);
    parts.push(`b${stat[0]}@${bonus[4]}=${meveinGearNumber(bonus[2], stat[1])}`);
  }
  return bonusLines.length;
}

/**
 * Reads a mount's or pet's tooltip. They have no quality or base stats, only bonus lines, and a pet can't be upgraded.
 * A pet can carry a name its owner gave it; the item's own name is then on the second line.
 */
function meveinCompanionCode(data, slot, text) {
  const what = slot === 'mount' ? 'mount' : 'pet';
  const count = text.map(line => line.match(/^Bonuses\s+(\d+)\s*\/\s*\d+/)).find(Boolean);
  const candidates = [text[1], text[0]].map(line => (line ?? '').replace(/\s+\+\d+$/, ''));
  const name = candidates.find(candidate => data.items[candidate.toLowerCase()]?.[1] === slot);
  if (!name) {
    if (!count) throw new Error('The tooltip isn\'t in English. Switch the game to English to export.');
    const known = candidates.find(candidate => data.items[candidate.toLowerCase()]);
    // `unlisted` lets the export copy everything else: the game adds new mounts and pets often.
    throw Object.assign(new Error(known ? `${known} isn't a ${what}.` : `Your ${what} isn't in the toolkit's item list yet.`), { unlisted: !known });
  }
  const parts = ['mv1', data.items[name.toLowerCase()][0]];
  if (slot === 'mount') {
    const level = text.map(line => line.match(/^Level\s+\+(\d+)\s*\/\s*\+\d+/)).find(Boolean);
    if (!level) throw new Error(`Couldn't find the upgrade level of your ${name}.`);
    const titlePlus = Number((text[0].match(/\s\+(\d+)$/) ?? [, 0])[1]);
    if (titlePlus !== Number(level[1])) throw new Error(`Your ${name}'s tooltip shows two different upgrade levels.`);
    parts.push(`u${level[1]}`);
  }
  const read = meveinBonusParts(data, name, text, parts);
  if (!count || Number(count[1]) !== read) throw new Error(`Couldn't read every bonus on your ${name}.`);
  return { name, code: parts.join(':') };
}

const meveinWhole = text => Number(String(text).replace(/[^\d]/g, ''));

/**
 * The character part of the copy, such as `mvc1:sigil:l83:int246:glory2:perk-luck3:name-legend27`, read from the
 * Character window's English text. `sheet` is { name, sub ("Level 83 Dark Sigil"), attributes (each attribute row's
 * tooltip, in the window's STR to LUCK order), glory (the Glory row's number) }. Returns null when the window hasn't
 * been filled yet or doesn't read as expected, so the copy falls back to gear alone.
 */
function meveinCharacterCode(data, sheet) {
  const { character } = data;
  const sub = String(sheet.sub || '').trim().match(/^Level\s+([\d,.]+)\s+(.+)$/);
  const classId = sub && character.classes[sub[2].trim().toLowerCase()];
  if (!classId || sheet.attributes.length !== character.attributes.length) return null;
  const parts = ['mvc1', classId, `l${meveinWhole(sub[1])}`];
  character.attributes.forEach((stat, index) => {
    // Only attributes with points in them carry the line, e.g. "246 points put in".
    const points = sheet.attributes[index].match(/^([\d,.]+) points put in$/m);
    if (points && meveinWhole(points[1])) parts.push(`${stat}${meveinWhole(points[1])}`);
  });
  const fame = meveinWhole(sheet.glory || '0');
  const tier = character.glory.filter(needed => fame >= needed).length;
  if (tier) parts.push(`glory${tier}`);
  const lucky = sheet.attributes[character.attributes.indexOf('luck')].match(/^Guild Lucky perk: \+([\d.]+)%$/m);
  if (lucky) parts.push(`perk-luck${Math.round(Number(lucky[1]) / character.luckyPerk)}`);
  const name = String(sheet.name || '').trim();
  if (name) parts.push(`name-${encodeURIComponent(name)}`);
  return parts.join(':');
}

/** The text that is copied: the character code when there is one, then each item's share code in slot order. */
function meveinCopyText(data, equipment, character) {
  const order = equipment.slice().sort((a, b) => data.slots.indexOf(a.slot) - data.slots.indexOf(b.slot));
  return [character, ...order.map(({ code }) => code)].filter(Boolean).join(' ');
}

// Inspect does not expose invested points or perks. Never substitute the viewer's sheet.
function meveinInspectCode(data, name, sub) {
  const match = sub?.trim().match(/^Level\s+(\d+)\s+(.+)$/);
  const id = match && data.character.classes[match[2].toLowerCase()];
  if (typeof id !== 'string' || !name?.trim()) return null;
  return `mvc1:${id}:l${match[1]}:name-${encodeURIComponent(name.trim())}`;
}
