import { Habitat, PokemonSpecies, PokeType, Tier } from '../types/game';

export const TYPE_META: Record<
  PokeType,
  { name: string; color: string; bg: string; weakness: PokeType | null; icon: string }
> = {
  grass: { name: '草', color: '#2E9E4F', bg: '#DCFCE7', weakness: 'fire', icon: '🌿' },
  fire: { name: '火', color: '#E8532A', bg: '#FFEDD5', weakness: 'water', icon: '🔥' },
  water: { name: '水', color: '#2589E8', bg: '#DBEAFE', weakness: 'elec', icon: '💧' },
  elec: { name: '雷', color: '#D99B00', bg: '#FEF9C3', weakness: 'rock', icon: '⚡' },
  psychic: { name: '超能', color: '#9D4EDD', bg: '#F3E8FF', weakness: 'poison', icon: '🔮' },
  fight: { name: '格鬥', color: '#C2410C', bg: '#FFEDD5', weakness: 'psychic', icon: '🥊' },
  rock: { name: '岩地', color: '#A16207', bg: '#FEF3C7', weakness: 'grass', icon: '🪨' },
  poison: { name: '毒幽', color: '#7E22CE', bg: '#F3E8FF', weakness: 'rock', icon: '☠️' },
  dragon: { name: '龍', color: '#4338CA', bg: '#E0E7FF', weakness: 'dragon', icon: '🐉' },
  normal: { name: '一般', color: '#64748B', bg: '#F1F5F9', weakness: 'fight', icon: '⭐' },
};

export function isSuperEffective(atkType: PokeType, defType: PokeType): boolean {
  return TYPE_META[defType].weakness === atkType;
}

type CompactPoke = [
  id: number,
  name: string,
  type: PokeType,
  bst: number,
  hp: number,
  atk: number,
  def: number,
  spd: number,
  familyId: number,
  isBase: 0 | 1,
  habitats: Habitat[],
  rarity: 0 | 1 | 2 | 3,
  evolvesTo?: number[],
  evolveLv?: number,
];

function tierFromBst(bst: number, id: number): Tier {
  if (id === 151 || id === 251) return 'SS';
  if (bst >= 500) return 'S';
  if (bst >= 425) return 'A';
  if (bst >= 350) return 'B';
  return 'C';
}

// Complete Gen 1 (#1-#151) + Cynthia's Gible family (#443-#445) = 154 species, 79 unique evolution families!
const RAW_POKEMON: CompactPoke[] = [
  // Bulbasaur line
  [1, '妙蛙種子', 'grass', 318, 45, 65, 65, 45, 1, 1, ['forest', 'grassland'], 1, [2], 7],
  [2, '妙蛙草', 'grass', 405, 60, 80, 80, 60, 1, 0, ['forest'], 1, [3], 13],
  [3, '妙蛙花', 'grass', 525, 80, 100, 100, 80, 1, 0, ['forest'], 2],
  // Charmander line
  [4, '小火龍', 'fire', 309, 39, 60, 50, 65, 4, 1, ['volcano', 'cave'], 1, [5], 7],
  [5, '火恐龍', 'fire', 405, 58, 80, 65, 80, 4, 0, ['volcano'], 1, [6], 13],
  [6, '噴火龍', 'fire', 534, 78, 109, 85, 100, 4, 0, ['volcano'], 2],
  // Squirtle line
  [7, '傑尼龜', 'water', 314, 44, 50, 65, 43, 7, 1, ['water'], 1, [8], 7],
  [8, '卡咪龜', 'water', 405, 59, 65, 80, 58, 7, 0, ['water'], 1, [9], 13],
  [9, '水箭龜', 'water', 530, 79, 85, 105, 78, 7, 0, ['water'], 2],
  // Caterpie line
  [10, '綠毛蟲', 'grass', 195, 45, 30, 35, 45, 10, 1, ['forest'], 0, [11], 5],
  [11, '鐵甲蛹', 'grass', 205, 50, 25, 55, 30, 10, 0, ['forest'], 0, [12], 8],
  [12, '巴大蝶', 'grass', 395, 60, 90, 80, 70, 10, 0, ['forest'], 1],
  // Weedle line
  [13, '獨角蟲', 'poison', 195, 40, 35, 30, 50, 13, 1, ['forest'], 0, [14], 5],
  [14, '鐵殼蛹', 'poison', 205, 45, 25, 50, 35, 13, 0, ['forest'], 0, [15], 8],
  [15, '大針蜂', 'poison', 395, 65, 90, 80, 75, 13, 0, ['forest'], 1],
  // Pidgey line
  [16, '波波', 'normal', 251, 40, 45, 40, 56, 16, 1, ['grassland', 'forest'], 0, [17], 6],
  [17, '比比鳥', 'normal', 349, 63, 60, 55, 71, 16, 0, ['grassland'], 0, [18], 12],
  [18, '大比鳥', 'normal', 479, 83, 80, 75, 101, 16, 0, ['grassland'], 1],
  // Rattata line
  [19, '小拉達', 'normal', 253, 30, 56, 35, 72, 19, 1, ['grassland'], 0, [20], 7],
  [20, '拉達', 'normal', 413, 55, 81, 70, 97, 19, 0, ['grassland'], 0],
  // Spearow line
  [21, '烈雀', 'normal', 262, 40, 60, 31, 70, 21, 1, ['grassland', 'cave'], 0, [22], 8],
  [22, '大嘴雀', 'normal', 442, 65, 90, 65, 100, 21, 0, ['grassland'], 1],
  // Ekans line
  [23, '阿柏蛇', 'poison', 288, 35, 60, 54, 55, 23, 1, ['grassland', 'safari'], 0, [24], 8],
  [24, '阿柏怪', 'poison', 448, 60, 95, 79, 80, 23, 0, ['safari'], 1],
  // Pikachu line
  [25, '皮卡丘', 'elec', 320, 35, 55, 50, 90, 25, 1, ['forest', 'power'], 1, [26], 10],
  [26, '雷丘', 'elec', 485, 60, 90, 80, 110, 25, 0, ['power'], 2],
  // Sandshrew line
  [27, '穿山鼠', 'rock', 300, 50, 75, 85, 40, 27, 1, ['cave', 'grassland'], 0, [28], 8],
  [28, '穿山王', 'rock', 450, 75, 100, 110, 65, 27, 0, ['cave'], 1],
  // Nidoran F line
  [29, '尼多蘭', 'poison', 275, 55, 47, 52, 41, 29, 1, ['grassland', 'safari'], 0, [30], 7],
  [30, '尼多娜', 'poison', 365, 70, 62, 67, 56, 29, 0, ['safari'], 1, [31], 13],
  [31, '尼多后', 'poison', 505, 90, 92, 87, 76, 29, 0, ['safari'], 2],
  // Nidoran M line
  [32, '尼多朗', 'poison', 273, 46, 57, 40, 50, 32, 1, ['grassland', 'safari'], 0, [33], 7],
  [33, '尼多力諾', 'poison', 365, 61, 72, 57, 65, 32, 0, ['safari'], 1, [34], 13],
  [34, '尼多王', 'poison', 505, 81, 102, 77, 85, 32, 0, ['safari'], 2],
  // Clefairy line
  [35, '皮皮', 'normal', 323, 70, 60, 65, 35, 35, 1, ['cave'], 1, [36], 10],
  [36, '皮可西', 'normal', 483, 95, 95, 90, 60, 35, 0, ['cave'], 2],
  // Vulpix line
  [37, '六尾', 'fire', 299, 38, 50, 65, 65, 37, 1, ['grassland', 'volcano'], 1, [38], 10],
  [38, '九尾', 'fire', 505, 73, 81, 100, 100, 37, 0, ['volcano'], 2],
  // Jigglypuff line
  [39, '胖丁', 'normal', 270, 115, 45, 25, 20, 39, 1, ['grassland', 'cave'], 0, [40], 9],
  [40, '胖可丁', 'normal', 435, 140, 85, 50, 45, 39, 0, ['grassland'], 1],
  // Zubat line
  [41, '超音蝠', 'poison', 245, 40, 45, 40, 55, 41, 1, ['cave'], 0, [42], 8],
  [42, '大嘴蝠', 'poison', 455, 75, 80, 75, 90, 41, 0, ['cave'], 1],
  // Oddish line
  [43, '走路草', 'grass', 320, 45, 75, 65, 30, 43, 1, ['forest', 'grassland'], 0, [44], 7],
  [44, '臭臭花', 'grass', 395, 60, 85, 75, 40, 43, 0, ['forest'], 1, [45], 12],
  [45, '霸王花', 'grass', 490, 75, 110, 90, 50, 43, 0, ['forest'], 2],
  // Paras line
  [46, '派拉斯', 'grass', 285, 35, 70, 55, 25, 46, 1, ['cave', 'safari'], 0, [47], 8],
  [47, '派拉斯特', 'grass', 405, 60, 95, 80, 30, 46, 0, ['cave'], 1],
  // Venonat line
  [48, '毛球', 'poison', 305, 60, 55, 55, 45, 48, 1, ['forest', 'safari'], 0, [49], 9],
  [49, '摩魯蛾', 'poison', 450, 70, 90, 75, 90, 48, 0, ['safari'], 1],
  // Diglett line
  [50, '地鼠', 'rock', 265, 10, 55, 45, 95, 50, 1, ['cave'], 0, [51], 8],
  [51, '三地鼠', 'rock', 425, 35, 100, 70, 120, 50, 0, ['cave'], 1],
  // Meowth line
  [52, '喵喵', 'normal', 290, 40, 45, 40, 90, 52, 1, ['grassland'], 0, [53], 9],
  [53, '貓老大', 'normal', 440, 65, 70, 65, 115, 52, 0, ['grassland'], 1],
  // Psyduck line
  [54, '可達鴨', 'water', 320, 50, 65, 50, 55, 54, 1, ['water', 'safari'], 0, [55], 9],
  [55, '哥達鴨', 'water', 500, 80, 95, 80, 85, 54, 0, ['water'], 2],
  // Mankey line
  [56, '猴怪', 'fight', 305, 40, 80, 45, 70, 56, 1, ['grassland', 'cave'], 0, [57], 9],
  [57, '火爆猴', 'fight', 455, 65, 105, 70, 95, 56, 0, ['cave'], 1],
  // Growlithe line
  [58, '卡蒂狗', 'fire', 350, 55, 70, 50, 60, 58, 1, ['grassland', 'volcano'], 1, [59], 11],
  [59, '風速狗', 'fire', 555, 90, 110, 80, 95, 58, 0, ['volcano'], 2],
  // Poliwag line
  [60, '蚊香蝌蚪', 'water', 300, 40, 50, 40, 90, 60, 1, ['water'], 0, [61], 7],
  [61, '蚊香君', 'water', 385, 65, 65, 65, 90, 60, 0, ['water'], 1, [62], 12],
  [62, '蚊香泳士', 'water', 510, 90, 95, 95, 70, 60, 0, ['water'], 2],
  // Abra line (Sabrina's partner!)
  [63, '凱西', 'psychic', 310, 25, 105, 55, 90, 63, 1, ['grassland', 'shrine'], 1, [64], 7],
  [64, '勇基拉', 'psychic', 400, 40, 120, 70, 105, 63, 0, ['shrine'], 1, [65], 12],
  [65, '胡地', 'psychic', 500, 55, 135, 95, 120, 63, 0, ['shrine'], 2],
  // Machop line
  [66, '腕力', 'fight', 305, 70, 80, 50, 35, 66, 1, ['cave'], 0, [67], 7],
  [67, '豪力', 'fight', 405, 80, 100, 70, 45, 66, 0, ['cave'], 1, [68], 13],
  [68, '怪力', 'fight', 505, 90, 130, 85, 55, 66, 0, ['cave'], 2],
  // Bellsprout line
  [69, '喇叭芽', 'grass', 300, 50, 75, 35, 40, 69, 1, ['forest', 'grassland'], 0, [70], 7],
  [70, '口呆花', 'grass', 390, 65, 90, 50, 55, 69, 0, ['forest'], 1, [71], 12],
  [71, '大食花', 'grass', 490, 80, 105, 70, 70, 69, 0, ['forest'], 2],
  // Tentacool line
  [72, '瑪瑙水母', 'water', 335, 40, 50, 100, 70, 72, 1, ['water'], 0, [73], 9],
  [73, '毒刺水母', 'water', 515, 80, 80, 120, 100, 72, 0, ['water'], 2],
  // Geodude line
  [74, '小拳石', 'rock', 300, 40, 80, 100, 20, 74, 1, ['cave'], 0, [75], 7],
  [75, '隆隆石', 'rock', 390, 55, 95, 115, 35, 74, 0, ['cave'], 1, [76], 12],
  [76, '隆隆岩', 'rock', 495, 80, 120, 130, 45, 74, 0, ['cave'], 2],
  // Ponyta line
  [77, '小火馬', 'fire', 410, 50, 85, 65, 90, 77, 1, ['volcano', 'grassland'], 1, [78], 10],
  [78, '烈焰馬', 'fire', 500, 65, 100, 80, 105, 77, 0, ['volcano'], 2],
  // Slowpoke line
  [79, '呆呆獸', 'water', 315, 90, 65, 65, 15, 79, 1, ['water', 'safari'], 0, [80], 10],
  [80, '呆殼獸', 'water', 490, 95, 100, 110, 30, 79, 0, ['water'], 2],
  // Magnemite line
  [81, '小磁怪', 'elec', 325, 25, 95, 70, 45, 81, 1, ['power'], 0, [82], 9],
  [82, '三合一磁怪', 'elec', 465, 50, 120, 95, 70, 81, 0, ['power'], 1],
  // Farfetch'd
  [83, '大蔥鴨', 'normal', 377, 52, 90, 62, 60, 83, 1, ['grassland', 'safari'], 1],
  // Doduo line
  [84, '嘟嘟', 'normal', 310, 35, 85, 45, 75, 84, 1, ['grassland', 'safari'], 0, [85], 9],
  [85, '嘟嘟利', 'normal', 470, 60, 110, 70, 110, 84, 0, ['safari'], 1],
  // Seel line
  [86, '小海獅', 'water', 325, 65, 45, 70, 45, 86, 1, ['water'], 0, [87], 9],
  [87, '白海獅', 'water', 475, 90, 70, 95, 70, 86, 0, ['water'], 1],
  // Grimer line
  [88, '臭泥', 'poison', 325, 80, 80, 50, 25, 88, 1, ['power', 'volcano'], 0, [89], 10],
  [89, '臭臭泥', 'poison', 500, 105, 105, 100, 50, 88, 0, ['volcano'], 2],
  // Shellder line
  [90, '大舌貝', 'water', 305, 30, 65, 100, 40, 90, 1, ['water'], 0, [91], 10],
  [91, '刺甲貝', 'water', 525, 50, 95, 180, 70, 90, 0, ['water'], 2],
  // Gastly line
  [92, '鬼斯', 'poison', 310, 30, 100, 35, 80, 92, 1, ['cave', 'shrine'], 1, [93], 7],
  [93, '鬼斯通', 'poison', 405, 45, 115, 55, 95, 92, 0, ['shrine'], 1, [94], 12],
  [94, '耿鬼', 'poison', 500, 60, 130, 75, 110, 92, 0, ['shrine'], 2],
  // Onix
  [95, '大岩蛇', 'rock', 385, 35, 45, 160, 70, 95, 1, ['cave'], 1],
  // Drowzee line
  [96, '催眠貘', 'psychic', 328, 60, 48, 90, 42, 96, 1, ['grassland', 'shrine'], 0, [97], 9],
  [97, '引夢貘人', 'psychic', 483, 85, 73, 115, 67, 96, 0, ['shrine'], 1],
  // Krabby line
  [98, '大鉗蟹', 'water', 325, 30, 105, 90, 50, 98, 1, ['water'], 0, [99], 9],
  [99, '巨鉗蟹', 'water', 475, 55, 130, 115, 75, 98, 0, ['water'], 1],
  // Voltorb line
  [100, '霹靂電球', 'elec', 330, 40, 55, 55, 100, 100, 1, ['power'], 0, [101], 9],
  [101, '頑皮雷彈', 'elec', 490, 60, 80, 80, 150, 100, 0, ['power'], 1],
  // Exeggcute line
  [102, '蛋蛋', 'grass', 325, 60, 60, 80, 40, 102, 1, ['safari', 'forest'], 1, [103], 10],
  [103, '椰蛋樹', 'grass', 530, 95, 125, 85, 55, 102, 0, ['safari'], 2],
  // Cubone line
  [104, '卡拉卡拉', 'rock', 320, 50, 50, 95, 35, 104, 1, ['cave', 'shrine'], 0, [105], 9],
  [105, '嘎啦嘎啦', 'rock', 425, 60, 80, 110, 45, 104, 0, ['cave'], 1],
  // Hitmonlee & Hitmonchan
  [106, '飛腿郎', 'fight', 455, 50, 120, 110, 87, 106, 1, ['cave', 'safari'], 2],
  [107, '快拳郎', 'fight', 455, 50, 105, 110, 76, 107, 1, ['cave', 'safari'], 2],
  // Lickitung
  [108, '大舌頭', 'normal', 385, 90, 60, 75, 30, 108, 1, ['safari'], 1],
  // Koffing line
  [109, '瓦斯彈', 'poison', 340, 40, 65, 95, 35, 109, 1, ['volcano', 'power'], 0, [110], 10],
  [110, '雙彈瓦斯', 'poison', 490, 65, 90, 120, 60, 109, 0, ['volcano'], 1],
  // Rhyhorn line
  [111, '獨角犀牛', 'rock', 345, 80, 85, 95, 25, 111, 1, ['safari', 'cave'], 1, [112], 11],
  [112, '鑽角犀獸', 'rock', 485, 105, 130, 120, 40, 111, 0, ['safari'], 2],
  // Chansey
  [113, '吉利蛋', 'normal', 450, 250, 35, 105, 50, 113, 1, ['safari'], 2],
  // Tangela
  [114, '蔓藤怪', 'grass', 435, 65, 100, 115, 60, 114, 1, ['forest', 'safari'], 1],
  // Kangaskhan
  [115, '袋獸', 'normal', 490, 105, 95, 80, 90, 115, 1, ['safari'], 2],
  // Horsea line
  [116, '墨海馬', 'water', 295, 30, 70, 70, 60, 116, 1, ['water'], 0, [117], 9],
  [117, '海刺龍', 'water', 440, 55, 95, 95, 85, 116, 0, ['water'], 1],
  // Goldeen line
  [118, '角金魚', 'water', 320, 45, 67, 60, 63, 118, 1, ['water'], 0, [119], 9],
  [119, '金魚王', 'water', 450, 80, 92, 80, 68, 118, 0, ['water'], 1],
  // Staryu line
  [120, '海星星', 'water', 340, 30, 70, 55, 85, 120, 1, ['water'], 1, [121], 10],
  [121, '寶石海星', 'water', 520, 60, 100, 85, 115, 120, 0, ['water'], 2],
  // Mr. Mime
  [122, '魔牆人偶', 'psychic', 460, 40, 100, 120, 90, 122, 1, ['shrine', 'grassland'], 2],
  // Scyther
  [123, '飛天螳螂', 'grass', 500, 70, 110, 80, 105, 123, 1, ['safari', 'forest'], 2],
  // Jynx
  [124, '迷唇姐', 'psychic', 455, 65, 115, 95, 95, 124, 1, ['water', 'shrine'], 2],
  // Electabuzz
  [125, '電擊獸', 'elec', 490, 65, 95, 85, 105, 125, 1, ['power'], 2],
  // Magmar
  [126, '鴨嘴火獸', 'fire', 495, 65, 100, 85, 93, 126, 1, ['volcano'], 2],
  // Pinsir
  [127, '凱羅斯', 'grass', 500, 65, 125, 100, 85, 127, 1, ['safari', 'forest'], 2],
  // Tauros
  [128, '肯泰羅', 'normal', 490, 75, 100, 95, 110, 128, 1, ['safari', 'grassland'], 2],
  // Magikarp line
  [129, '鯉魚王', 'water', 200, 20, 15, 55, 80, 129, 1, ['water'], 0, [130], 9],
  [130, '暴鯉龍', 'water', 540, 95, 125, 100, 81, 129, 0, ['water'], 2],
  // Lapras
  [131, '拉普拉斯', 'water', 535, 130, 85, 95, 60, 131, 1, ['water'], 2],
  // Ditto
  [132, '百變怪', 'normal', 288, 48, 48, 48, 48, 132, 1, ['grassland', 'shrine'], 1],
  // Eevee line (branches into 134/135/136!)
  [133, '伊布', 'normal', 325, 55, 55, 65, 55, 133, 1, ['grassland', 'safari'], 1, [134, 135, 136, 196, 197], 9],
  [134, '水伊布', 'water', 525, 130, 110, 95, 65, 133, 0, ['water'], 2],
  [135, '雷伊布', 'elec', 525, 65, 110, 95, 130, 133, 0, ['power'], 2],
  [136, '火伊布', 'fire', 525, 65, 130, 110, 65, 133, 0, ['volcano'], 2],
  // Porygon
  [137, '多邊獸', 'normal', 395, 65, 85, 75, 40, 137, 1, ['power', 'shrine'], 2],
  // Fossils
  [138, '菊石獸', 'rock', 355, 35, 90, 100, 35, 138, 1, ['volcano', 'water'], 1, [139], 10],
  [139, '多刺菊石獸', 'rock', 495, 70, 115, 125, 55, 138, 0, ['volcano'], 2],
  [140, '化石盔', 'rock', 355, 30, 80, 90, 55, 140, 1, ['volcano', 'cave'], 1, [141], 10],
  [141, '鐮刀盔', 'rock', 495, 60, 115, 105, 80, 140, 0, ['volcano'], 2],
  [142, '化石翼龍', 'rock', 515, 80, 105, 75, 130, 142, 1, ['volcano', 'cave'], 2],
  // Snorlax
  [143, '卡比獸', 'normal', 540, 160, 110, 110, 30, 143, 1, ['grassland', 'safari'], 2],
  // Legendary Birds (S-tier, rare shrine/power/volcano/water encounters)
  [144, '急凍鳥', 'water', 580, 90, 95, 125, 85, 144, 1, ['water', 'shrine'], 3],
  [145, '閃電鳥', 'elec', 580, 90, 125, 90, 100, 145, 1, ['power', 'shrine'], 3],
  [146, '火焰鳥', 'fire', 580, 90, 125, 90, 90, 146, 1, ['volcano', 'shrine'], 3],
  // Dratini line
  [147, '迷你龍', 'dragon', 300, 41, 64, 50, 50, 147, 1, ['safari', 'water'], 2, [148], 8],
  [148, '哈克龍', 'dragon', 420, 61, 84, 70, 70, 147, 0, ['water'], 2, [149], 14],
  [149, '快龍', 'dragon', 600, 91, 134, 100, 80, 147, 0, ['water'], 3],
  // Mewtwo (S-tier legendary)
  [150, '超夢', 'psychic', 680, 106, 154, 90, 130, 150, 1, ['shrine'], 3],
  // Mew (SS-tier Mythical — Quest exclusive!)
  [151, '夢幻', 'psychic', 650, 115, 130, 115, 120, 151, 1, ['shrine'], 3],

  // ===== Johto (Gen 2) representative pool =====
  [152, '菊草葉', 'grass', 318, 45, 49, 65, 45, 152, 1, ['forest', 'grassland'], 1, [153], 7],
  [153, '月桂葉', 'grass', 405, 60, 62, 80, 60, 152, 0, ['forest'], 1, [154], 13],
  [154, '大竺葵', 'grass', 525, 80, 82, 100, 80, 152, 0, ['forest'], 2],
  [155, '火球鼠', 'fire', 309, 39, 52, 43, 65, 155, 1, ['volcano', 'grassland'], 1, [156], 7],
  [156, '火岩鼠', 'fire', 405, 58, 64, 58, 80, 155, 0, ['volcano'], 1, [157], 13],
  [157, '火暴獸', 'fire', 534, 78, 84, 78, 100, 155, 0, ['volcano'], 2],
  [158, '小鋸鱷', 'water', 314, 50, 65, 64, 43, 158, 1, ['water'], 1, [159], 7],
  [159, '藍鱷', 'water', 405, 65, 80, 80, 58, 158, 0, ['water'], 1, [160], 13],
  [160, '大力鱷', 'water', 530, 85, 105, 100, 78, 158, 0, ['water'], 2],
  [161, '尾立', 'normal', 215, 35, 46, 34, 20, 161, 1, ['grassland'], 0, [162], 6],
  [162, '大尾立', 'normal', 415, 85, 76, 64, 90, 161, 0, ['grassland'], 0],
  [163, '咕咕', 'normal', 262, 60, 30, 30, 50, 163, 1, ['forest'], 0, [164], 8],
  [164, '貓頭夜鷹', 'normal', 452, 100, 50, 50, 70, 163, 0, ['forest'], 1],
  [165, '芭瓢蟲', 'grass', 265, 40, 20, 30, 55, 165, 1, ['forest', 'grassland'], 0, [166], 6],
  [166, '安瓢蟲', 'grass', 390, 55, 35, 50, 85, 165, 0, ['forest'], 0],
  [167, '圓絲蛛', 'poison', 250, 40, 60, 40, 30, 167, 1, ['forest'], 0, [168], 6],
  [168, '阿利多斯', 'poison', 400, 70, 90, 70, 40, 167, 0, ['forest'], 0],
  [170, '燈籠魚', 'water', 330, 75, 38, 38, 67, 170, 1, ['water'], 0, [171], 9],
  [171, '電燈怪', 'elec', 460, 125, 58, 58, 67, 170, 0, ['water'], 1],
  [172, '皮丘', 'elec', 205, 20, 40, 15, 60, 25, 0, ['grassland'], 1, [25], 6],
  [175, '波克比', 'normal', 245, 35, 20, 65, 20, 175, 1, ['grassland', 'safari'], 1, [176], 8],
  [176, '波克基古', 'normal', 405, 55, 40, 85, 40, 175, 0, ['grassland'], 1],
  [177, '天然雀', 'psychic', 320, 40, 50, 45, 70, 177, 1, ['forest', 'grassland'], 0, [178], 9],
  [178, '天然鳥', 'psychic', 470, 65, 75, 70, 95, 177, 0, ['forest'], 1],
  [179, '咩利羊', 'elec', 280, 55, 40, 40, 35, 179, 1, ['grassland', 'power'], 0, [180], 7],
  [180, '茸茸羊', 'elec', 365, 70, 55, 55, 45, 179, 0, ['grassland'], 0, [181], 12],
  [181, '電龍', 'elec', 510, 90, 75, 85, 55, 179, 0, ['power'], 2],
  [183, '瑪力露', 'water', 250, 70, 20, 50, 40, 183, 1, ['water'], 0, [184], 8],
  [184, '瑪力露麗', 'water', 420, 100, 50, 80, 50, 183, 0, ['water'], 1],
  [185, '樹才怪', 'rock', 410, 70, 100, 115, 30, 185, 1, ['forest', 'cave'], 1],
  [187, '毽子草', 'grass', 250, 35, 35, 40, 50, 187, 1, ['grassland'], 0, [188], 6],
  [188, '毽子花', 'grass', 340, 55, 45, 50, 80, 187, 0, ['grassland'], 0, [189], 11],
  [189, '毽子棉', 'grass', 450, 75, 55, 70, 110, 187, 0, ['grassland'], 1],
  [190, '長尾怪手', 'normal', 360, 55, 70, 55, 85, 190, 1, ['forest'], 1],
  [191, '向日種子', 'grass', 180, 30, 30, 30, 30, 191, 1, ['grassland'], 0, [192], 7],
  [192, '向日花怪', 'grass', 425, 75, 75, 55, 30, 191, 0, ['grassland'], 1],
  [193, '蜻蜻蜓', 'grass', 390, 65, 65, 45, 95, 193, 1, ['forest', 'water'], 1],
  [194, '烏波', 'water', 210, 55, 45, 45, 15, 194, 1, ['water', 'cave'], 0, [195], 8],
  [195, '沼王', 'water', 430, 95, 85, 85, 35, 194, 0, ['water'], 1],
  [196, '太陽伊布', 'psychic', 525, 65, 65, 60, 110, 133, 0, ['grassland'], 2],
  [197, '月亮伊布', 'poison', 525, 95, 65, 110, 65, 133, 0, ['forest'], 2],
  [198, '黑暗鴉', 'poison', 405, 60, 85, 42, 91, 198, 1, ['forest'], 1],
  [200, '夢妖', 'poison', 435, 60, 60, 60, 85, 200, 1, ['forest', 'shrine'], 1],
  [202, '果然翁', 'psychic', 405, 190, 33, 58, 33, 202, 1, ['cave', 'safari'], 1],
  [204, '榛果球', 'grass', 300, 50, 65, 90, 15, 204, 1, ['forest'], 0, [205], 9],
  [205, '佛烈托斯', 'rock', 465, 75, 90, 140, 40, 204, 0, ['forest'], 1],
  [207, '天蠍', 'rock', 430, 65, 75, 105, 85, 207, 1, ['cave', 'volcano'], 1],
  [208, '大鋼蛇', 'rock', 510, 75, 85, 200, 30, 95, 0, ['cave'], 2],
  [209, '布魯', 'normal', 300, 60, 80, 50, 30, 209, 1, ['grassland'], 0, [210], 9],
  [210, '布魯皇', 'normal', 450, 90, 120, 75, 45, 209, 0, ['grassland'], 1],
  [212, '巨鉗螳螂', 'rock', 500, 70, 130, 100, 65, 123, 0, ['forest'], 2],
  [213, '壺壺', 'rock', 505, 20, 10, 230, 5, 213, 1, ['cave'], 1],
  [214, '赫拉克羅斯', 'fight', 500, 80, 125, 75, 85, 214, 1, ['forest', 'safari'], 2],
  [215, '狃拉', 'poison', 430, 55, 95, 55, 115, 215, 1, ['cave'], 1],
  [216, '熊寶寶', 'normal', 330, 60, 80, 50, 40, 216, 1, ['forest'], 0, [217], 10],
  [217, '圈圈熊', 'normal', 500, 90, 130, 75, 55, 216, 0, ['forest'], 2],
  [218, '熔岩蟲', 'fire', 250, 40, 40, 40, 20, 218, 1, ['volcano'], 0, [219], 9],
  [219, '熔岩蝸牛', 'fire', 410, 50, 50, 120, 30, 218, 0, ['volcano'], 1],
  [220, '小山豬', 'rock', 250, 50, 50, 40, 50, 220, 1, ['cave'], 0, [221], 9],
  [221, '長毛豬', 'rock', 450, 100, 100, 80, 50, 220, 0, ['cave'], 1],
  [223, '鐵炮魚', 'water', 300, 35, 65, 35, 65, 223, 1, ['water'], 0, [224], 9],
  [224, '章魚桶', 'water', 480, 75, 105, 75, 45, 223, 0, ['water'], 1],
  [225, '信使鳥', 'water', 330, 45, 55, 45, 75, 225, 1, ['water', 'cave'], 1],
  [227, '盔甲鳥', 'rock', 465, 65, 80, 140, 70, 227, 1, ['cave', 'grassland'], 1],
  [228, '戴魯比', 'fire', 330, 45, 60, 30, 65, 228, 1, ['volcano', 'grassland'], 0, [229], 10],
  [229, '黑魯加', 'fire', 500, 75, 90, 50, 95, 228, 0, ['volcano'], 2],
  [231, '小小象', 'rock', 330, 90, 60, 60, 40, 231, 1, ['grassland', 'safari'], 0, [232], 10],
  [232, '頓甲', 'rock', 500, 90, 120, 120, 50, 231, 0, ['grassland'], 2],
  [234, '驚角鹿', 'normal', 465, 73, 95, 62, 85, 234, 1, ['forest', 'safari'], 1],
  [235, '圖圖犬', 'normal', 250, 55, 20, 35, 75, 235, 1, ['grassland'], 1],
  [236, '無畏小子', 'fight', 210, 35, 35, 35, 35, 236, 1, ['grassland'], 1, [237], 8],
  [237, '戰舞郎', 'fight', 455, 50, 95, 95, 70, 236, 0, ['grassland'], 1],
  [239, '電擊怪', 'elec', 360, 45, 63, 37, 95, 125, 0, ['power'], 1, [125], 8],
  [240, '鴨嘴寶寶', 'fire', 365, 45, 75, 37, 83, 126, 0, ['volcano'], 1, [126], 8],
  [241, '大奶罐', 'normal', 490, 95, 80, 105, 100, 241, 1, ['grassland', 'safari'], 2],
  [242, '幸福蛋', 'normal', 540, 255, 10, 10, 55, 113, 0, ['grassland'], 2],
  [243, '雷公', 'elec', 580, 90, 85, 75, 115, 243, 1, ['power', 'shrine'], 3],
  [244, '炎帝', 'fire', 580, 115, 115, 85, 100, 244, 1, ['volcano', 'shrine'], 3],
  [245, '水君', 'water', 580, 100, 75, 115, 85, 245, 1, ['water', 'shrine'], 3],
  [246, '幼基拉斯', 'rock', 300, 50, 64, 50, 41, 246, 1, ['cave', 'volcano'], 2, [247], 9],
  [247, '沙基拉斯', 'rock', 410, 70, 84, 70, 51, 246, 0, ['cave'], 2, [248], 15],
  [248, '班基拉斯', 'rock', 600, 100, 134, 110, 61, 246, 0, ['cave'], 3],
  [249, '洛奇亞', 'psychic', 680, 106, 90, 130, 110, 249, 1, ['water', 'shrine'], 3],
  [250, '鳳王', 'fire', 680, 106, 130, 90, 90, 250, 1, ['shrine'], 3],
  [251, '時拉比', 'grass', 600, 100, 100, 100, 100, 251, 1, ['shrine'], 3],
  // Cynthia's Gible line (#443-#445) — 79th unique family!
  [443, '圓陸鯊', 'dragon', 300, 58, 70, 45, 42, 443, 1, ['cave', 'volcano'], 2, [444], 8],
  [444, '尖牙陸鯊', 'dragon', 410, 68, 90, 65, 82, 443, 0, ['cave'], 2, [445], 14],
  [445, '烈咬陸鯊', 'dragon', 600, 108, 130, 95, 102, 443, 0, ['cave'], 3],
];

export const POKEMON_LIST: PokemonSpecies[] = RAW_POKEMON.map(
  ([id, name, type, bst, hp, atk, def, spd, familyId, isBase, habitats, rarity, evolvesTo, evolveLv]) => ({
    id,
    name,
    type,
    bst,
    hp,
    atk,
    def,
    spd,
    tier: tierFromBst(bst, id),
    familyId,
    isBase: isBase === 1,
    habitats,
    rarity,
    evolvesTo,
    evolveLv,
    isLegendary: [144,145,146,150,243,244,245,249,250].includes(id),
    isMythical: id === 151 || id === 251,
  }),
);

export const POKEMON_BY_ID: Record<number, PokemonSpecies> = Object.fromEntries(
  POKEMON_LIST.map((p) => [p.id, p]),
);

// All 78 base species available in wild/safari (excluding Mythical Mew #151 which is quest-only!)
export const BASE_WILD_SPECIES: PokemonSpecies[] = POKEMON_LIST.filter(
  (p) => p.isBase && !p.isMythical,
);

export const ALL_BASE_FAMILIES: PokemonSpecies[] = POKEMON_LIST.filter((p) => p.isBase);

export function getPokemonArt(id: number): string {
  return `./assets/art/${id}.webp`;
}

export function getPokemonCry(id: number): string {
  return `./assets/cries/${id}.ogg`;
}

export function getTierColor(tier: Tier): { bg: string; text: string; border: string } {
  switch (tier) {
    case 'SS':
      return { bg: 'linear-gradient(135deg,#FF6B9D,#FFD166)', text: '#FFF', border: '#FF4D88' };
    case 'S':
      return { bg: 'linear-gradient(135deg,#F59E0B,#EF4444)', text: '#FFF', border: '#D97706' };
    case 'A':
      return { bg: 'linear-gradient(135deg,#8B5CF6,#6366F1)', text: '#FFF', border: '#7C3AED' };
    case 'B':
      return { bg: 'linear-gradient(135deg,#0EA5E9,#2563EB)', text: '#FFF', border: '#0284C7' };
    default:
      return { bg: 'linear-gradient(135deg,#64748B,#475569)', text: '#FFF', border: '#475569' };
  }
}

export function getUpkeepByTier(tier: Tier): number {
  switch (tier) {
    case 'SS':
      return 180;
    case 'S':
      return 100;
    case 'A':
      return 50;
    case 'B':
      return 20;
    default:
      return 0;
  }
}

// Johto wild pool: Gen2 base families + popular Kanto bases + Gible chain (partner family)
export const JOHTO_POOL_FAMILIES = new Set<number>([
  152,155,158,161,163,165,167,170,175,177,179,183,185,187,190,191,193,194,198,200,202,204,207,209,213,214,215,216,218,220,223,225,227,228,231,234,235,236,241,243,244,245,246,
  1,4,7,16,25,39,52,54,58,63,66,74,81,92,95,104,113,123,125,126,129,133,143,147,443,
]);
export const KANTO_POOL_FAMILIES = new Set<number>(
  POKEMON_LIST.filter((p) => p.isBase && p.id < 152).map((p) => p.familyId).concat([443]),
);
export function setWildPool(mapId: 'kanto' | 'johto') {
  const pool = mapId === 'johto' ? JOHTO_POOL_FAMILIES : KANTO_POOL_FAMILIES;
  const next = POKEMON_LIST.filter((p) => p.isBase && !p.isMythical && pool.has(p.familyId));
  BASE_WILD_SPECIES.splice(0, BASE_WILD_SPECIES.length, ...next);
}
