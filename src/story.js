// ── Fantasy quest storyline engine ──────────────────────────────
// The narrative reacts to the hero's state: remaining lives (health),
// current streak (combo), and overall accuracy. Acts are mapped onto
// the quiz questions, with the final question always being the boss.

export const HERO_MAX_LIVES = 3;

// The journey's locations. The last act is always the final boss.
export const acts = [
  { id: "woods", name: "The Whispering Woods", emoji: "🌲" },
  { id: "caverns", name: "The Ember Caverns", emoji: "🔥" },
  { id: "frost", name: "Frostspire Pass", emoji: "❄️" },
  { id: "keep", name: "Shadowkeep", emoji: "🏰", boss: true },
];

// The opening scene, shown before the first trial.
export function getIntro(heroName) {
  const hero = heroName?.trim() || "traveler";
  return {
    emoji: "📜",
    name: "The Summons",
    sceneId: "woods",
    lines: [
      `A raven drops a sealed letter at your feet, ${hero}.`,
      "The kingdom of Aldermoor is dying. The Shadow King has stolen the Sunstone, and an unnatural night creeps across the land.",
      "Only one who can pass the ancient Trials may reach his keep and reclaim the light.",
      "You take up your blade. The path begins at the edge of the Whispering Woods…",
    ],
    cta: "Begin the Quest",
  };
}

// Which act a given question belongs to. Last question = boss.
export function actIndexForQuestion(qIndex, total) {
  const numActs = acts.length;
  if (qIndex === total - 1) return numActs - 1; // boss
  const nonBoss = Math.max(1, total - 1);
  const perAct = Math.ceil(nonBoss / (numActs - 1));
  return Math.min(numActs - 2, Math.floor(qIndex / perAct));
}

// Scene shown when the hero ENTERS a new act. Reacts to current state.
export function getActScene(actIndex, state) {
  const act = acts[actIndex];
  const { lives, streak } = state;
  const wounded = lives <= 1;

  const scenes = {
    woods: {
      lines: [
        "Mist coils between ancient trunks. Eyes glint in the dark.",
        "A voice echoes from the roots: \"Answer truly, or be lost here forever.\"",
      ],
    },
    caverns: {
      lines: wounded
        ? [
            "You stagger into the Ember Caverns, blood on your brow.",
            "Heat presses against your wounds. The molten dark tests the desperate.",
          ]
        : [
            "The trees give way to glowing tunnels of molten rock.",
            "Salamanders watch from the embers, waiting to see if you are worthy of passage.",
          ],
    },
    frost: {
      lines: streak >= 3
        ? [
            "You crest into Frostspire Pass wreathed in momentum — the very air hums with your resolve.",
            "The frost-wardens bow their heads. Even the cold respects a hero on fire.",
          ]
        : [
            "A bitter wind howls through the spires of blue ice.",
            "Each step is a question; each wrong answer, a crack beneath your feet.",
          ],
    },
    keep: {
      lines: wounded
        ? [
            "The gates of Shadowkeep groan open. You are battered, but you are here.",
            "Upon his throne of obsidian, the Shadow King rises. \"You should not have lived this long.\"",
            "This is the final trial. Everything rests on what comes next.",
          ]
        : [
            "Shadowkeep looms — a fortress that swallows the stars.",
            "The Shadow King turns, the stolen Sunstone burning at his chest.",
            "\"So. The Trials sent me a champion. Let us see what you are made of.\"",
          ],
    },
  };

  return {
    emoji: act.emoji,
    name: act.name,
    sceneId: act.id,
    boss: !!act.boss,
    lines: scenes[act.id].lines,
    cta: act.boss ? "Face the Shadow King" : "Press onward",
  };
}

// One-line reaction shown after each answer.
export function getReaction(correct, state) {
  const { lives, streak } = state;
  if (correct) {
    if (streak >= 4) return "⚔️ A perfect strike! The enemy reels before your unbroken combo!";
    if (streak === 3) return "✨ Three true blows in a row — you feel the Trials' favor.";
    return "🗡️ Your answer rings true. The path opens.";
  }
  if (lives <= 0) return "💀 The blow lands hard. You sink to your knees…";
  if (lives === 1) return "🩸 A grievous wound! One more mistake and your quest ends here.";
  return "💢 Wrong! The trial wounds you. Steel yourself.";
}

// The branching ending, decided by final state.
export function getEnding(state) {
  const { correct, total, lives, bestStreak, defeated } = state;
  const pct = total ? correct / total : 0;

  if (defeated) {
    return {
      tier: "defeat",
      emoji: "💀",
      title: "You Fell in Battle",
      sceneId: "keep",
      lines: [
        "Your strength gives out before the throne. The darkness rushes in.",
        "But legends are not made in a single life. The Trials will remember you…",
        "Rise again, champion. Aldermoor still waits.",
      ],
    };
  }

  if (pct >= 0.9 && lives === HERO_MAX_LIVES) {
    return {
      tier: "legendary",
      emoji: "👑",
      title: "Legend of Aldermoor",
      sceneId: "keep",
      mood: "victory",
      lines: [
        "Untouched and unbroken, you shatter the Shadow King's hold.",
        "The Sunstone blazes back to life, and dawn floods the kingdom for the first time in a hundred years.",
        "Bards will sing your name for a thousand years. You are the stuff of myth.",
      ],
    };
  }

  if (pct >= 0.6) {
    return {
      tier: lives <= 1 ? "pyrrhic" : "hero",
      emoji: lives <= 1 ? "🩸" : "🛡️",
      title: lives <= 1 ? "A Hard-Won Dawn" : "Hero of the Realm",
      sceneId: "keep",
      mood: "victory",
      lines:
        lives <= 1
          ? [
              "Bloodied and barely standing, you drive your blade home.",
              "The Shadow King falls. You won — but the scars of this night will never fully fade.",
              "Aldermoor is saved, and you paid dearly for it.",
            ]
          : [
              "With steady resolve you best the Shadow King and seize the Sunstone.",
              "Light returns to the land. The people line the roads to cheer your name.",
              "You are no longer a traveler. You are a hero.",
            ],
    };
  }

  return {
    tier: "survivor",
    emoji: "🌫️",
    title: "The Long Road Home",
    sceneId: "frost",
    lines: [
      "The Shadow King slips away into the dark, the Sunstone still in his grasp.",
      "You survived the Trials — but the quest is unfinished.",
      "You'll need to be sharper when next you walk this road.",
    ],
  };
}
