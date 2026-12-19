import { EventCard, EventVariant } from '../types/game';

// Helper keeps top-level `description` / `effect` / `choices` synced to variant 0 for safe fallback
function makeEvent(
  base: Omit<EventCard, 'description' | 'effect' | 'choices' | 'variants'> & {
    variants: [EventVariant, EventVariant, EventVariant];
  },
): EventCard {
  const v0 = base.variants[0];
  return {
    ...base,
    description: v0.description,
    choices: v0.choices,
    effect: v0.effect,
  };
}

// 22 Hand-Drawn Manga Destiny Events × 3 Distinct Outcome Variants = 66 Fate Surprises!
export const EVENT_CARDS: EventCard[] = [
  makeEvent({
    id: 'oak_grant',
    title: '大木博士的研究獎金！',
    category: 'luck',
    emoji: '🎓',
    bgTint: '#F5EFE0',
    pokemonArtId: 1,
    illustration: './assets/destiny/oak_grant.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🎓 研究補助',
        description: '大木博士稱讚你的圖鑑進度，頒發獎金並贈送超級球！',
        effect: () => ({
          moneyDelta: 1100,
          grantItem: 'greatBall',
          grantCount: 2,
          summary: '獲得 ₽1,100 ＋ 超級球 ×2！',
        }),
      },
      {
        tag: '🌟 傑出發表',
        description: '你的生態紀錄登上關都期刊封面！博士加碼贈送神奇糖果！',
        effect: () => ({
          moneyDelta: 700,
          grantItem: 'rareCandy',
          grantCount: 1,
          summary: '獲得 ₽700 ＋ 神奇糖果 ×1！',
        }),
      },
      {
        tag: '🧪 實習助手',
        description: '幫博士整理研究所一整天，獲得全隊特訓經驗與高級球！',
        effect: () => ({
          expAll: 180,
          grantItem: 'ultraBall',
          grantCount: 1,
          summary: '全隊 EXP +180 ＋ 高級球 ×1！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'joy_tour',
    title: '喬伊小姐愛心巡迴車',
    category: 'npc',
    emoji: '💖',
    bgTint: '#FCE7F3',
    pokemonArtId: 113,
    illustration: './assets/events/center_heal.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '💖 全隊照護',
        description: '吉利蛋推著補給車經過！免費幫全隊回滿血並補充能量！',
        effect: () => ({
          healAll: true,
          energyDelta: 120,
          summary: '全隊 HP 全滿 ＋ 能量 +120 ⚡！',
        }),
      },
      {
        tag: '🧪 醫療物資',
        description: '喬伊小姐分送急救包！獲得全隊傷藥與能量飲料！',
        effect: () => ({
          healAll: true,
          grantItem: 'potion',
          grantCount: 1,
          grantItem2: 'energyDrink',
          grantCount2: 1,
          summary: '全隊滿血 ＋ 傷藥 ×1 ＋ 能量飲料 ×1！',
        }),
      },
      {
        tag: '🥚 營養特餐',
        description: '吉利蛋端出招牌營養蛋料理，全隊元氣爆發大幅升級！',
        effect: () => ({
          healAll: true,
          expAll: 190,
          summary: '全隊 HP 全滿 ＋ 經驗 +190！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'rocket_ambush',
    title: '火箭隊突然跳出來搶劫！',
    category: 'rocket',
    emoji: '🚀',
    bgTint: '#F2ECF6',
    pokemonArtId: 52,
    illustration: './assets/destiny/rocket_ambush.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '💸 攔路打劫',
        description: '「既然你誠心誠意地發問了…」火箭隊攔住去路搶錢！',
        effect: ({ isRocket }) => ({
          moneyDelta: isRocket ? 450 : -750,
          summary: isRocket ? '原來是自己人！手下孝敬了 ₽450！' : '被搶走 ₽750！（火箭隊反賺）',
        }),
      },
      {
        tag: '💥 反擊踢飛',
        description: '「好討厭的感覺啊～」你一腳踢飛熱氣球，撿到他們掉落的戰利品！',
        effect: () => ({
          moneyDelta: 450,
          grantItem: 'smokeBall',
          grantCount: 1,
          summary: '反賺 ₽450 ＋ 煙霧彈 ×1！',
        }),
      },
      {
        tag: '🌿 混亂掉包',
        description: '拉扯中掉了些零錢，但順手摸走了火箭隊口袋裡的神秘草藥！',
        effect: ({ isRocket }) => ({
          moneyDelta: isRocket ? 250 : -350,
          grantItem: 'bitterHerb',
          grantCount: 1,
          summary: isRocket ? '獲得 ₽250 ＋ 苦味草藥 ×1！' : '掉 ₽350，但撿到苦味草藥 ×1！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'mew_feather',
    title: '閃耀的夢幻幻影現身！',
    category: 'mew',
    emoji: '✨',
    bgTint: '#F6EBEF',
    pokemonArtId: 151,
    illustration: './assets/destiny/mew_feather.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '✨ 神秘羽毛',
        description: '天空劃過粉紅光芒，你撿到了夢幻遺跡的古老線索！',
        effect: () => ({
          mewClue: true,
          energyDelta: 80,
          summary: '獲得【夢幻線索 +1】＋ 能量 +80 ⚡！',
        }),
      },
      {
        tag: '🌸 幻光洗禮',
        description: '夢幻繞著你的隊伍嬉戲一圈，留下祝福與滿滿體力！',
        effect: () => ({
          mewClue: true,
          healAll: true,
          expAll: 130,
          summary: '【夢幻線索 +1】＋ 全隊滿血 ＋ EXP +130！',
        }),
      },
      {
        tag: '💎 遺落星塵',
        description: '粉紅星塵凝結成珍稀結晶，還指引著神殿方向！',
        effect: () => ({
          mewClue: true,
          moneyDelta: 750,
          summary: '【夢幻線索 +1】＋ ₽750！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'mew_stone',
    title: '神秘石碑的共鳴',
    category: 'mew',
    emoji: '🔮',
    bgTint: '#EFEAF5',
    pokemonArtId: 151,
    illustration: './assets/destiny/mew_stone.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🔮 古代暗號',
        description: '路邊石碑發光，浮現前往「夢幻遺跡神殿」的暗號！',
        effect: () => ({
          mewClue: true,
          expAll: 120,
          summary: '獲得【夢幻線索 +1】＋ 全隊 EXP +120！',
        }),
      },
      {
        tag: '⚡ 符文充能',
        description: '石碑釋放溫暖超能力波紋，直接把能量灌滿一大截！',
        effect: () => ({
          mewClue: true,
          energyDelta: 150,
          summary: '【夢幻線索 +1】＋ 能量 +150 ⚡！',
        }),
      },
      {
        tag: '🛡️ 古代結界',
        description: '石碑賜予你一枚守護符印，能隨時強化自家道館！',
        effect: () => ({
          mewClue: true,
          grantItem: 'fortressShield',
          grantCount: 1,
          summary: '【夢幻線索 +1】＋ 固守結界 ×1！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'snorlax_nap',
    title: '12 號道路靜音橋的卡比獸！',
    category: 'weather',
    emoji: '😴',
    bgTint: '#E5EEF2',
    pokemonArtId: 143,
    illustration: './assets/destiny/snorlax_nap.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '😴 靜音橋露營',
        description: '卡比獸打呼嚕擋住海上木棧道！只好原地露營吃橙橙果休息一回合，但全隊大進補！',
        effect: () => ({
          skipTurn: true,
          expAll: 220,
          healAll: true,
          summary: '下回合休息，但全隊滿血 ＋ EXP +220！',
        }),
      },
      {
        tag: '🪈 吹響寶可夢之笛',
        description: '吹響木製寶可夢之笛喚醒卡比獸！不用休息還送你能量與實戰經驗！',
        effect: () => ({
          expAll: 150,
          energyDelta: 90,
          summary: '免休息！全隊 EXP +150 ＋ 能量 +90 ⚡！',
        }),
      },
      {
        tag: '💦 翻身壓扁背包',
        description: '卡比獸翻身把棧道徹底封死，還壓壞了部分補給…只好休息整理！',
        effect: () => ({
          skipTurn: true,
          moneyDelta: -400,
          healAll: true,
          summary: '下回合休息 ＋ 損失 ₽400（全隊滿血）！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'abra_teleport',
    title: '野生凱西施展了瞬間移動！',
    category: 'teleport',
    emoji: '🌀',
    bgTint: '#F3E8FF',
    pokemonArtId: 63,
    illustration: './assets/destiny/abra_teleport.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '👑 直達石英高原',
        description: '咻一聲！超能力光芒直接把你傳送到石英高原聯盟大門前！',
        effect: () => ({
          teleportNodeId: 26,
          moneyDelta: 700,
          summary: '傳送至石英高原 ＋ 津貼 ₽700！',
        }),
      },
      {
        tag: '🎯 空間掌控',
        description: '凱西歪歪頭沒把你傳走，反而留下了空間念力遙控骰！',
        effect: () => ({
          grantItem: 'remoteDice',
          grantCount: 1,
          energyDelta: 60,
          summary: '獲得【遙控骰子 ×1】＋ 能量 +60 ⚡！',
        }),
      },
      {
        tag: '🌀 隨機錯位',
        description: '傳送門有點歪！被瞬移到交換中心門口，還撿到一點路費！',
        effect: () => ({
          teleportNodeId: 30,
          moneyDelta: 500,
          energyDelta: 50,
          summary: '傳送至交換中心 ＋ ₽500 ＋ 50⚡！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'pidgeot_tailwind',
    title: '大比鳥掀起幸運順風！',
    category: 'luck',
    emoji: '🌬️',
    bgTint: '#ECFCCB',
    pokemonArtId: 18,
    illustration: './assets/destiny/pidgeot_tailwind.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🌬️ 免費再擲',
        description: '強勁順風推著你前進，本回合立刻免費再擲一次骰子！',
        effect: () => ({
          extraRoll: true,
          energyDelta: 50,
          summary: '獲得【免費再擲一次】＋ 能量 +50 ⚡！',
        }),
      },
      {
        tag: '🎲 疾風銀骰',
        description: '大比鳥振翅送來精良銀色骰，讓後續趕路事半功倍！',
        effect: () => ({
          grantItem: 'greatDice',
          grantCount: 2,
          energyDelta: 40,
          summary: '獲得【銀色骰 ×2】＋ 能量 +40 ⚡！',
        }),
      },
      {
        tag: '🌪️ 順風破陣',
        description: '烈風鼓舞全隊鬥志，連帶吹來一支破城號角！',
        effect: () => ({
          extraRoll: true,
          grantItem: 'siegeHorn',
          grantCount: 1,
          summary: '【免費再擲一次】＋ 破城號角 ×1！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'meteor_shower',
    title: '月見山皮皮流星雨之夜',
    category: 'weather',
    emoji: '🌠',
    bgTint: '#E0E7FF',
    pokemonArtId: 35,
    illustration: './assets/destiny/meteor_shower.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🌠 星光鼓舞',
        description: '滿天流星灑落神秘能量，全隊寶可夢都受到鼓舞大幅成長！',
        effect: () => ({
          expAll: 180,
          energyDelta: 100,
          summary: '全隊 EXP +180 ＋ 能量 +100 ⚡！',
        }),
      },
      {
        tag: '🌙 月之隕石',
        description: '一顆閃閃發光的月之石碎片落在腳邊，賣給收藏家大賺一筆！',
        effect: () => ({
          moneyDelta: 1200,
          expAll: 90,
          summary: '賣出月之石賺 ₽1,200 ＋ EXP +90！',
        }),
      },
      {
        tag: '🍬 許願成真',
        description: '對著皮皮跳月舞的流星許願，願望化為神奇糖果！',
        effect: () => ({
          grantItem: 'rareCandy',
          grantCount: 1,
          energyDelta: 60,
          summary: '獲得【神奇糖果 ×1】＋ 能量 +60 ⚡！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'fossil_dig',
    title: '月見山深處的遠古化石！',
    category: 'economy',
    emoji: '🪨',
    bgTint: '#F5EFE0',
    pokemonArtId: 142,
    illustration: './assets/destiny/fossil_dig.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '琥珀 秘密琥珀',
        description: '在月見山岩層挖到封存遠古基因的秘密琥珀，交給尼比科學博物館賺翻了！',
        effect: () => ({
          moneyDelta: 1500,
          summary: '秘密琥珀研究獎金 ₽1,500！',
        }),
      },
      {
        tag: '⛏️ 貝殼化石塌方',
        description: '挖掘貝殼化石時引發小落石，花點整理費但撿到一枚實用的路障卡！',
        effect: () => ({
          moneyDelta: 550,
          grantItem: 'roadblock',
          grantCount: 1,
          summary: '獲得 ₽550 ＋ 路障卡 ×1！',
        }),
      },
      {
        tag: '🦴 遠古化石脈',
        description: '驚人運氣！同時發現甲殼化石與閃耀的古代能量晶石！',
        effect: () => ({
          moneyDelta: 1100,
          energyDelta: 120,
          summary: '獲得 ₽1,100 ＋ 能量 +120 ⚡！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'berry_harvest',
    title: '常磐樹果林大豐收！',
    category: 'luck',
    emoji: '🍓',
    bgTint: '#F6E8E8',
    pokemonArtId: 25,
    illustration: './assets/destiny/berry_harvest.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🍓 金色蔓莓',
        description: '皮卡丘帶你找到掛滿橙橙果與桃桃果的樹果叢，還採收了金色蔓莓！',
        effect: () => ({
          grantItem: 'goldenRazz',
          grantCount: 2,
          energyDelta: 60,
          summary: '獲得金色蔓莓 ×2 ＋ 能量 +60 ⚡！',
        }),
      },
      {
        tag: '💰 樹果市集',
        description: '把滿滿一籃橙橙果與紅蔓莓帶到鎮上分售，荷包瞬間鼓起來！',
        effect: () => ({
          moneyDelta: 1050,
          grantItem: 'razzBerry',
          grantCount: 2,
          summary: '賣果賺 ₽1,050 ＋ 紅蔓莓 ×2！',
        }),
      },
      {
        tag: '😋 樹果野餐',
        description: '夥伴們圍著滿籃桃桃果與橙橙果開起野餐，全員滿血大升級！',
        effect: () => ({
          healAll: true,
          expAll: 185,
          summary: '全隊 HP 全滿 ＋ 經驗 +185！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'found_doll',
    title: '紫苑寶可夢塔的替身娃娃！',
    category: 'rocket',
    emoji: '🧸',
    bgTint: '#EFEAF5',
    pokemonArtId: 94,
    illustration: './assets/destiny/found_doll.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🧸 替身娃娃',
        description: '在寶可夢塔霧中撿到神秘的皮皮玩偶與替身娃娃，拿去交換中心大有妙用！',
        effect: () => ({
          grantItem: 'substituteDoll',
          grantCount: 1,
          summary: '獲得【替身娃娃 ×1】！',
        }),
      },
      {
        tag: '🌿 暗影套組',
        description: '替身娃娃旁邊居然還藏著一束苦味草藥，簡直是偷換神套裝！',
        effect: () => ({
          grantItem: 'substituteDoll',
          grantCount: 1,
          grantItem2: 'bitterHerb',
          grantCount2: 1,
          summary: '獲得【替身娃娃 ×1】＋【苦味草藥 ×1】！',
        }),
      },
      {
        tag: '👻 耿鬼惡作劇',
        description: '剛伸手撿娃娃就被耿鬼嚇了一跳，慌亂掉了零錢但撿到煙霧彈！',
        effect: () => ({
          moneyDelta: -300,
          grantItem: 'smokeBall',
          grantCount: 2,
          summary: '掉 ₽300，但撿到煙霧彈 ×2！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'league_tax',
    title: '君莎小姐與卡蒂狗巡邏安檢',
    category: 'economy',
    emoji: '📋',
    bgTint: '#F6ECE2',
    pokemonArtId: 58,
    illustration: './assets/destiny/league_tax.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '📋 例行證照安檢',
        description: '君莎小姐騎著巡邏機車偕卡蒂狗抽查裝備，需繳交關都聯盟規費。',
        effect: ({ isRocket }) => ({
          moneyDelta: isRocket ? -350 : -700,
          summary: isRocket ? '火箭隊喬裝溜得快，只繳了 ₽350！' : '繳交聯盟安檢費 ₽700。',
        }),
      },
      {
        tag: '🏅 模範訓練家',
        description: '訓練家證照與精靈球保養得一塵不染！君莎小姐敬禮頒發獎勵金！',
        effect: () => ({
          moneyDelta: 650,
          energyDelta: 50,
          summary: '模範訓練家獎勵 +₽650 ＋ 50⚡！',
        }),
      },
      {
        tag: '🚨 補辦執照',
        description: '忘記隨身帶關都徽章盒！補辦手續費偏高，但獲贈一枚固守結界。',
        effect: ({ isRocket }) => ({
          moneyDelta: isRocket ? -450 : -950,
          grantItem: 'fortressShield',
          grantCount: 1,
          summary: isRocket ? '罰 ₽450 ＋ 固守結界 ×1' : '罰 ₽950 ＋ 固守結界 ×1',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'safari_ticket',
    title: '狩獵地帶免費邀請券！',
    category: 'teleport',
    emoji: '🎟️',
    bgTint: '#E9F2EA',
    pokemonArtId: 115,
    illustration: './assets/destiny/safari_ticket.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🎟️ 直飛樂園',
        description: '園長熱情邀請你直飛狩獵樂園，並附贈 2 顆高級球！',
        effect: () => ({
          teleportNodeId: 21,
          grantItem: 'ultraBall',
          grantCount: 2,
          summary: '直飛狩獵樂園 ＋ 高級球 ×2！',
        }),
      },
      {
        tag: '💵 門票轉讓',
        description: '把多出來的 VIP 門票高價轉賣，外加袋獸送的能量補給！',
        effect: () => ({
          moneyDelta: 950,
          energyDelta: 70,
          summary: '轉讓門票賺 ₽950 ＋ 70⚡！',
        }),
      },
      {
        tag: '🌿 秘境直通車',
        description: '園長私下給了秘密通道票，直接把你送到秘境樂園門口！',
        effect: () => ({
          teleportNodeId: 35,
          grantItem: 'goldenRazz',
          grantCount: 1,
          summary: '直飛秘境樂園 ＋ 金色蔓莓 ×1！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'eevee_parade',
    title: '玉虹百貨屋頂的伊布嘉年華！',
    category: 'npc',
    emoji: '🎉',
    bgTint: '#F7EFE0',
    pokemonArtId: 133,
    illustration: './assets/destiny/eevee_parade.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🎉 能量滿載',
        description: '街頭舉辦伊布派對！觀眾歡呼加油，灌滿滿滿的戰鬥能量！',
        effect: () => ({
          energyDelta: 170,
          moneyDelta: 550,
          summary: '能量 +170 ⚡ ＋ 派對獎金 ₽550！',
        }),
      },
      {
        tag: '🏆 踩街花車賞',
        description: '你的寶可夢意外成為派對人氣王，贏得豐厚冠軍賞金！',
        effect: () => ({
          moneyDelta: 1250,
          summary: '人氣王大獎 ₽1,250！',
        }),
      },
      {
        tag: '🎈 歡樂再出發',
        description: '被熱情的伊布隊伍一路推著跑，順勢獲得免費再擲一次！',
        effect: () => ({
          extraRoll: true,
          expAll: 110,
          summary: '【免費再擲一次】＋ 全隊 EXP +110！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'electabuzz_surge',
    title: '10 號道路無人發電廠充電站！',
    category: 'weather',
    emoji: '⚡',
    bgTint: '#F6F1DE',
    pokemonArtId: 125,
    illustration: './assets/destiny/electabuzz_surge.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '⚡ 超頻充能',
        description: '電擊獸幫你的裝備充飽電，還送你銀色骰！',
        effect: () => ({
          energyDelta: 150,
          grantItem: 'greatDice',
          grantCount: 1,
          summary: '能量 +150 ⚡ ＋ 銀色骰 ×1！',
        }),
      },
      {
        tag: '🔋 滿載電瓶',
        description: '瞬間充進超高電壓，並獲贈兩瓶能量飲料備用！',
        effect: () => ({
          energyDelta: 100,
          grantItem: 'energyDrink',
          grantCount: 2,
          summary: '能量 +100 ⚡ ＋ 能量飲料 ×2！',
        }),
      },
      {
        tag: '💥 跳電火花',
        description: '電壓太強導致小跳電，賠了 ₽300 修理費但全隊激發潛能！',
        effect: () => ({
          moneyDelta: -300,
          expAll: 210,
          energyDelta: 90,
          summary: '修理費 -₽300，但 EXP +210 ＋ 90⚡！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'jigglypuff_song',
    title: '胖丁的催眠演唱會',
    category: 'npc',
    emoji: '🎤',
    bgTint: '#F6EBEF',
    pokemonArtId: 39,
    illustration: './assets/destiny/jigglypuff_song.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🎤 舒眠安可',
        description: '胖丁拿起麥克風唱歌，大家睡得香甜、臉上被畫塗鴉但精神百倍！',
        effect: () => ({
          healAll: true,
          moneyDelta: -300,
          expAll: 150,
          summary: '門票 -₽300，全隊滿血 ＋ EXP +150！',
        }),
      },
      {
        tag: '🌟 貴賓合唱',
        description: '你撐住沒睡著並大力鼓掌！胖丁超開心送你大紅包與能量！',
        effect: () => ({
          moneyDelta: 800,
          energyDelta: 80,
          summary: '胖丁超開心！獲得 ₽800 ＋ 80⚡！',
        }),
      },
      {
        tag: '😴 睡過頭啦',
        description: '歌聲太催眠整隊直接睡翻，下回合睡過頭休息一次，但全隊大回血！',
        effect: () => ({
          skipTurn: true,
          healAll: true,
          energyDelta: 160,
          summary: '下回合休息，但全隊滿血 ＋ 160⚡！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'magikarp_salesman',
    title: '月見山前的 ₽500 鯉魚王大叔！',
    category: 'choice',
    emoji: '🐟',
    bgTint: '#F6ECE2',
    pokemonArtId: 129,
    illustration: './assets/destiny/magikarp_salesman.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🐟 經典 ₽500 推銷',
        description: '寶可夢中心角落的墨鏡大叔神神秘秘喊著「只要 ₽500 保證發大財！」，要賭一把嗎？',
        choices: [
          { label: '花 ₽500 賭一把！', sublabel: '60% 淨賺 ₽900＋金色骰 ×1', outcome: 'risk' },
          { label: '拿免費試用品就好', sublabel: '穩拿精靈球 ×2', outcome: 'safe' },
        ],
        effect: () => ({
          moneyDelta: 900,
          grantItem: 'ultraDice',
          grantCount: 1,
          summary: '開出大獎 ₽900 ＋ 金色骰 ×1！',
        }),
      },
      {
        tag: '🐟 鯉魚王特賣',
        description: '大叔清倉特賣！直接用半價把進階道具塞進你手裡！',
        effect: () => ({
          moneyDelta: -400,
          grantItem: 'greatBall',
          grantCount: 2,
          grantItem2: 'bitterHerb',
          grantCount2: 1,
          summary: '花 ₽400 買到超級球 ×2 ＋ 苦味草藥 ×1！',
        }),
      },
      {
        tag: '🎁 良心大放送',
        description: '今天大叔心情大好，免費送你一顆金色骰祝你發大財！',
        effect: () => ({
          grantItem: 'ultraDice',
          grantCount: 1,
          moneyDelta: 300,
          summary: '免費獲得金色骰 ×1 ＋ ₽300！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'gengar_bet',
    title: '耿鬼的惡作劇猜拳！',
    category: 'choice',
    emoji: '😈',
    bgTint: '#F3E8FF',
    pokemonArtId: 94,
    illustration: './assets/destiny/gengar_bet.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '😈 豪賭猜拳',
        description: '耿鬼笑嘻嘻邀你賭一把：贏了送滿滿能量與金幣，輸了被嚇掉錢！',
        choices: [
          { label: '接受耿鬼的挑戰！', sublabel: '60% 贏 ₽1,500＋100⚡，40% 掉 ₽600', outcome: 'risk' },
          { label: '請牠吃零食和平離開', sublabel: '全隊經驗 +90', outcome: 'safe' },
        ],
        effect: () => ({
          moneyDelta: 1500,
          energyDelta: 100,
          summary: '猜拳大勝！獲得 ₽1,500 ＋ 100⚡！',
        }),
      },
      {
        tag: '🎃 嚇到掉寶',
        description: '耿鬼原本想嚇你，結果反被你的寶可夢嚇跑，留下一地金幣！',
        effect: () => ({
          moneyDelta: 850,
          grantItem: 'roadblock',
          grantCount: 1,
          summary: '撿走 ₽850 ＋ 路障卡 ×1！',
        }),
      },
      {
        tag: '👻 影子戲法',
        description: '耿鬼偷偷摸走一些零錢，但留下神出鬼沒的遙控骰作為賠禮！',
        effect: () => ({
          moneyDelta: -450,
          grantItem: 'remoteDice',
          grantCount: 1,
          summary: '失去 ₽450，但獲得遙控骰子 ×1！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'dojo_sparring',
    title: '金黃格鬥道場特訓！',
    category: 'npc',
    emoji: '🥊',
    bgTint: '#FFEDD5',
    pokemonArtId: 68,
    illustration: './assets/destiny/dojo_sparring.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🥊 實戰切磋',
        description: '怪力邀請你的寶可夢切磋拳腳，大家戰力瞬間暴漲！',
        effect: () => ({
          expAll: 240,
          summary: '特訓大成功！全隊 EXP +240！',
        }),
      },
      {
        tag: '📯 攻城秘傳',
        description: '道場師父傳授破盾重擊，並贈送一支破城號角！',
        effect: () => ({
          expAll: 120,
          grantItem: 'siegeHorn',
          grantCount: 1,
          summary: '全隊 EXP +120 ＋ 破城號角 ×1！',
        }),
      },
      {
        tag: '🏆 踢館賞金',
        description: '你的王牌連贏三場友誼賽，拿下道場獎金與滿滿鬥志！',
        effect: () => ({
          moneyDelta: 900,
          energyDelta: 90,
          summary: '友誼賽全勝！₽900 ＋ 90⚡！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'lapras_ferry',
    title: '枯葉港拉普拉斯渡海快艇！',
    category: 'luck',
    emoji: '🌊',
    bgTint: '#E6EFF5',
    pokemonArtId: 131,
    illustration: './assets/destiny/lapras_ferry.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '🌊 聖安奴號贈禮',
        description: '遠眺枯葉港的聖安奴號，溫柔的拉普拉斯送來金色骰與煙霧彈祝你一路順風！',
        effect: () => ({
          grantItem: 'ultraDice',
          grantCount: 1,
          grantItem2: 'smokeBall',
          grantCount2: 1,
          moneyDelta: 500,
          summary: '獲得【金色骰 ×1】＋【煙霧彈 ×1】＋ ₽500！',
        }),
      },
      {
        tag: '⚓ 沉船金幣',
        description: '拉普拉斯潛進海底撈起一袋閃亮古幣送給你！',
        effect: () => ({
          moneyDelta: 1350,
          summary: '海底尋寶大賺 ₽1,350！',
        }),
      },
      {
        tag: '🎵 碧海歌聲',
        description: '乘著海風聽拉普拉斯唱歌，全隊身心舒暢元氣全滿！',
        effect: () => ({
          healAll: true,
          energyDelta: 140,
          extraRoll: true,
          summary: '全隊滿血 ＋ 140⚡ ＋ 免費再擲一次！',
        }),
      },
    ],
  }),

  makeEvent({
    id: 'mewtwo_pressure',
    title: '華藍洞窟的神秘震動…',
    category: 'mew',
    emoji: '👁️',
    bgTint: '#EDE9FE',
    pokemonArtId: 150,
    illustration: './assets/destiny/mewtwo_pressure.jpg',
    isCustomArt: true,
    variants: [
      {
        tag: '👁️ 超能共鳴',
        description: '遠方傳來震撼的超能力波動，讓你發現了隱藏的夢幻線索與能量！',
        effect: () => ({
          mewClue: true,
          energyDelta: 120,
          summary: '獲得【夢幻線索 +1】＋ 能量 +120 ⚡！',
        }),
      },
      {
        tag: '⚡ 霸氣覺醒',
        description: '面對強敵威壓毫不退縮，全隊激發出驚人的實戰經驗！',
        effect: () => ({
          mewClue: true,
          expAll: 200,
          summary: '【夢幻線索 +1】＋ 全隊 EXP +200！',
        }),
      },
      {
        tag: '💥 精神衝擊',
        description: '強烈超能衝擊震落了些金幣，但你牢牢記住了神殿座標！',
        effect: () => ({
          mewClue: true,
          moneyDelta: -450,
          energyDelta: 180,
          summary: '【夢幻線索 +1】＋ 180⚡（損失 ₽450）！',
        }),
      },
    ],
  }),
];
