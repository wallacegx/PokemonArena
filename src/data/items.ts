export interface ItemDef {
  id: string;
  name: string;
  description: string;
  category: "BALL" | "STONE" | "EGG";
  price: number;
  catchMultiplier?: number;
  color: string;
  shortLabel: string;
  icon?: string;
  rarity?: number;
  gen?: number;
  eggTier?: 1 | 2;
}

export const ITEMS_CATALOG: Record<string, ItemDef> = {
  PokeBall: {
    id: "PokeBall",
    name: "Poké Ball",
    description: "Taxa de captura padrão (1.0x).",
    category: "BALL",
    price: 100,
    catchMultiplier: 1.0,
    color: "#e04242",
    shortLabel: "PB",
    icon: "./assets/items/item_0004.png",
  },
  GreatBall: {
    id: "GreatBall",
    name: "Great Ball",
    description: "Boa taxa de captura para rotas médias (1.5x).",
    category: "BALL",
    price: 300,
    catchMultiplier: 1.5,
    color: "#338cd9",
    shortLabel: "GB",
    icon: "./assets/items/item_0003.png",
  },
  UltraBall: {
    id: "UltraBall",
    name: "Ultra Ball",
    description: "Alta performance para Pokémon raros e bosses (2.0x).",
    category: "BALL",
    price: 600,
    catchMultiplier: 2.0,
    color: "#f5c221",
    shortLabel: "UB",
    icon: "./assets/items/item_0002.png",
  },
  FireStone: {
    id: "FireStone",
    name: "Fire Stone",
    description: "Pedra evolutiva para Vulpix, Growlithe e Eevee (Flareon).",
    category: "STONE",
    price: 1500,
    color: "#ee8130",
    shortLabel: "FS",
    icon: "./assets/items/item_0082.png",
  },
  WaterStone: {
    id: "WaterStone",
    name: "Water Stone",
    description: "Pedra evolutiva para Poliwhirl, Shellder, Staryu e Eevee (Vaporeon).",
    category: "STONE",
    price: 1500,
    color: "#6390f0",
    shortLabel: "WS",
    icon: "./assets/items/item_0084.png",
  },
  ThunderStone: {
    id: "ThunderStone",
    name: "Thunder Stone",
    description: "Pedra evolutiva para Pikachu e Eevee (Jolteon).",
    category: "STONE",
    price: 1500,
    color: "#f7d02c",
    shortLabel: "TS",
    icon: "./assets/items/item_0083.png",
  },
  LeafStone: {
    id: "LeafStone",
    name: "Leaf Stone",
    description: "Pedra evolutiva para Gloom, Weepinbell e Exeggcute.",
    category: "STONE",
    price: 1500,
    color: "#7ac74c",
    shortLabel: "LS",
    icon: "./assets/items/item_0085.png",
  },
  MoonStone: {
    id: "MoonStone",
    name: "Moon Stone",
    description: "Pedra evolutiva para Nidorina, Nidorino, Clefairy, Jigglypuff, Munna e outros.",
    category: "STONE",
    price: 1500,
    color: "#b890f0",
    shortLabel: "MS",
    icon: "./assets/items/item_0081.png",
  },
  SunStone: {
    id: "SunStone",
    name: "Sun Stone",
    description: "Pedra evolutiva para Gloom, Sunkern, Cottonee, Petilil e outros.",
    category: "STONE",
    price: 1500,
    color: "#ff9f43",
    shortLabel: "SS",
    icon: "./assets/items/sun_stone.png",
  },
  ShinyStone: {
    id: "ShinyStone",
    name: "Shiny Stone",
    description: "Pedra evolutiva para Togetic, Roselia, Minccino e outros.",
    category: "STONE",
    price: 1800,
    color: "#fff176",
    shortLabel: "SH",
    icon: "./assets/items/shiny_stone.png",
  },
  DuskStone: {
    id: "DuskStone",
    name: "Dusk Stone",
    description: "Pedra evolutiva para Murkrow, Misdreavus, Lampent e outros.",
    category: "STONE",
    price: 1800,
    color: "#7e57c2",
    shortLabel: "DS",
    icon: "./assets/items/dusk_stone.png",
  },
  DawnStone: {
    id: "DawnStone",
    name: "Dawn Stone",
    description: "Pedra evolutiva para Kirlia, Snorunt e evoluções especiais.",
    category: "STONE",
    price: 1800,
    color: "#4dd0e1",
    shortLabel: "DW",
    icon: "./assets/items/dawn_stone.png",
  },
  IceStone: {
    id: "IceStone",
    name: "Ice Stone",
    description: "Pedra evolutiva gelada para evoluções de tipo Gelo.",
    category: "STONE",
    price: 1800,
    color: "#81d4fa",
    shortLabel: "IS",
    icon: "./assets/items/ice_stone.png",
  },
  TradeCable: {
    id: "TradeCable",
    name: "Trade Cable",
    description: "Cabo de troca/item link para evoluções por troca (Gen 1–5).",
    category: "STONE",
    price: 1500,
    color: "#a8a8b8",
    shortLabel: "TC",
    icon: "./assets/items/linkingcord.png",
  },
};

export const SHOP_ITEM_IDS = [
  "PokeBall",
  "GreatBall",
  "UltraBall",
  "TradeCable",
];
