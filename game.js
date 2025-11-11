// Classic D&D 5e Text Adventure Game

// --- GAME STATE ---

const state = {
  stage: 'intro',
  character: {
    name: 'Adventurer',
    hp: 10,
    maxHp: 10,
    ac: 13,
    gold: 0,
    inventory: [],
  }
};

const storyEl = document.getElementById('story');
const choicesEl = document.getElementById('choices');
const diceEl = document.getElementById('dice');
const hudEl = document.getElementById('hud');
const mapEl = document.getElementById('map');
const legendEl = document.getElementById('legend');
const questsEl = document.getElementById('quests');
const movementEl = document.getElementById('movement');

// --- HELPER FUNCTIONS ---

function show(text) {
  storyEl.innerHTML = text;
}
function setChoices(options) {
  choicesEl.innerHTML = '';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.textContent = opt.text;
    btn.onclick = () => opt.action();
    choicesEl.appendChild(btn);
  });
}
function rollDice(sides) {
  return Math.floor(Math.random() * sides) + 1;
}
function roll(diceExpr) {
  // e.g. '1d20+3'
  const [all, num, sides, mod] = (/(\d+)d(\d+)([+-]\d+)?/).exec(diceExpr) || [];
  let total = 0;
  for (let i = 0; i < (parseInt(num)||1); i++) total += rollDice(parseInt(sides));
  if (mod) total += parseInt(mod);
  return total;
}
function narrateRoll(desc, expr) {
  const result = roll(expr);
  diceEl.textContent = `${desc} — rolled ${expr}: ${result}`;
  return result;
}
function clearDice() { diceEl.textContent = ''; }

function renderHUD() {
  const c = state.character;
  const hpPct = Math.max(0, Math.min(100, Math.round((c.hp / c.maxHp) * 100)));
  const inventoryText = c.inventory.length ? c.inventory.join(', ') : 'empty';
  hudEl.innerHTML = `
    <div class="hud-top"><b>${c.name}</b>${c.cls ? ' the ' + c.cls : ''} — AC ${c.ac} • Gold ${c.gold}</div>
    <div class="hud-hp">
      <div class="hp-bar"><div class="hp-fill" style="width:${hpPct}%"></div></div>
      <span class="hp-text">${c.hp}/${c.maxHp} HP</span>
    </div>
    <div class="hud-inv">Inventory: ${inventoryText}</div>
    <div class="hud-actions">${c.inventory.includes('Potion of Healing') ? '<button id="drink-potion-btn">Drink Potion</button>' : ''}</div>
  `;
  const btn = document.getElementById('drink-potion-btn');
  if (btn) btn.onclick = drinkPotion;
}

function drinkPotion() {
  const idx = state.character.inventory.indexOf('Potion of Healing');
  if (idx === -1) return;
  state.character.inventory.splice(idx, 1);
  const heal = narrateRoll('You drink a Potion of Healing (2d4+2)', '2d4+2');
  state.character.hp = Math.min(state.character.maxHp, state.character.hp + heal);
  storyEl.innerHTML += `<br><b>You recover ${heal} HP.</b>`;
  renderHUD();
}

// --- CHARACTER CREATION ---
function chooseClass() {
  state.stage = 'chooseClass';
  show(
    `Welcome, <b>${state.character.name}</b>.<br>
    Choose your class to define your starting abilities:`
  );
  const classes = [
    {
      key: 'Fighter',
      desc: 'Tough frontliner. High AC and solid weapon attacks.',
      setup: () => ({
        cls: 'Fighter',
        maxHp: 12, hp: 12,
        ac: 16,
        profBonus: 2,
        strMod: 3, dexMod: 1, chaMod: -1,
        attackBonus: 5,
        damageExpr: '1d8+3',
        inventory: ['Longsword']
      })
    },
    {
      key: 'Rogue',
      desc: 'Agile skirmisher. Better at sneaking and finesse attacks.',
      setup: () => ({
        cls: 'Rogue',
        maxHp: 10, hp: 10,
        ac: 14,
        profBonus: 2,
        strMod: 0, dexMod: 3, chaMod: 0,
        attackBonus: 4,
        damageExpr: '1d6+3',
        inventory: ['Dagger']
      })
    },
    {
      key: 'Wizard',
      desc: 'Fragile but powerful. Uses magic to strike from afar.',
      setup: () => ({
        cls: 'Wizard',
        maxHp: 8, hp: 8,
        ac: 12,
        profBonus: 2,
        strMod: -1, dexMod: 1, chaMod: 2,
        attackBonus: 2,
        damageExpr: '1d10+1',
        inventory: ['Spellbook']
      })
    }
  ];
  choicesEl.innerHTML = '';
  classes.forEach(c => {
    const btn = document.createElement('button');
    btn.textContent = `${c.key} — ${c.desc}`;
    btn.onclick = () => {
      // Apply class setup, preserve name and gold if any
      const base = c.setup();
      state.character = {
        ...state.character,
        ...base,
        gold: state.character.gold || 0,
      };
      renderHUD();
      clearDice();
      enterDungeon();
    };
    choicesEl.appendChild(btn);
  });
}

// --- MAP / MOVEMENT ---
function generateMap(size = 5) {
  const cells = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      row.push({ type: 'empty', discovered: false, cleared: false });
    }
    cells.push(row);
  }
  const mid = Math.floor(size / 2);
  cells[mid][mid].type = 'start';
  if (mid+1 < size) cells[mid][mid+1].type = 'goblin';
  if (mid-1 >= 0) cells[mid-1][mid].type = 'trap';
  cells[size-1][size-1].type = 'treasure';
  return cells;
}

function renderMap() {
  if (!state.map) { if (mapEl) mapEl.innerHTML = ''; return; }
  const size = state.map.length;
  mapEl.innerHTML = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cellEl = document.createElement('div');
      cellEl.className = 'cell';
      const cell = state.map[y][x];
      if (cell.discovered) cellEl.classList.add('discovered');
      if (cell.type !== 'empty') {
        cellEl.classList.add('special');
        cellEl.classList.add(cell.type);
      }
      if (state.pos && state.pos.x === x && state.pos.y === y) cellEl.classList.add('player');
      mapEl.appendChild(cellEl);
    }
  }
  renderLegend();
  renderQuests();
}

function inBounds(x, y) {
  const size = state.map.length;
  return x >= 0 && y >= 0 && x < size && y < size;
}

function movementOptions() {
  if (!state.map) return [];
  const opts = [];
  const dirs = [
    { text: 'Go North', dx: 0, dy: -1 },
    { text: 'Go South', dx: 0, dy: 1 },
    { text: 'Go West', dx: -1, dy: 0 },
    { text: 'Go East', dx: 1, dy: 0 },
  ];
  dirs.forEach(d => {
    const nx = state.pos.x + d.dx, ny = state.pos.y + d.dy;
    if (inBounds(nx, ny)) {
      opts.push({ text: d.text, action: () => moveTo(nx, ny) });
    }
  });
  return opts;
}

function canMove(dx, dy) {
  const nx = state.pos.x + dx, ny = state.pos.y + dy;
  return inBounds(nx, ny);
}

function renderMovementControls() {
  if (!movementEl || !state.map) return;
  const nDisabled = !canMove(0, -1);
  const sDisabled = !canMove(0, 1);
  const wDisabled = !canMove(-1, 0);
  const eDisabled = !canMove(1, 0);
  movementEl.innerHTML = `
    <button id="move-n" ${nDisabled ? 'disabled' : ''}>N</button>
    <button id="move-w" ${wDisabled ? 'disabled' : ''}>W</button>
    <button id="move-e" ${eDisabled ? 'disabled' : ''}>E</button>
    <button id="move-s" ${sDisabled ? 'disabled' : ''}>S</button>
  `;
  const bind = (id, dx, dy, disabled) => {
    const btn = document.getElementById(id);
    if (btn && !disabled) btn.onclick = () => moveTo(state.pos.x + dx, state.pos.y + dy);
  };
  bind('move-n', 0, -1, nDisabled);
  bind('move-s', 0, 1, sDisabled);
  bind('move-w', -1, 0, wDisabled);
  bind('move-e', 1, 0, eDisabled);
}

function clearMovementControls() {
  if (movementEl) movementEl.innerHTML = '';
}

function enterDungeon() {
  state.stage = 'dungeon';
  state.map = generateLivelyMap(5);
  const mid = Math.floor(state.map.length / 2);
  state.pos = { x: mid, y: mid };
  state.map[state.pos.y][state.pos.x].discovered = true;
  renderLocation();
}

function moveTo(x, y) {
  state.pos = { x, y };
  state.map[y][x].discovered = true;
  clearDice();
  renderLocation();
}

function renderLocation() {
  const cell = state.map[state.pos.y][state.pos.x];
  let desc = '';
  switch (cell.type) {
    case 'start':
      desc = "You stand in a dim entrance chamber. Tunnels branch in all directions.";
      break;
    case 'goblin':
      desc = cell.cleared ? "A small den with signs of a scuffle. It's quiet now." : "You hear snickers and chittering — a goblin den!";
      break;
    case 'trap':
      desc = cell.cleared ? "A sprung snare lies harmless on the ground." : "A suspicious corridor with tripwires and loose stones.";
      break;
    case 'treasure':
      desc = cell.cleared ? "An opened chest. Only splinters remain." : "A glint of gold — a treasure chest rests here.";
      break;
    default:
      desc = "A quiet, empty corridor of the warrens.";
  }
  show(desc);
  const extra = roomActions(cell);
  setChoices([...extra]);
  renderHUD();
  renderMap();
  renderMovementControls();
}

function roomActions(cell) {
  const opts = [];
  if (cell.type === 'goblin' && !cell.cleared) {
    opts.push({ text: "Confront the goblin", action: () => {
      goblinBattle(() => {
        cell.cleared = true;
        questEvent('goblinCleared');
        renderLocation();
      });
    }});
  }
  if (cell.type === 'npc' && !cell.cleared) {
    opts.push({ text: "Talk to the wanderer", action: () => {
      const lines = [
        "The torchlight plays tricks here. Trust your ears as much as your eyes.",
        "North of here I saw a chest. South... only dust and traps.",
        "You look weary—take this, on the house.",
      ];
      const said = lines[Math.floor(Math.random()*lines.length)];
      storyEl.innerHTML += `<br><i>NPC:</i> "${said}"`;
      if (!cell.gaveGift) {
        state.character.inventory.push('Potion of Healing');
        cell.gaveGift = true;
        storyEl.innerHTML += `<br><b>The wanderer gives you a Potion of Healing.</b>`;
      }
      offerQuestsAtNPC();
      turnInQuestsAtNPC();
      renderHUD();
    }});
  }
  if (cell.type === 'building') {
    opts.push({ text: "Enter the outpost (Shop)", action: () => {
      show("A small outpost with a weary shopkeep.<br>\"Potions for 10 gold. Interested?\"");
      clearMovementControls();
      setChoices([
        { text: "Buy Potion (10g)", action: () => {
          if (state.character.gold >= 10) {
            state.character.gold -= 10;
            state.character.inventory.push('Potion of Healing');
            storyEl.innerHTML += "<br><b>You purchase a Potion of Healing.</b>";
          } else {
            storyEl.innerHTML += "<br><i>You don't have enough gold.</i>";
          }
          renderHUD();
          setChoices([{ text: "Leave", action: renderLocation }]);
        }},
        { text: "Deliver Healing Herb", action: () => {
          const idx = state.character.inventory.indexOf('Healing Herb');
          if (idx >= 0) {
            state.character.inventory.splice(idx, 1);
            storyEl.innerHTML += "<br><b>You deliver the herb. The shopkeep rewards you 12 gold.</b>";
            state.character.gold += 12;
            completeQuest('herb_delivery');
          } else {
            storyEl.innerHTML += "<br><i>You don't have the herb yet.</i>";
          }
          renderHUD();
          setChoices([{ text: "Leave", action: renderLocation }]);
        }},
        { text: "Leave", action: renderLocation }
      ]);
      renderHUD();
    }});
  }
  if (cell.type === 'plant' && !cell.cleared) {
    opts.push({ text: "Forage the fungi", action: () => {
      const rollRes = roll('1d4');
      if (rollRes >= 3) {
        state.character.hp = Math.min(state.character.maxHp, state.character.hp + rollRes);
        storyEl.innerHTML += `<br><b>You find healing mushrooms and recover ${rollRes} HP.</b>`;
      } else {
        storyEl.innerHTML += `<br><i>Nothing useful here.</i>`;
      }
      if (Math.random() < 0.5) {
        state.character.inventory.push('Healing Herb');
        storyEl.innerHTML += `<br><b>You gather a Healing Herb.</b>`;
        acceptQuestIfAvailable('herb_delivery');
        questEvent('herbGathered');
      }
      cell.cleared = true;
      renderHUD();
    }});
  }
  if (cell.type === 'trap' && !cell.cleared) {
    opts.push({ text: "Try to disarm the trap", action: () => {
      const dex = typeof state.character.dexMod === 'number' ? state.character.dexMod : 2;
      const res = narrateRoll('Disarm trap (Dex, DC 12)', `1d20+${dex}`);
      if (res >= 12) {
        storyEl.innerHTML += "<br><b>You carefully disarm the trap.</b>";
        cell.cleared = true;
      } else {
        const dmg = roll('1d6');
        state.character.hp = Math.max(0, state.character.hp - dmg);
        storyEl.innerHTML += `<br><b>The trap springs! You take ${dmg} damage.</b>`;
        if (state.character.hp <= 0) {
          setChoices([{ text: "Restart", action: intro }]);
          renderHUD();
          return;
        }
      }
      renderHUD();
    }});
  }
  if (cell.type === 'satchel' && !cell.cleared) {
    opts.push({ text: "Recover the Lost Satchel", action: () => {
      storyEl.innerHTML += "<br><b>You recover a worn leather satchel with initials „E.K.”</b>";
      state.character.inventory.push('Lost Satchel');
      cell.cleared = true;
      questEvent('satchelFound');
      renderHUD();
    }});
  }
  if (cell.type === 'treasure' && !cell.cleared) {
    opts.push({ text: "Open the chest", action: () => {
      storyEl.innerHTML += "<br><b>You open the chest and find 15 gold and a potion!</b>";
      state.character.gold += 15;
      state.character.inventory.push('Potion of Healing');
      cell.cleared = true;
      renderHUD();
    }});
  }
  return opts;
}

function renderLegend() {
  if (!legendEl) return;
  legendEl.innerHTML = `
    <div class="item"><span class="swatch" style="background:#4a3b35"></span> Start</div>
    <div class="item"><span class="swatch" style="background:#7a3b34"></span> Goblin</div>
    <div class="item"><span class="swatch" style="background:#6a4e2e"></span> Trap</div>
    <div class="item"><span class="swatch" style="background:#8b6b2a"></span> Treasure</div>
    <div class="item"><span class="swatch" style="background:#355b7a"></span> NPC</div>
    <div class="item"><span class="swatch" style="background:#3f6a4e"></span> Building</div>
    <div class="item"><span class="swatch" style="background:#2f6a3a"></span> Plants</div>
    <div class="item"><span class="swatch" style="background:#5c3a7a"></span> Satchel</div>
  `;
}

// generate a map with mixed POIs
function generateLivelyMap(size = 5) {
  const cells = generateMap(size);
  const rng = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  // sprinkle features
  const features = ['npc','building','plant','plant','npc','plant'];
  features.forEach(() => {
    const x = rng(0, size-1);
    const y = rng(0, size-1);
    // avoid start
    if (cells[y][x].type === 'start') return;
    cells[y][x].type = features[rng(0, features.length-1)];
  });
  // place one satchel quest target
  let placed = false;
  for (let attempts = 0; attempts < 20 && !placed; attempts++) {
    const x = rng(0, size-1), y = rng(0, size-1);
    if (cells[y][x].type === 'empty') {
      cells[y][x].type = 'satchel';
      placed = true;
    }
  }
  return cells;
}

// --- QUESTS ---
function ensureQuestState() {
  if (!state.quests) state.quests = [];
}
function hasQuest(id) {
  ensureQuestState();
  return state.quests.some(q => q.id === id);
}
function acceptQuest(q) {
  ensureQuestState();
  if (!hasQuest(q.id)) {
    state.quests.push({ ...q, status: 'active', progress: q.progress || {} });
    storyEl.innerHTML += `<br><b>New Quest:</b> ${q.title}`;
    renderQuests();
  }
}
function acceptQuestIfAvailable(id) {
  ensureQuestState();
  // helper if we auto-accept from events; currently unused for id lookup
}
function completeQuest(id) {
  ensureQuestState();
  const q = state.quests.find(q => q.id === id);
  if (q && q.status !== 'completed') {
    q.status = 'completed';
    storyEl.innerHTML += `<br><b>Quest Completed:</b> ${q.title}`;
    renderQuests();
  }
}
function questEvent(kind) {
  ensureQuestState();
  // goblin clear quest
  const gq = state.quests.find(q => q.id === 'goblin_threat' && q.status === 'active');
  if (gq && kind === 'goblinCleared') {
    gq.progress.cleared = (gq.progress.cleared || 0) + 1;
    if (gq.progress.cleared >= 2) {
      storyEl.innerHTML += "<br><b>Return to the wanderer with news of your victory.</b>";
    }
    renderQuests();
  }
  // satchel found
  const sq = state.quests.find(q => q.id === 'lost_satchel' && q.status === 'active');
  if (sq && kind === 'satchelFound') {
    sq.progress.found = true;
    renderQuests();
  }
  // herb gathered
  const hq = state.quests.find(q => q.id === 'herb_delivery' && q.status === 'active');
  if (hq && kind === 'herbGathered') {
    hq.progress.herb = true;
    renderQuests();
  }
}
function offerQuestsAtNPC() {
  // Offer up to two quests if not already taken
  if (!hasQuest('lost_satchel')) {
    acceptQuest({
      id: 'lost_satchel',
      title: 'Lost Satchel',
      desc: 'Find the satchel with initials E.K. somewhere in the warrens, and return it.',
      progress: { found: false }
    });
  }
  if (!hasQuest('goblin_threat')) {
    acceptQuest({
      id: 'goblin_threat',
      title: 'Goblin Threat',
      desc: 'Clear out 2 goblin dens and report back.',
      progress: { cleared: 0, goal: 2 }
    });
  }
  if (!hasQuest('herb_delivery')) {
    acceptQuest({
      id: 'herb_delivery',
      title: 'Herb Delivery',
      desc: 'Gather a Healing Herb from a fungus patch and deliver it to the outpost.',
      progress: { herb: false }
    });
  }
}
function turnInQuestsAtNPC() {
  // Satchel turn-in
  if (hasQuest('lost_satchel')) {
    const q = state.quests.find(q => q.id === 'lost_satchel');
    if (q.status === 'active' && q.progress.found) {
      const idx = state.character.inventory.indexOf('Lost Satchel');
      if (idx >= 0) {
        state.character.inventory.splice(idx, 1);
        storyEl.innerHTML += "<br><b>You return the satchel. The wanderer thanks you with 20 gold.</b>";
        state.character.gold += 20;
        completeQuest('lost_satchel');
        renderHUD();
      }
    }
  }
  // Goblin threat turn-in
  if (hasQuest('goblin_threat')) {
    const q = state.quests.find(q => q.id === 'goblin_threat');
    if (q.status === 'active' && (q.progress.cleared || 0) >= 2) {
      storyEl.innerHTML += "<br><b>You report your success. The wanderer rewards you with a Potion and 10 gold.</b>";
      state.character.gold += 10;
      state.character.inventory.push('Potion of Healing');
      completeQuest('goblin_threat');
      renderHUD();
    }
  }
}
function renderQuests() {
  if (!questsEl) return;
  ensureQuestState();
  if (!state.quests.length) {
    questsEl.innerHTML = '';
    return;
  }
  const items = state.quests.map(q => {
    let progressText = '';
    if (q.id === 'goblin_threat') progressText = ` (${q.progress.cleared || 0}/2)`;
    if (q.id === 'lost_satchel') progressText = q.progress.found ? ' (found)' : ' (not found)';
    if (q.id === 'herb_delivery') progressText = q.progress.herb ? ' (gathered)' : ' (not gathered)';
    return `<div class="q-item ${q.status === 'completed' ? 'completed' : ''}">- ${q.title}${progressText}</div>`;
  }).join('');
  questsEl.innerHTML = `<div class="q-title">Quests</div>${items}`;
}

// --- GAME LOGIC ---

function intro() {
  state.stage = 'intro';
  state.character = {
    name: 'Adventurer',
    hp: 10,
    maxHp: 10,
    ac: 13,
    gold: 0,
    inventory: [],
    cls: '',
    profBonus: 2,
    strMod: 0, dexMod: 0, chaMod: 0,
    attackBonus: 5,
    damageExpr: '1d8+3'
  };
  show(
    `<b>A Simple Dungeon Awaits...</b><br>
    You stand before the crumbling entrance of the <b>Goblin Warrens</b>, sword in hand.
    <br><br>
    What is your name?`
  );
  choicesEl.innerHTML = '';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = '';
  input.placeholder = "Enter your name";
  choicesEl.appendChild(input);
  const btn = document.createElement('button');
  btn.textContent = "Begin Adventure";
  btn.onclick = () => {
    state.character.name = input.value || 'Adventurer';
    clearDice();
    chooseClass();
  };
  choicesEl.appendChild(btn);
  renderHUD();
}

function firstRoom() {
  state.stage = 'firstRoom';
  show(
    `Brave <b>${state.character.name}</b>, you step into torchlit darkness. You hear <i>snickering</i> from a side tunnel.<br><br>
    <b>What will you do?</b>`
  );
  setChoices([
    { text: "Draw your sword and advance", action: goblinEncounter },
    { text: "Sneak quietly along the wall", action: sneakTest },
    { text: "Flee!", action: gameOver }
  ]);
  clearDice();
  renderHUD();
}

function sneakTest() {
  const dex = typeof state.character.dexMod === 'number' ? state.character.dexMod : 2;
  const result = narrateRoll(`Sneak check (Dex, DC 12)`, `1d20+${dex}`);
  if (result >= 12) {
    setTimeout(() => {
      show("You slink past a dozing goblin unseen. You discover a pouch (10 gold)! <br>You press deeper...");
      state.character.gold += 10;
      setChoices([{ text: "Continue onward", action: nextRoom }]);
      clearDice();
      renderHUD();
    }, 950);
  } else {
    setTimeout(() => {
      show("You stumble, kicking a rock! A goblin leaps at you, dagger drawn!");
      setChoices([{ text: "Fight!", action: goblinBattle }]);
    }, 950);
  }
}

function goblinEncounter() {
  show("A mischievous goblin leaps from the shadows, ready to fight!<br>");
  setChoices([{ text: "Fight!", action: goblinBattle }]);
  clearDice();
  renderHUD();
  clearMovementControls();
}

function goblinBattle(onVictory) {
  let goblin = { hp: 6, ac: 12 };
  clearMovementControls();
  function playerTurn() {
    show(`Your HP: ${state.character.hp}/${state.character.maxHp}<br>Goblin HP: ${goblin.hp}<br><br>You can:`);
    setChoices([
      { text: "Attack with sword", action: attackGoblin },
      { text: "Try to Intimidate", action: intimidateGoblin }
    ]);
    clearDice();
    renderHUD();
  }
  function attackGoblin() {
    const atkBonus = typeof state.character.attackBonus === 'number' ? state.character.attackBonus : 5;
    const atk = narrateRoll(`Attack (d20+${atkBonus})`, `1d20+${atkBonus}`);
    if (atk >= goblin.ac) {
      let dmg = roll(state.character.damageExpr || '1d8+3');
      goblin.hp -= dmg;
      storyEl.innerHTML += `<br><b>You hit for ${dmg} damage!</b><br>`;
      if (goblin.hp <= 0) {
        setTimeout(() => {
          show("The goblin collapses! You loot 5 gold.");
          state.character.gold += 5;
          setChoices([{ text: "Continue", action: () => { if (onVictory) onVictory(); else renderLocation(); } }]);
          clearDice();
          renderHUD();
        }, 900);
        return;
      }
    } else {
      storyEl.innerHTML += `<br>You miss!<br>`;
    }
    setTimeout(enemyTurn, 900);
  }
  function intimidateGoblin() {
    const chaMod = typeof state.character.chaMod === 'number' ? state.character.chaMod : -1;
    const cha = narrateRoll('Charisma (Intimidate) check', `1d20+${chaMod}`);
    if (cha > 14) {
      show("The goblin flees in terror, dropping 3 gold! You stand victorious.");
      state.character.gold += 3;
      setChoices([{ text: "Continue", action: () => { if (onVictory) onVictory(); else renderLocation(); } }]);
      clearDice();
      renderHUD();
    } else {
      storyEl.innerHTML += "<br><i>It is unimpressed...</i><br>";
      setTimeout(enemyTurn, 700);
    }
  }
  function enemyTurn() {
    let atk = roll('1d20+4');
    if (atk >= state.character.ac) {
      let dmg = roll('1d6+2');
      state.character.hp -= dmg;
      storyEl.innerHTML += `<br><b>The goblin slashes you for ${dmg}!</b>`;
      diceEl.textContent = `Goblin attack roll: ${atk} vs AC ${state.character.ac}`;
      if (state.character.hp <= 0) {
        setTimeout(() => { show("You fall, defeated. <b>Game Over!</b>"); setChoices([{ text: "Restart", action: intro }]); clearDice(); }, 900);
        return;
      }
    } else {
      storyEl.innerHTML += "<br><i>The goblin's dagger misses you!</i>";
      diceEl.textContent = `Goblin attack roll: ${atk} vs AC ${state.character.ac}`;
    }
    setTimeout(playerTurn, 950);
    renderHUD();
  }
  playerTurn();
}

function nextRoom() {
  state.character.gold += 10;
  state.character.inventory.push('Potion of Healing');
  show("You find the treasure chest of the Goblin Warrens! <br><b>Victory!</b> Coins, a potion, and a sense of adventure await you.");
  setChoices([{ text: "Play Again", action: intro }]);
  clearDice();
  renderHUD();
}

function gameOver() {
  show("You flee the dungeon, adventure left unfinished.<br><b>Game Over.</b>");
  setChoices([{ text: "Restart", action: intro }]);
  clearDice();
  renderHUD();
}

// --- START GAME ---
intro();