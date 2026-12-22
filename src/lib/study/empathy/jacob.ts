import type { Story } from './types';

const GENESIS_27: Story = {
  book: 'Genesis', chapter: 27, title: 'The stolen blessing', status: 'draft',
  people: [
    {
      who: 'Isaac', role: 'The father, old and blind', refs: 'Genesis 27:1–4, 27:18–35',
      textSays: `Old and unable to see, he planned to bless Esau. He was suspicious all the way through: "The voice is Jacob's voice, but the hands are the hands of Esau." When he found out, he "trembled very exceedingly", and still said of Jacob, "yea, and he shall be blessed".`,
      shaped: [
        { text: `As a boy he'd been tied up and laid on an altar by his own father.`, refs: 'Genesis 22:9' },
        { text: `He'd loved Rebekah from the start, and she was his comfort after his mother died.`, refs: 'Genesis 24:67' },
        { text: `He prayed for her when she couldn't have children. The twins came after twenty years.`, refs: 'Genesis 25:20–26' },
        { text: `He "loved Esau, because he did eat of his venison". He had a favourite, and everyone knew.`, refs: 'Genesis 25:28' },
      ],
      imagine: [
        `He can't see, so he uses everything he has left. He asks. He touches. He smells the coat. He says out loud that something is wrong, and his own son looks at a blind man and says it again. Picture replaying that afterwards: he knew, and he let himself be talked out of knowing.`,
        `Then the second blow. Jacob isn't a cook, and he couldn't have got at Esau's clothes on his own. At some point in the dark it must have dawned on him who had made that meal. She'd made it the way he liked it.`,
        `This was the woman he'd prayed for. His son lied to him for a minute. His wife had listened at the door, planned it, dressed the boy and stood somewhere close by while it happened. He'd have to eat at her table that night.`,
        `And the boy he adored is on the floor, howling for a blessing, and there isn't one to give. Maybe that was the worst of it: he'd done everything right by the wrong son, and couldn't undo a word.`,
      ],
      otherWay: `Or the trembling was about something else. Rebekah had been told before the birth that "the elder shall serve the younger" (Genesis 25:23). If Isaac knew that, he'd been planning to bless his favourite in spite of it. Perhaps he shook because he realised what he'd been fighting, and stopped.`,
      cost: [
        { text: `He sent Jacob away with a second blessing, this time knowing exactly who he was talking to.`, refs: 'Genesis 28:1–4' },
        { text: `He lived on for decades with one son gone. When he died, "his sons Esau and Jacob buried him".`, refs: 'Genesis 35:28–29' },
      ],
    },
    {
      who: 'Esau', role: 'The older twin', refs: 'Genesis 27:30–41',
      textSays: `He "cried with a great and exceeding bitter cry", and begged, "Bless me, even me also, O my father." He said Jacob had "supplanted me these two times". Then he hated his brother and planned to kill him once their father was dead.`,
      shaped: [
        { text: `He was a hunter, a man of the field, and his father loved him for what he brought home.`, refs: 'Genesis 25:27–28' },
        { text: `He'd come in faint one day and his brother made him pay for a bowl of stew with his birthright.`, refs: 'Genesis 25:29–34' },
        { text: `His mother loved the other one. His marriages had been "a grief of mind" to both parents.`, refs: 'Genesis 25:28; Genesis 26:34–35' },
      ],
      imagine: [
        `Picture coming in hot and proud with the food, saying sit up, Dad, and hearing him ask who you are.`,
        `He says his brother's name. He doesn't say his mother's. But they were his clothes, and she kept them in her house. Did he work it out there and then, or later, lying awake? Your brother cheating you is one thing. Your mother helping him do up the buttons is another.`,
        `"Hast thou but one blessing, my father?" (Genesis 27:38) is a grown man, a strong one, asking whether there's anything left over for him. That isn't really a question about land. Rage often sits right on top of a question like that.`,
      ],
      otherWay: `Or part of the pain was knowing he'd laughed off the birthright himself. The text is hard on him: "thus Esau despised his birthright" (Genesis 25:34). Losing something hurts differently when you once acted as if it was worth a bowl of lentils.`,
      cost: [
        { text: `He saw that his Canaanite wives displeased his father, so he married again, from Ishmael's family. He was still trying to get it right.`, refs: 'Genesis 28:8–9' },
        { text: `Twenty years on, with four hundred men behind him, he "ran to meet him, and embraced him, and fell on his neck, and kissed him: and they wept".`, refs: 'Genesis 33:1–4' },
        { text: `He turned down Jacob's presents at first: "I have enough, my brother".`, refs: 'Genesis 33:9' },
      ],
    },
    {
      who: 'Rebekah', role: 'The mother', refs: 'Genesis 27:5–17, 27:42–46',
      textSays: `She overheard Isaac, cooked the meal, dressed Jacob in Esau's clothes and put goat skins on his hands. When he worried about a curse, she said, "Upon me be thy curse, my son". Then she sent him to her brother for "a few days".`,
      shaped: [
        { text: `As a young woman she left everyone she knew for a man she'd never met. They asked her, and she said, "I will go."`, refs: 'Genesis 24:57–58' },
        { text: `The pregnancy was so rough she asked God why. The answer was about her boys: "the elder shall serve the younger".`, refs: 'Genesis 25:22–23' },
        { text: `Nowhere does the text say she told Isaac what she'd heard.`, refs: 'Genesis 25:22–28' },
        { text: `Her family had its own way of doing business. Her brother Laban turns out to be better at swapping people in the dark than she is.`, refs: 'Genesis 24:29; Genesis 29:23–25' },
      ],
      imagine: [
        `Picture carrying a sentence from God for most of your adult life and never telling your husband. Maybe she tried once and he changed the subject to venison. Maybe she was waiting for him to notice who Jacob was. Now he's about to give it all to the wrong boy, today, before supper.`,
        `So she does what she'd done as a girl by the well: decides quickly and moves fast. She might have called it faith. Under that there may have been something plainer. She loved this one more, and she couldn't bear to watch him come second again.`,
        `Did she hear Esau cry out? They lived in tents. He was hers too. She carried them both, and she'd just broken one of them to lift up the other.`,
      ],
      otherWay: `Or she'd stopped trusting Isaac to do right and decided to take the blame on herself. "Upon me be thy curse" is a mother stepping in front of her son. It's also someone who knew very well there'd be something to step in front of.`,
      cost: [
        { text: `She lost them both that day, which was the very thing she feared: "why should I be deprived also of you both in one day?"`, refs: 'Genesis 27:45' },
        { text: `The "few days" became twenty years.`, refs: 'Genesis 27:44; Genesis 31:38' },
        { text: `The Bible never shows her with Jacob again. When he finally comes home, it's his father he comes to. We hear where she was buried, long afterwards.`, refs: 'Genesis 35:27; Genesis 49:31' },
      ],
    },
    {
      who: 'Jacob', role: 'The younger twin', refs: 'Genesis 27:11–29, 27:41–43',
      textSays: `His objection was about being caught: "My father peradventure will feel me". He told his father, "I am Esau thy firstborn", and when asked how he'd been so quick, he brought God into it. He got the blessing and had to run.`,
      shaped: [
        { text: `He was born holding his brother's heel, and named for it.`, refs: 'Genesis 25:26' },
        { text: `He was a plain man, dwelling in tents, with a father who loved the hunter.`, refs: 'Genesis 25:27–28' },
        { text: `He'd already shown he could spot a weak moment and name his price.`, refs: 'Genesis 25:31–33' },
      ],
      imagine: [
        `Picture standing in your brother's clothes while your father, who has never looked at you like that, pulls you close and breathes you in. It's the tenderest he's ever been. And it's for Esau.`,
        `He got every word of that blessing and he'd know for the rest of his life that none of it was said to him. You can win something so completely that you can't enjoy it.`,
      ],
      otherWay: `Or he was a son doing what his mother told him. She says "obey my voice" more than once (Genesis 27:8, 13). He was grown, but some people are never quite old enough to say no to the parent who loves them best.`,
      cost: [
        { text: `Alone on the road with a stone for a pillow.`, refs: 'Genesis 28:10–11' },
        { text: `His uncle switched brides on him in the dark, and Jacob asked, "wherefore then hast thou beguiled me?"`, refs: 'Genesis 29:25' },
        { text: `When he met Esau again he bowed seven times, and asked him to take a gift he called "my blessing".`, refs: 'Genesis 33:3, 11' },
      ],
    },
    {
      who: 'The marriage', role: 'Isaac and Rebekah, afterwards', refs: 'Genesis 27:46–28:5',
      textSays: `They do speak again. She tells him she's "weary of my life because of the daughters of Heth", and he sends Jacob to find a wife. She doesn't mention that Esau plans to kill him.`,
      shaped: [
        { text: `They'd each picked a son a long time ago.`, refs: 'Genesis 25:28' },
      ],
      imagine: [
        `Look at what she doesn't tell him. Even now, with one son about to murder the other, she manages him. He goes along with it. Maybe he sees through it this time and is simply too tired to say so.`,
        `Picture the two of them in that tent with both boys gone. Two people who once couldn't believe their luck. Neither of them says it. How long can you live with someone when the biggest thing between you never comes up?`,
      ],
      otherWay: `Or it did come up, and nobody wrote it down. They're buried side by side.`,
      cost: [
        { text: `Isaac and Rebekah were laid in the same cave as Abraham and Sarah.`, refs: 'Genesis 49:31' },
      ],
    },
  ],
  chain: {
    title: 'How it ran through the family',
    links: [
      { text: `Abraham's house had already sent one son away so the other could inherit.`, refs: 'Genesis 21:10–14' },
      { text: `Isaac picked Esau. Rebekah picked Jacob.`, refs: 'Genesis 25:28' },
      { text: `Jacob, who'd used darkness and a disguise, was given the wrong bride in the dark.`, refs: 'Genesis 29:23–25' },
      { text: `He picked a favourite too: "Israel loved Joseph more than all his children".`, refs: 'Genesis 37:3' },
      { text: `He'd fooled his father with a goat and his brother's clothes. His own sons fooled him with a goat and their brother's coat.`, refs: 'Genesis 27:15–16; Genesis 37:31–33' },
      { text: `Then Joseph, with every reason to pay them back, "comforted them, and spake kindly unto them". Somebody finally put it down.`, refs: 'Genesis 50:19–21' },
    ],
  },
  ask: 'Who do you feel for first? Now try the one you skipped.',
};

const GENESIS_29: Story = {
  book: 'Genesis', chapter: 29, title: 'Leah, in the morning', status: 'draft',
  people: [
    {
      who: 'Leah', role: 'The older sister', refs: 'Genesis 29:16–17, 29:23–35',
      textSays: `She was "tender eyed", and her sister was beautiful. Her father brought her to Jacob in the evening. "In the morning, behold, it was Leah". She named her sons after what she hoped would happen: "now therefore my husband will love me".`,
      shaped: [
        { text: `The first time she's described, it's next to Rachel.`, refs: 'Genesis 29:17' },
        { text: `Nobody records her being asked. Her father "took Leah his daughter, and brought her to him".`, refs: 'Genesis 29:23' },
      ],
      imagine: [
        `Picture knowing, all night, what the daylight was going to do to his face.`,
        `She might have loved him already. She'd watched him work seven years for her sister, and seen what it looks like when a man thinks seven years is nothing. Maybe she hoped a little of that would spill over onto her.`,
        `Then read the boys' names in order. He'll love me now. God heard I was hated. This time he'll stay. You can hear the hope getting smaller. Then the fourth: "Now will I praise the LORD" (Genesis 29:35). His name isn't about Jacob at all.`,
      ],
      otherWay: `Or she'd gone along with it, and lived with that too. Her sister accuses her to her face one day, and Leah answers, "Is it a small matter that thou hast taken my husband?" (Genesis 30:15). Both of them had something to be angry about.`,
      cost: [
        { text: `Jacob "loved also Rachel more than Leah", and it never changed.`, refs: 'Genesis 29:30' },
        { text: `It was Leah he asked to be buried beside.`, refs: 'Genesis 49:29–31' },
        { text: `Judah, the boy she praised God for, is named in the family line of Jesus.`, refs: 'Matthew 1:2–3' },
      ],
    },
    {
      who: 'Rachel', role: 'The younger sister', refs: 'Genesis 29:18–30:2',
      textSays: `Jacob loved her and worked for her. On her wedding day her sister was sent instead. She married him a week later. Then she had no children, "envied her sister", and told Jacob, "Give me children, or else I die."`,
      shaped: [
        { text: `She was a shepherd, and he'd kissed her and wept the day they met.`, refs: 'Genesis 29:9–11' },
      ],
      imagine: [
        `She waited those seven years too. Picture hearing the music of your own wedding from wherever they'd put you.`,
        `Everyone in that house thought she was the lucky one. She had his heart, and she'd have to watch her sister carry his children, one after another, and be asked to hold them.`,
      ],
      cost: [
        { text: `She did have a son, and named him Joseph, asking for another.`, refs: 'Genesis 30:22–24' },
        { text: `She died on the road giving birth to the second. She called him "Ben-oni", son of my sorrow; his father renamed him Benjamin.`, refs: 'Genesis 35:16–19' },
      ],
    },
    {
      who: 'Jacob', role: 'The groom', refs: 'Genesis 29:18–30',
      textSays: `Seven years "seemed unto him but a few days, for the love he had to her". Then he woke up next to Leah and said to Laban, "wherefore then hast thou beguiled me?"`,
      shaped: [
        { text: `He'd told a man who couldn't see, "I am Esau thy firstborn".`, refs: 'Genesis 27:19' },
      ],
      imagine: [
        `Laban's answer is about not putting "the younger before the firstborn" (Genesis 29:26). Of all the sentences in the world. Picture Jacob opening his mouth to argue, and hearing his father's voice.`,
        `He might have understood something that morning about what he'd done. It didn't make him any kinder to Leah.`,
      ],
      cost: [
        { text: `Another seven years' work, and two sisters under one roof.`, refs: 'Genesis 29:27–30' },
        { text: `The sisters' rivalry became their sons' rivalry.`, refs: 'Genesis 37:2–4' },
      ],
    },
    {
      who: 'Zilpah and Bilhah', role: 'The maids, given as gifts', refs: 'Genesis 29:24, 29:29',
      textSays: `Laban gave Zilpah to Leah and Bilhah to Rachel. Later each was given to Jacob, and they bore four of his sons. Neither of them speaks.`,
      shaped: [
        { text: `The sisters decide, and the maids are handed over: "Behold my maid Bilhah, go in unto her".`, refs: 'Genesis 30:3–9' },
      ],
      imagine: [
        `Four of the twelve tribes come from two women whose feelings nobody wrote down. Picture having your baby named by someone else, as a point scored against her sister.`,
      ],
      cost: [
        { text: `Bilhah was harmed again, years later, by Jacob's eldest son.`, refs: 'Genesis 35:22' },
      ],
    },
  ],
  ask: 'Whose love have you been trying to earn? What would your fourth name be?',
};

const GENESIS_37: Story = {
  book: 'Genesis', chapter: 37, title: 'The coat and the pit', status: 'draft',
  people: [
    {
      who: 'Joseph', role: 'Seventeen, and his father\'s favourite', refs: 'Genesis 37:2–28',
      textSays: `He brought his father bad reports about his brothers, wore the coat, and told them his dreams, twice. Sent to check on them, he was stripped, thrown in a dry pit and sold for "twenty pieces of silver". This chapter doesn't say what he said in the pit.`,
      shaped: [
        { text: `His mother had died on the road when his little brother was born.`, refs: 'Genesis 35:16–19' },
        { text: `When they met Esau, his father lined the family up by how much he'd hate to lose them. Joseph and Rachel were at the very back, the safest place.`, refs: 'Genesis 33:1–2' },
      ],
      imagine: [
        `He may honestly not have known. When you've been adored your whole life, you can think everyone finds you as wonderful as your dad does. Picture telling them the dream and waiting for them to be pleased.`,
        `Then the pit, and the sound of them eating. He knew every one of those voices.`,
      ],
      otherWay: `Or he knew very well, and the reports and the dreams were a lonely boy's way of getting some power in a house where ten brothers couldn't say a kind word to him.`,
      cost: [
        { text: `His brothers remembered it over twenty years later: "we saw the anguish of his soul, when he besought us, and we would not hear".`, refs: 'Genesis 42:21' },
        { text: `He was a slave, and then a prisoner. He was thirty before he stood in front of Pharaoh.`, refs: 'Genesis 39:1, 20; Genesis 41:46' },
      ],
    },
    {
      who: 'The brothers', role: 'Ten sons who weren\'t the favourite', refs: 'Genesis 37:4–32',
      textSays: `They "hated him, and could not speak peaceably unto him". They planned to kill him, then sat down to eat. They dipped the coat in goat's blood and asked their father, "know now whether it be thy son's coat or no."`,
      shaped: [
        { text: `They were the sons of Leah, whom Jacob loved less, and of the two maids.`, refs: 'Genesis 29:30–35; Genesis 37:2' },
        { text: `They'd watched their father sort them into rows by value when he thought Esau was coming to kill them.`, refs: 'Genesis 33:1–2' },
      ],
      imagine: [
        `The coat did the talking every single day. Picture being older, doing the real work, and seeing him come over the hill in it.`,
        `They say thy son's coat. They can't say our brother's. And then they have to stand there and watch what it does to the old man, and find out that getting rid of the favourite doesn't make you the favourite.`,
      ],
      otherWay: `They weren't one person. Reuben meant to come back for him and tore his clothes when he couldn't. Judah said "he is our brother and our flesh", and sold him in the same breath (Genesis 37:27). Most crowds have a few people in them who know better.`,
      cost: [
        { text: `They kept the secret for more than twenty years. When trouble came, it was the first thing they thought of: "We are verily guilty concerning our brother".`, refs: 'Genesis 42:21' },
        { text: `Judah later offered himself as a slave so that Benjamin could go home.`, refs: 'Genesis 44:33–34' },
      ],
    },
    {
      who: 'Jacob', role: 'The father', refs: 'Genesis 37:3–4, 37:31–35',
      textSays: `He loved Joseph "more than all his children" and let everyone see it. Shown the coat, he said, "Joseph is without doubt rent in pieces." He "refused to be comforted".`,
      shaped: [
        { text: `He'd grown up as the one his father didn't pick.`, refs: 'Genesis 25:28' },
        { text: `He'd once put on his brother's clothes and goat skins to fool his own father.`, refs: 'Genesis 27:15–16' },
        { text: `Rachel was gone, and Joseph was her boy.`, refs: 'Genesis 30:22–24; Genesis 35:19' },
      ],
      imagine: [
        `You'd think he, of all people, would know what a favourite does to a house. Maybe he did know and couldn't help it. Every time he looked at that boy he might have seen her.`,
        `Then his sons gather round to comfort him, and he turns them all away. Picture being one of them, with the truth in your mouth, watching your father say he'll go to his grave crying.`,
      ],
      cost: [
        { text: `He mourned "many days", and afterwards kept Benjamin close, "Lest peradventure mischief befall him".`, refs: 'Genesis 37:34; Genesis 42:4' },
        { text: `When they told him Joseph was alive, his "heart fainted, for he believed them not".`, refs: 'Genesis 45:26' },
      ],
    },
  ],
  ask: 'Were you the favourite, or did you watch one? What did it teach you about how love gets handed out?',
};

const GENESIS_45: Story = {
  book: 'Genesis', chapter: 45, title: '"I am Joseph"', status: 'draft',
  people: [
    {
      who: 'Joseph', role: 'Governor of Egypt', refs: 'Genesis 45:1–15',
      textSays: `He "could not refrain himself". He sent everyone out and wept so loudly that the Egyptians heard. "I am Joseph; doth my father yet live?" Then: "it was not you that sent me hither, but God".`,
      shaped: [
        { text: `Thirteen years as a slave and a prisoner before Pharaoh noticed him.`, refs: 'Genesis 37:2; Genesis 41:46' },
        { text: `He'd named his first son Manasseh: "For God, said he, hath made me forget all my toil, and all my father's house."`, refs: 'Genesis 41:51' },
        { text: `He'd already left the room to cry, twice, without telling them who he was.`, refs: 'Genesis 42:24; Genesis 43:30' },
      ],
      imagine: [
        `He'd named a child after forgetting, which is a thing you only do if you haven't. Then they walk in and bow, exactly like the dream, and he finds out it's all still there.`,
        `He'd been testing them for months. Picture the moment Judah offers to be a slave in the boy's place, and Joseph realises these aren't quite the men who sold him. He might have waited twenty years to hear one of them say that.`,
      ],
      otherWay: `Forgiving didn't mean it hadn't happened. He says it straight out: "whom ye sold into Egypt" (Genesis 45:4). Years later he still calls it evil: "ye thought evil against me; but God meant it unto good" (Genesis 50:20).`,
      cost: [
        { text: `He got his father back: Jacob lived seventeen years in Egypt, exactly as long as they'd had together the first time.`, refs: 'Genesis 47:28; Genesis 37:2' },
        { text: `When their father died and the brothers got frightened all over again, "Joseph wept when they spake unto him".`, refs: 'Genesis 50:15–17' },
      ],
    },
    {
      who: 'The brothers', role: 'Caught, and hugged', refs: 'Genesis 45:3–15',
      textSays: `They "could not answer him; for they were troubled at his presence". He told them not to be angry with themselves. He kissed every one of them, "and after that his brethren talked with him".`,
      shaped: [
        { text: `They'd carried it for over twenty years, and lied to their father every day of it.`, refs: 'Genesis 37:32–35; Genesis 42:21–22' },
      ],
      imagine: [
        `The most powerful man they've ever met says a dead boy's name in their own language, and it's his. Picture your whole body waiting for the guards.`,
        `The first time we meet them they can't speak peaceably to him. This time they talk. We're not told what about. It might have been nothing much. It might have been the best conversation of their lives.`,
      ],
      otherWay: `Being forgiven can be harder to believe than being punished. Seventeen years later they still thought he was only waiting for their father to die (Genesis 50:15).`,
      cost: [
        { text: `They had to go home and tell their father, which means they had to explain the coat. The text leaves that conversation out.`, refs: 'Genesis 45:25–28' },
      ],
    },
    {
      who: 'Benjamin', role: 'The full brother', refs: 'Genesis 45:12–14',
      textSays: `Joseph "fell upon his brother Benjamin's neck, and wept; and Benjamin wept upon his neck".`,
      shaped: [
        { text: `Their mother died having him. He'd lost his brother too, and nobody had told him the truth about it.`, refs: 'Genesis 35:18–19; Genesis 42:13' },
      ],
      imagine: [
        `He'd grown up as the replacement, the one who was never allowed out. Picture finding, in one minute, the brother you'd been told about all your life, and what your other brothers did.`,
      ],
      cost: [
        { text: `He went home with five changes of clothes and three hundred pieces of silver, in front of brothers who'd once hated a boy over a coat. Joseph told them not to fall out on the way.`, refs: 'Genesis 45:22–24' },
      ],
    },
  ],
  ask: 'Is there someone you\'ve told yourself you\'ve forgotten? What would you want to ask them first?',
};

export const JACOBS_HOUSE = [GENESIS_27, GENESIS_29, GENESIS_37, GENESIS_45];
