export interface DevUnitSpec {
  dexId: number;
  level: number;
  ability: string;
  moveSlug: string;
  x: number;
  y: number;
  isBoss?: boolean;
  heldItems?: Array<{ templateId: string; level: number }>;
}

export interface DevTestStageDef {
  id: string;
  title: string;
  subtitle: string;
  expects: string[];
  allies: DevUnitSpec[];
  enemies: DevUnitSpec[];
}

export const DEV_TEST_STAGES: DevTestStageDef[] = [
  {
    id: "dev_sun_synergy",
    title: "☀️ Clima Sol + Sinergias + Intimidate + Dash",
    subtitle: "Ninetales (Drought), Venusaur (Chlorophyll) + Solar Beam, Charizard (Solar Power) vs Gyarados (Intimidate), Snorlax (Thick Fat) & Blastoise (Surf)",
    expects: ["SUN weather", "Intimidate ATK -1", "Solar Power HP drain", "WaveMotionAction & DashAction"],
    allies: [
      { dexId: 38, level: 50, ability: "Drought", moveSlug: "flamethrower", x: 2, y: 5 },
      { dexId: 3, level: 50, ability: "Chlorophyll", moveSlug: "solar_beam", x: 4, y: 3 },
      { dexId: 6, level: 50, ability: "Solar Power", moveSlug: "flamethrower", x: 4, y: 7 },
    ],
    enemies: [
      { dexId: 130, level: 50, ability: "Intimidate", moveSlug: "waterfall", x: 10, y: 5 },
      { dexId: 143, level: 50, ability: "Thick Fat", moveSlug: "body_slam", x: 10, y: 3 },
      { dexId: 9, level: 50, ability: "Rain Dish", moveSlug: "surf", x: 11, y: 7 },
    ],
  },
  {
    id: "dev_friendly_fire_aoe",
    title: "💥 Fogo Amigo + AoE + Levitate + Sturdy + Wonder Guard",
    subtitle: "Golem (Earthquake) + Haunter (Levitate/Sludge Bomb) + Pikachu (Static) + Houndoom (Flame Burst) vs Geodude (Sturdy), Vaporeon (Water Absorb/Surf), Shedinja (Wonder Guard) & Skarmory (Weak Armor/Brave Bird)",
    expects: ["Multi-target AoE", "Friendly fire", "Levitate immunity", "Sturdy 1 HP", "Wonder Guard"],
    allies: [
      { dexId: 76, level: 50, ability: "Sturdy", moveSlug: "earthquake", x: 5, y: 5 },
      { dexId: 93, level: 50, ability: "Levitate", moveSlug: "sludge_bomb", x: 4, y: 4 },
      { dexId: 25, level: 50, ability: "Static", moveSlug: "thunderbolt", x: 6, y: 5 },
      { dexId: 229, level: 50, ability: "Flash Fire", moveSlug: "flame_burst", x: 3, y: 6 },
    ],
    enemies: [
      { dexId: 74, level: 50, ability: "Sturdy", moveSlug: "earthquake", x: 9, y: 5 },
      { dexId: 134, level: 50, ability: "Water Absorb", moveSlug: "surf", x: 9, y: 3 },
      { dexId: 292, level: 50, ability: "Wonder Guard", moveSlug: "shadow_claw", x: 10, y: 6 },
      { dexId: 227, level: 50, ability: "Weak Armor", moveSlug: "brave_bird", x: 10, y: 4 },
    ],
  },
  {
    id: "dev_weather_clash",
    title: "🏜️❄️ Areia vs Granizo + Lava Plume + Magic Guard",
    subtitle: "Tyranitar (Sand Stream) + Garchomp (Rough Skin) + Alakazam (Magic Guard) vs Abomasnow (Snow Warning) + Magmar (Flame Body/Lava Plume) + Breloom (Effect Spore) + Metagross (Clear Body)",
    expects: ["Sandstorm/Hail chip", "Magic Guard immunity", "Lava Plume AROUND AoE", "Rough Skin / Flame Body / Clear Body"],
    allies: [
      { dexId: 248, level: 50, ability: "Sand Stream", moveSlug: "rock_slide", x: 3, y: 5 },
      { dexId: 445, level: 50, ability: "Rough Skin", moveSlug: "dragon_claw", x: 5, y: 4 },
      { dexId: 65, level: 50, ability: "Magic Guard", moveSlug: "psychic", x: 3, y: 7 },
    ],
    enemies: [
      { dexId: 460, level: 50, ability: "Snow Warning", moveSlug: "ice_beam", x: 10, y: 5 },
      { dexId: 126, level: 50, ability: "Flame Body", moveSlug: "lava_plume", x: 9, y: 4 },
      { dexId: 286, level: 50, ability: "Effect Spore", moveSlug: "mach_punch", x: 9, y: 6 },
      { dexId: 376, level: 50, ability: "Clear Body", moveSlug: "meteor_mash", x: 11, y: 5 },
    ],
  },
  {
    id: "dev_reactive_held_items",
    title: "🎒 Held Items Reativos (Sash, Life Orb, Balloon, Sitrus, Lum)",
    subtitle: "Pikachu (Focus Sash + Air Balloon), Alakazam (Life Orb +25), Snorlax (Sitrus + Lum Berry) vs Golem (Earthquake), Ninetales (Lava Plume) & Gengar (Sludge Bomb)",
    expects: ["FOCUS SASH", "INVULNERÁVEL!", "LIFE ORB -", "AIR BALLOON!", "SITRUS +", "LUM BERRY!"],
    allies: [
      {
        dexId: 25,
        level: 45,
        ability: "Static",
        moveSlug: "thunderbolt",
        x: 4,
        y: 5,
        heldItems: [
          { templateId: "reactive_focus_sash", level: 15 },
          { templateId: "reactive_air_balloon", level: 10 },
        ],
      },
      {
        dexId: 65,
        level: 50,
        ability: "Synchronize",
        moveSlug: "psychic",
        x: 3,
        y: 3,
        heldItems: [{ templateId: "reactive_life_orb", level: 25 }],
      },
      {
        dexId: 143,
        level: 50,
        ability: "Thick Fat",
        moveSlug: "body_slam",
        x: 5,
        y: 6,
        heldItems: [
          { templateId: "reactive_sitrus_berry", level: 15 },
          { templateId: "reactive_lum_berry", level: 15 },
        ],
      },
    ],
    enemies: [
      { dexId: 76, level: 55, ability: "Sturdy", moveSlug: "earthquake", x: 8, y: 5 },
      { dexId: 38, level: 52, ability: "Flash Fire", moveSlug: "lava_plume", x: 9, y: 4 },
      { dexId: 94, level: 54, ability: "Levitate", moveSlug: "sludge_bomb", x: 8, y: 6 },
    ],
  },
  {
    id: "dev_reactive_held_items_2",
    title: "🎒 Held Items Reativos II (Crit, Quick Claw, King's Rock, Orbs, White Herb, Big Root, Bright Powder)",
    subtitle: "Scyther (Scope+Razor+Quick Claw), Breloom (Toxic Orb+Big Root), Arcanine (Flame Orb+White Herb+Bright Powder), Starmie (Expert Belt+King's Rock) vs Gyarados, Rhydon & Machamp",
    expects: ["FLAME ORB!", "TOXIC ORB!", "WHITE HERB!", "QUICK CLAW!", "CRIT ", "RECUOU!", "ESQUIVOU!"],
    allies: [
      {
        dexId: 123,
        level: 50,
        ability: "Technician",
        moveSlug: "slash",
        x: 4,
        y: 4,
        heldItems: [
          { templateId: "reactive_scope_lens", level: 25 },
          { templateId: "reactive_razor_claw", level: 25 },
          { templateId: "reactive_quick_claw", level: 26 },
        ],
      },
      {
        dexId: 286,
        level: 50,
        ability: "Poison Heal",
        moveSlug: "drain_punch",
        x: 5,
        y: 5,
        heldItems: [
          { templateId: "reactive_toxic_orb", level: 20 },
          { templateId: "reactive_big_root", level: 20 },
        ],
      },
      {
        dexId: 59,
        level: 50,
        ability: "Intimidate",
        moveSlug: "flamethrower",
        x: 5,
        y: 6,
        heldItems: [
          { templateId: "reactive_flame_orb", level: 20 },
          { templateId: "reactive_white_herb", level: 26 },
          { templateId: "reactive_bright_powder", level: 26 },
        ],
      },
      {
        dexId: 121,
        level: 50,
        ability: "Natural Cure",
        moveSlug: "surf",
        x: 3,
        y: 5,
        heldItems: [
          { templateId: "reactive_expert_belt", level: 25 },
          { templateId: "reactive_kings_rock", level: 26 },
        ],
      },
    ],
    enemies: [
      { dexId: 130, level: 54, ability: "Intimidate", moveSlug: "waterfall", x: 8, y: 5 },
      { dexId: 112, level: 54, ability: "Rock Head", moveSlug: "rock_slide", x: 7, y: 4 },
      { dexId: 68, level: 54, ability: "Guts", moveSlug: "dynamic_punch", x: 7, y: 6 },
    ],
  },
  {
    id: "dev_reactive_held_items_3",
    title: "🪨 Quebra-Imunidade & Pedras de Clima (Iron Ball, Smooth Rock, Breakers)",
    subtitle: "Golem (Iron Ball), Machamp (Cleanse Tag + Smooth Rock), Pikachu (Electirizer), Nidoking (Poison Barb), Tyranitar (Sand Stream + Smooth Rock) vs Gengar, Skarmory & Rhydon (Air Balloon)",
    expects: ["SANDSTORM!", "SPE -1", "PSN!", "Gengar hits", "Skarmory hits", "Rhydon Electric hits", "0 AREIA chip on Machamp"],
    allies: [
      {
        dexId: 76,
        level: 50,
        ability: "Sturdy",
        moveSlug: "earthquake",
        x: 5,
        y: 5,
        heldItems: [{ templateId: "reactive_iron_ball", level: 20 }],
      },
      {
        dexId: 68,
        level: 50,
        ability: "No Guard",
        moveSlug: "cross_chop",
        x: 5,
        y: 3,
        heldItems: [
          { templateId: "reactive_break_ghost", level: 20 },
          { templateId: "reactive_smooth_rock", level: 20 },
        ],
      },
      {
        dexId: 25,
        level: 50,
        ability: "Static",
        moveSlug: "thunderbolt",
        x: 3,
        y: 6,
        heldItems: [
          { templateId: "reactive_break_ground", level: 20 },
          { templateId: "reactive_smooth_rock", level: 20 },
        ],
      },
      {
        dexId: 34,
        level: 50,
        ability: "Poison Point",
        moveSlug: "sludge_bomb",
        x: 3,
        y: 4,
        heldItems: [{ templateId: "reactive_break_steel", level: 20 }],
      },
      {
        dexId: 248,
        level: 50,
        ability: "Sand Stream",
        moveSlug: "rock_slide",
        x: 4,
        y: 7,
        heldItems: [{ templateId: "reactive_smooth_rock", level: 20 }],
      },
    ],
    enemies: [
      { dexId: 94, level: 52, ability: "Levitate", moveSlug: "shadow_ball", x: 8, y: 3 },
      { dexId: 227, level: 52, ability: "Sturdy", moveSlug: "steel_wing", x: 8, y: 5 },
      {
        dexId: 112,
        level: 52,
        ability: "Rock Head",
        moveSlug: "rock_slide",
        x: 8,
        y: 7,
        heldItems: [{ templateId: "reactive_air_balloon", level: 15 }],
      },
    ],
  },
  {
    id: "dev_ultimates_energy",
    title: "⚡ Ultimates + Barra de Energia (Blast Burn, Soft-Boiled, Sunny Day, Swords Dance)",
    subtitle: "Charizard (Energy Root + Blast Burn), Chansey (Cell Battery + Soft-Boiled), Bellossom (Heat Rock + Sunny Day), Scyther (Energy Root + Swords Dance) vs Blastoise, Snorlax & Gyarados",
    expects: ["⚡ BLAST BURN!", "⚡ SOFT-BOILED!", "⚡ SUNNY DAY!", "⚡ SWORDS DANCE!", "⚡ HYDRO CANNON!", "⚡ REST!", "⚡ DRAGON DANCE!"],
    allies: [
      {
        dexId: 6,
        level: 50,
        ability: "Solar Power",
        moveSlug: "flamethrower",
        x: 3,
        y: 4,
        heldItems: [{ templateId: "reactive_energy_root", level: 20 }],
      },
      {
        dexId: 113,
        level: 50,
        ability: "Natural Cure",
        moveSlug: "pound",
        x: 3,
        y: 6,
        heldItems: [{ templateId: "reactive_cell_battery", level: 20 }],
      },
      {
        dexId: 182,
        level: 50,
        ability: "Chlorophyll",
        moveSlug: "magical_leaf",
        x: 4,
        y: 5,
        heldItems: [{ templateId: "reactive_heat_rock", level: 15 }],
      },
      {
        dexId: 123,
        level: 50,
        ability: "Technician",
        moveSlug: "quick_attack",
        x: 5,
        y: 5,
        heldItems: [{ templateId: "reactive_energy_root", level: 20 }],
      },
    ],
    enemies: [
      { dexId: 9, level: 54, ability: "Rain Dish", moveSlug: "water_gun", x: 9, y: 5 },
      { dexId: 143, level: 54, ability: "Thick Fat", moveSlug: "body_slam", x: 8, y: 4 },
      { dexId: 130, level: 54, ability: "Intimidate", moveSlug: "waterfall", x: 8, y: 6 },
    ],
  },
  {
    id: "dev_ditto_transform",
    title: "🧬 Ditto Transform (Godot Style)",
    subtitle: "Ditto transforma no inimigo mais próximo copiando sprite, stats (exceto HP), golpe e Ultimate",
    expects: ["TRANSFORMOU!"],
    allies: [
      {
        dexId: 132,
        level: 50,
        ability: "Limber",
        moveSlug: "pound",
        x: 5,
        y: 4,
      },
      {
        dexId: 143,
        level: 50,
        ability: "Thick Fat",
        moveSlug: "body_slam",
        x: 6,
        y: 5,
      },
    ],
    enemies: [
      { dexId: 6, level: 50, ability: "Solar Power", moveSlug: "flamethrower", x: 8, y: 5 },
      { dexId: 130, level: 50, ability: "Intimidate", moveSlug: "waterfall", x: 9, y: 4 },
    ],
  },
  {
    id: "dev_special_moves",
    title: "🌱 Mecânicas Especiais (Leech Seed, Magma Storm Trap, Shadow Force, Magnitude)",
    subtitle: "Venusaur (Leech Seed real com dreno/cura), Heatran (Magma Storm Trap DoT), Giratina (Shadow Force semi-invulnerável oficial) & Dugtrio (Magnitude 4–10) vs Snorlax, Blastoise & Blissey",
    expects: ["🌱 SEMEADO!", "⛓️ PRESO!", "👻 SUMIU!", "MAGNITUDE"],
    allies: [
      {
        dexId: 3,
        level: 50,
        ability: "Overgrow",
        moveSlug: "razor_leaf",
        x: 3,
        y: 5,
        heldItems: [{ templateId: "reactive_energy_root", level: 20 }],
      },
      {
        dexId: 485,
        level: 50,
        ability: "Flash Fire",
        moveSlug: "magma_storm",
        x: 4,
        y: 3,
        heldItems: [{ templateId: "reactive_energy_root", level: 15 }],
      },
      {
        dexId: 487,
        level: 50,
        ability: "Pressure",
        moveSlug: "shadow_claw",
        x: 4,
        y: 7,
        heldItems: [{ templateId: "reactive_energy_root", level: 20 }],
      },
      {
        dexId: 51,
        level: 50,
        ability: "Arena Trap",
        moveSlug: "magnitude",
        x: 5,
        y: 5,
      },
    ],
    enemies: [
      { dexId: 143, level: 55, ability: "Thick Fat", moveSlug: "body_slam", x: 9, y: 5 },
      { dexId: 9, level: 55, ability: "Torrent", moveSlug: "water_gun", x: 10, y: 3 },
      { dexId: 242, level: 55, ability: "Natural Cure", moveSlug: "pound", x: 10, y: 7 },
    ],
  },
];
