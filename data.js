// 宝宝双语卡片 + 爸爸口语句库
// 字段：e=emoji, c=颜色(仅颜色卡), zh=普通话, py=拼音, en=英语, yue=粤语提示(接近化州白话，可选播放)
window.CARD_DECKS = [
  {
    id: "family", name: "家人", icon: "👨‍👩‍👧",
    items: [
      { e: "👨", zh: "爸爸", py: "bà ba", en: "Daddy", yue: "爸爸" },
      { e: "👩", zh: "妈妈", py: "mā ma", en: "Mommy", yue: "妈妈" },
      { e: "👶", zh: "宝宝", py: "bǎo bao", en: "Baby", yue: "BB" },
      { e: "👴", zh: "爷爷", py: "yé ye", en: "Grandpa", yue: "阿爷" },
      { e: "👵", zh: "奶奶", py: "nǎi nai", en: "Grandma", yue: "阿嫲" },
      { e: "🤗", zh: "抱抱", py: "bào bao", en: "Hug", yue: "攬攬" }
    ]
  },
  {
    id: "animals", name: "动物", icon: "🐶",
    items: [
      { e: "🐶", zh: "小狗", py: "xiǎo gǒu", en: "Dog", yue: "狗仔" },
      { e: "🐱", zh: "小猫", py: "xiǎo māo", en: "Cat", yue: "貓仔" },
      { e: "🐟", zh: "鱼", py: "yú", en: "Fish", yue: "魚" },
      { e: "🐦", zh: "小鸟", py: "xiǎo niǎo", en: "Bird", yue: "雀仔" },
      { e: "🐮", zh: "牛", py: "niú", en: "Cow", yue: "牛" },
      { e: "🐷", zh: "小猪", py: "xiǎo zhū", en: "Pig", yue: "豬仔" },
      { e: "🐔", zh: "鸡", py: "jī", en: "Chicken", yue: "雞" },
      { e: "🦆", zh: "鸭子", py: "yā zi", en: "Duck", yue: "鴨" },
      { e: "🐰", zh: "兔子", py: "tù zi", en: "Rabbit", yue: "兔仔" },
      { e: "🐘", zh: "大象", py: "dà xiàng", en: "Elephant", yue: "大笨象" },
      { e: "🐒", zh: "猴子", py: "hóu zi", en: "Monkey", yue: "馬騮" },
      { e: "🐯", zh: "老虎", py: "lǎo hǔ", en: "Tiger", yue: "老虎" }
    ]
  },
  {
    id: "food", name: "吃的", icon: "🍎",
    items: [
      { e: "🍎", zh: "苹果", py: "píng guǒ", en: "Apple", yue: "蘋果" },
      { e: "🍌", zh: "香蕉", py: "xiāng jiāo", en: "Banana", yue: "香蕉" },
      { e: "🍊", zh: "橙子", py: "chéng zi", en: "Orange", yue: "橙" },
      { e: "🍇", zh: "葡萄", py: "pú tao", en: "Grapes", yue: "提子" },
      { e: "🍉", zh: "西瓜", py: "xī guā", en: "Watermelon", yue: "西瓜" },
      { e: "🍓", zh: "草莓", py: "cǎo méi", en: "Strawberry", yue: "士多啤梨" },
      { e: "🥛", zh: "牛奶", py: "niú nǎi", en: "Milk", yue: "奶" },
      { e: "💧", zh: "水", py: "shuǐ", en: "Water", yue: "水" },
      { e: "🍚", zh: "米饭", py: "mǐ fàn", en: "Rice", yue: "飯" },
      { e: "🥚", zh: "鸡蛋", py: "jī dàn", en: "Egg", yue: "雞蛋" },
      { e: "🍞", zh: "面包", py: "miàn bāo", en: "Bread", yue: "麵包" },
      { e: "🍪", zh: "饼干", py: "bǐng gān", en: "Cookie", yue: "餅乾" }
    ]
  },
  {
    id: "colors", name: "颜色", icon: "🎨",
    items: [
      { c: "#ef4444", zh: "红色", py: "hóng sè", en: "Red", yue: "紅色" },
      { c: "#facc15", zh: "黄色", py: "huáng sè", en: "Yellow", yue: "黃色" },
      { c: "#3b82f6", zh: "蓝色", py: "lán sè", en: "Blue", yue: "藍色" },
      { c: "#22c55e", zh: "绿色", py: "lǜ sè", en: "Green", yue: "綠色" },
      { c: "#f97316", zh: "橙色", py: "chéng sè", en: "Orange", yue: "橙色" },
      { c: "#a855f7", zh: "紫色", py: "zǐ sè", en: "Purple", yue: "紫色" },
      { c: "#f472b6", zh: "粉色", py: "fěn sè", en: "Pink", yue: "粉紅色" },
      { c: "#111827", zh: "黑色", py: "hēi sè", en: "Black", yue: "黑色" },
      { c: "#ffffff", zh: "白色", py: "bái sè", en: "White", yue: "白色" }
    ]
  },
  {
    id: "body", name: "身体", icon: "👀",
    items: [
      { e: "👀", zh: "眼睛", py: "yǎn jing", en: "Eyes", yue: "眼" },
      { e: "👃", zh: "鼻子", py: "bí zi", en: "Nose", yue: "鼻" },
      { e: "👄", zh: "嘴巴", py: "zuǐ ba", en: "Mouth", yue: "嘴" },
      { e: "👂", zh: "耳朵", py: "ěr duo", en: "Ears", yue: "耳仔" },
      { e: "✋", zh: "小手", py: "xiǎo shǒu", en: "Hand", yue: "手" },
      { e: "🦶", zh: "小脚", py: "xiǎo jiǎo", en: "Foot", yue: "腳" },
      { e: "🦷", zh: "牙齿", py: "yá chǐ", en: "Teeth", yue: "牙" },
      { e: "💇", zh: "头发", py: "tóu fa", en: "Hair", yue: "頭髮" }
    ]
  },
  {
    id: "daily", name: "日常", icon: "🛁",
    items: [
      { e: "👋", zh: "你好", py: "nǐ hǎo", en: "Hello", yue: "你好" },
      { e: "🙏", zh: "谢谢", py: "xiè xie", en: "Thank you", yue: "多謝" },
      { e: "👋", zh: "再见", py: "zài jiàn", en: "Bye-bye", yue: "拜拜" },
      { e: "🛁", zh: "洗澡", py: "xǐ zǎo", en: "Bath time", yue: "沖涼" },
      { e: "😴", zh: "睡觉", py: "shuì jiào", en: "Sleep", yue: "瞓覺" },
      { e: "🍽️", zh: "吃饭", py: "chī fàn", en: "Eat", yue: "食飯" },
      { e: "👟", zh: "鞋子", py: "xié zi", en: "Shoes", yue: "鞋" },
      { e: "🚗", zh: "汽车", py: "qì chē", en: "Car", yue: "車" },
      { e: "⚽", zh: "球", py: "qiú", en: "Ball", yue: "波" },
      { e: "📖", zh: "书", py: "shū", en: "Book", yue: "書" },
      { e: "🧸", zh: "玩具", py: "wán jù", en: "Toy", yue: "玩具" },
      { e: "🌙", zh: "月亮", py: "yuè liang", en: "Moon", yue: "月光" }
    ]
  }
];

// 爸爸日常口语：在真实带娃场景里直接对女儿说的短句（英语磨耳朵 + 爸爸练口语）
window.PARENT_SCENES = [
  {
    id: "morning", name: "起床", icon: "🌞",
    lines: [
      { en: "Good morning, sweetie!", zh: "早上好，宝贝！" },
      { en: "Did you sleep well?", zh: "睡得好吗？" },
      { en: "Let's get up.", zh: "我们起床吧。" },
      { en: "Let's wash your face.", zh: "我们洗脸吧。" },
      { en: "Arms up!", zh: "举起手！（穿衣服）" }
    ]
  },
  {
    id: "meal", name: "吃饭", icon: "🍚",
    lines: [
      { en: "Are you hungry?", zh: "你饿了吗？" },
      { en: "Open your mouth. Ah!", zh: "张开嘴巴，啊！" },
      { en: "Yummy! Do you want more?", zh: "好吃！还要吗？" },
      { en: "Drink some water.", zh: "喝点水。" },
      { en: "All done!", zh: "吃完啦！" }
    ]
  },
  {
    id: "play", name: "玩耍", icon: "🧸",
    lines: [
      { en: "Let's play together!", zh: "我们一起玩吧！" },
      { en: "Where is the ball?", zh: "球在哪里？" },
      { en: "Can you find the red one?", zh: "你能找到红色的吗？" },
      { en: "Your turn!", zh: "轮到你啦！" },
      { en: "Let's clean up the toys.", zh: "我们收拾玩具吧。" }
    ]
  },
  {
    id: "out", name: "出门", icon: "🚗",
    lines: [
      { en: "Let's put on your shoes.", zh: "我们穿鞋吧。" },
      { en: "Hold my hand.", zh: "牵着我的手。" },
      { en: "Look! A doggy!", zh: "看！一只小狗！" },
      { en: "Say bye-bye!", zh: "说拜拜！" },
      { en: "Let's go home.", zh: "我们回家吧。" }
    ]
  },
  {
    id: "bath", name: "洗澡", icon: "🛁",
    lines: [
      { en: "It's bath time!", zh: "洗澡时间到！" },
      { en: "Is the water warm?", zh: "水暖和吗？" },
      { en: "Let's wash your hair.", zh: "我们洗头发吧。" },
      { en: "Splash, splash!", zh: "啪啦啪啦（玩水）！" },
      { en: "Let's dry you off.", zh: "我们擦干身体吧。" }
    ]
  },
  {
    id: "night", name: "睡觉", icon: "🌙",
    lines: [
      { en: "It's time for bed.", zh: "该睡觉啦。" },
      { en: "Let's brush your teeth.", zh: "我们刷牙吧。" },
      { en: "Which book do you want?", zh: "你想看哪本书？" },
      { en: "I love you so much.", zh: "我非常爱你。" },
      { en: "Good night, sweet dreams.", zh: "晚安，做个好梦。" }
    ]
  },
  {
    id: "praise", name: "鼓励", icon: "👏",
    lines: [
      { en: "Good job!", zh: "做得好！" },
      { en: "Well done, sweetie!", zh: "真棒，宝贝！" },
      { en: "You did it!", zh: "你做到啦！" },
      { en: "Try again. You can do it!", zh: "再试一次，你可以的！" },
      { en: "Give me a high five!", zh: "来击个掌！" }
    ]
  }
];
