import type { Story } from './types';

const RUTH_1: Story = {
  book: 'Ruth', chapter: 1, title: 'Three widows on a road', status: 'draft',
  headsUp: 'This one is about losing a husband and losing children.',
  people: [
    {
      who: 'Naomi', role: 'Widow, mother of two dead sons', refs: 'Ruth 1:3–21',
      textSays: `Her husband died in Moab, then both her sons. She told her daughters in law to go home: "the hand of the LORD is gone out against me". Back in Bethlehem she said, "Call me not Naomi, call me Mara: for the Almighty hath dealt very bitterly with me."`,
      shaped: [
        { text: `She'd left Bethlehem, whose name means house of bread, because there wasn't any.`, refs: 'Ruth 1:1–2' },
        { text: `She'd had about ten years in a foreign country, and three graves to show for it.`, refs: 'Ruth 1:3–5' },
      ],
      imagine: [
        `Picture walking back into the town you left with a husband and two boys, and everyone comes out to look. Is this Naomi? You can see them doing the counting.`,
        `She says she went out full. She'd left in a famine. Maybe that's what grief does to the arithmetic: she looks back at the hungriest year of her life and all she can see is who was sitting at the table.`,
        `And she says she's come home empty with Ruth standing right next to her. How did that land? Sometimes the person holding you up is the one you can't see yet.`,
      ],
      otherWay: `Sending them away might have been the kindest thing she had left to give. Or it might have been easier than being looked after. She says some very hard things about God, out loud, in the street, and nobody in the story tells her off.`,
      cost: [
        { text: `They arrived "in the beginning of barley harvest". She doesn't seem to notice. The storyteller does.`, refs: 'Ruth 1:22' },
        { text: `By the end the women are putting a baby in her arms and telling her that her daughter in law "is better to thee than seven sons".`, refs: 'Ruth 4:14–16' },
      ],
    },
    {
      who: 'Ruth', role: 'The one who stayed', refs: 'Ruth 1:14–18',
      textSays: `She "clave unto her" and said, "whither thou goest, I will go; and where thou lodgest, I will lodge: thy people shall be my people, and thy God my God".`,
      shaped: [
        { text: `She was from Moab, and Israel's law kept Moabites out of the assembly.`, refs: 'Ruth 1:4; Deuteronomy 23:3' },
        { text: `She'd lost her husband too.`, refs: 'Ruth 1:5' },
      ],
      imagine: [
        `We read those words at weddings. She said them on a dusty road to a woman who'd just told her three times to go away.`,
        `She's grieving as well, and nobody asks her about it. Picture deciding that the way to survive your own loss is to refuse to let go of somebody else's hand.`,
      ],
      otherWay: `Or there wasn't much to go back to, and Naomi was the best home she'd ever had. A brave choice can also be the only one you can bear.`,
      cost: [
        { text: `She picked up leftover grain in strangers' fields to feed them both.`, refs: 'Ruth 2:2, 17–18' },
        { text: `She became David's great-grandmother, and she's named in the family line of Jesus.`, refs: 'Ruth 4:17; Matthew 1:5' },
      ],
    },
    {
      who: 'Orpah', role: 'The one who went home', refs: 'Ruth 1:8–14',
      textSays: `She wept with them. At first she said she'd come too. Then she "kissed her mother in law" and went back to her people.`,
      shaped: [
        { text: `Naomi had asked her to go, more than once, and blessed her for how she'd loved them.`, refs: 'Ruth 1:8–13' },
      ],
      imagine: [
        `She did what she was told, in tears, and she's been the other one ever since. Picture walking home on your own with your mother in law's kiss still on your face, wondering if you should have argued.`,
      ],
      otherWay: `The text never criticises her. Leaving isn't always the opposite of love.`,
      cost: [
        { text: `We never hear of her again.`, refs: 'Ruth 1:14–15' },
      ],
    },
  ],
  ask: 'Who stood next to you when you said you had nothing left?',
};

const SAMUEL_1: Story = {
  book: '1 Samuel', chapter: 1, title: 'Hannah prays without a sound', status: 'draft',
  headsUp: 'This one is about infertility.',
  people: [
    {
      who: 'Hannah', role: 'Loved, and childless', refs: '1 Samuel 1:2–18, 1:24–28',
      textSays: `Every year at the festival she was provoked until "she wept, and did not eat". She prayed "in bitterness of soul", her lips moving with no sound. Told she was drunk, she said, "I am a woman of a sorrowful spirit".`,
      shaped: [
        { text: `Her husband had another wife, who had children. It went on "year by year".`, refs: '1 Samuel 1:2–7' },
        { text: `The text says plainly that the LORD "had shut up her womb". She'd have been living with that sentence.`, refs: '1 Samuel 1:5–6' },
      ],
      imagine: [
        `It's the holiday that does it. Everyone together, plates being passed, and somebody across the table who knows exactly where to press.`,
        `Then she finally says it to God, all of it, and the priest thinks she's had too much wine. Picture being at the lowest point of your life and having to explain yourself politely to a man in a chair.`,
      ],
      otherWay: `Look at when her face changes. It's before there's any baby: she "went her way, and did eat, and her countenance was no more sad" (1 Samuel 1:18). Maybe she'd got what she needed most, which was to have said it to someone who heard.`,
      cost: [
        { text: `She had her son for as long as it took to wean him, then took him to live at the temple.`, refs: '1 Samuel 1:22–28' },
        { text: `Each year she made him "a little coat", and brought it up to him. She'd have had to guess how much he'd grown.`, refs: '1 Samuel 2:19' },
      ],
    },
    {
      who: 'Elkanah', role: 'The husband', refs: '1 Samuel 1:4–8, 1:23',
      textSays: `He gave her a special portion "for he loved Hannah". When she cried he asked, "am not I better to thee than ten sons?"`,
      shaped: [
        { text: `He already had sons and daughters. For him, the family wasn't missing anyone.`, refs: '1 Samuel 1:4' },
      ],
      imagine: [
        `He's trying. You can hear him trying. He asks her four questions in a row and doesn't leave a gap after any of them.`,
        `Picture loving somebody and not being able to fix it, and hearing yourself turn her grief into a question about you.`,
      ],
      cost: [
        { text: `When she told him what she'd vowed, he said, "Do what seemeth thee good".`, refs: '1 Samuel 1:23' },
      ],
    },
    {
      who: 'Peninnah', role: 'The other wife', refs: '1 Samuel 1:2–7',
      textSays: `She had children. She "provoked her sore, for to make her fret".`,
      shaped: [
        { text: `Every year she watched the best plate go to someone else, and everyone knew why.`, refs: '1 Samuel 1:4–5' },
      ],
      imagine: [
        `She'd given him all those children, and he still looked past her at Hannah. It doesn't excuse a word of it. But people who are cruel at the dinner table have often been hungry there for years.`,
      ],
      cost: [
        { text: `The story moves on without her.`, refs: '1 Samuel 1:7–8' },
      ],
    },
    {
      who: 'Eli', role: 'The priest', refs: '1 Samuel 1:9–17',
      textSays: `He watched her mouth, decided she was drunk, and told her off. When she explained, he blessed her: "Go in peace".`,
      shaped: [
        { text: `His own sons were priests, and they were corrupt.`, refs: '1 Samuel 1:3; 1 Samuel 2:12–17' },
      ],
      imagine: [
        `Perhaps he'd seen so much rotten behaviour at that door that he'd forgotten what real prayer looked like. Picture the moment it dawns on him who he's just shouted at.`,
      ],
      cost: [
        { text: `The child she prayed for grew up in his care, and had to bring him the worst news of his life.`, refs: '1 Samuel 3:11–18' },
      ],
    },
  ],
  ask: 'What\'s the prayer you\'ve only ever moved your lips to?',
};

const SAMUEL_11: Story = {
  book: '2 Samuel', chapter: 11, title: 'What the king took', status: 'draft',
  headsUp: 'This one is about sexual abuse of power, murder, and the death of a baby. Skip it if today isn\'t the day.',
  people: [
    {
      who: 'Bathsheba', role: 'Uriah\'s wife', refs: '2 Samuel 11:2–5, 11:26–27',
      textSays: `David saw her washing, asked who she was, and "sent messengers, and took her". Her only words are a message: "I am with child." When she heard Uriah was dead, "she mourned for her husband".`,
      shaped: [
        { text: `Her husband was away fighting the king's war, and the king had stayed home.`, refs: '2 Samuel 11:1–3' },
        { text: `Her father and her husband share their names with two of David's own best soldiers.`, refs: '2 Samuel 11:3; 2 Samuel 23:34, 39' },
      ],
      imagine: [
        `Messengers from the palace are at the door. Picture trying to work out what you're allowed to say to them. The text doesn't tell us what she wanted. It does tell us who had the power.`,
        `Then weeks alone, counting days. Three words, sent to the man who did this, because he's the only one who can decide what happens to her next.`,
        `She mourned her husband. Did she know how he'd died? Was she told, or did she work it out in the king's house, married to him?`,
      ],
      otherWay: `For a long time people told this as a story about her tempting him. The text never says so. When the prophet comes, he tells it as a story about a man who took something, and she's the lamb.`,
      cost: [
        { text: `She lost her husband and then her baby.`, refs: '2 Samuel 11:26; 2 Samuel 12:18' },
        { text: `David "comforted Bath-sheba his wife", and she had Solomon.`, refs: '2 Samuel 12:24' },
        { text: `Years later she walked in to see the old king and got her son the throne. By then she wasn't being sent for.`, refs: '1 Kings 1:15–31' },
        { text: `Matthew's list of Jesus' ancestors doesn't use her name. It says "her that had been the wife of Urias", so nobody forgets him.`, refs: 'Matthew 1:6' },
      ],
    },
    {
      who: 'Uriah', role: 'The husband, a soldier', refs: '2 Samuel 11:6–17',
      textSays: `Called home, he wouldn't go to his own house while the army slept in tents: "as thou livest, and as thy soul liveth, I will not do this thing". He carried his own death sentence back to Joab in a letter.`,
      shaped: [
        { text: `He was a Hittite, an outsider who'd given his loyalty to Israel's king and Israel's God.`, refs: '2 Samuel 11:3, 11' },
      ],
      imagine: [
        `The king asks how the war's going, and pours him another drink. Picture being flattered, and a bit puzzled.`,
        `He was close enough to walk home. Maybe he thought about her that night, lying by the palace door, and was proud of himself for not going.`,
      ],
      otherWay: `Or he'd heard something. Palaces talk. Maybe refusing to go home was the only way a soldier could tell a king that he knew.`,
      cost: [
        { text: `He was left alone where the fighting was worst. Others died with him to make it look like war.`, refs: '2 Samuel 11:15–17' },
      ],
    },
    {
      who: 'David', role: 'The king', refs: '2 Samuel 11:1–27, 12:5–13',
      textSays: `He looked, sent, took, hid it, and had a man killed. He told Joab, "Let not this thing displease thee". When Nathan told him a story about a stolen lamb, he was furious at the thief. "Thou art the man." Then: "I have sinned against the LORD."`,
      shaped: [
        { text: `He'd been a boy nobody thought to call in from the sheep.`, refs: '1 Samuel 16:11' },
        { text: `He'd been hunted by a king who used his power to kill, and had refused to become one.`, refs: '1 Samuel 24:2–6' },
      ],
      imagine: [
        `No single step looks like murder from the step before it. One look. One question. One night. One letter. Picture lying awake, telling yourself you've handled it.`,
        `And then a story about a lamb gets through where nothing else had, because he used to be a shepherd. For a second he's himself again, angry about the right thing. Then he hears who it's about.`,
      ],
      otherWay: `Being sorry was real, and it didn't undo anything. The text lets both stand. He's forgiven in one sentence and told what will follow in the next.`,
      cost: [
        { text: `"The sword shall never depart from thine house."`, refs: '2 Samuel 12:10' },
        { text: `The child died. David had lain on the ground for a week.`, refs: '2 Samuel 12:15–18' },
        { text: `His son Amnon took his sister Tamar by force, and David was angry and did nothing the text tells us of. Another son, Absalom, killed Amnon.`, refs: '2 Samuel 13:14, 21, 28–29' },
      ],
    },
  ],
  chain: {
    title: 'Who paid for it',
    links: [
      { text: `Uriah, and the men who fell beside him.`, refs: '2 Samuel 11:17' },
      { text: `Bathsheba, and a baby who hadn't done anything.`, refs: '2 Samuel 12:15–18' },
      { text: `Joab, who now knew what the king was capable of asking for.`, refs: '2 Samuel 11:14–21' },
      { text: `Tamar, who "remained desolate in her brother Absalom's house".`, refs: '2 Samuel 13:20' },
      { text: `Absalom, and a father crying, "would God I had died for thee, O Absalom, my son, my son!"`, refs: '2 Samuel 18:33' },
    ],
  },
  ask: 'Where do you hold power over somebody who might not feel able to tell you no?',
};

const LUKE_15: Story = {
  book: 'Luke', chapter: 15, title: 'A father and two lost sons', status: 'draft',
  people: [
    {
      who: 'The younger son', role: 'The one who left', refs: 'Luke 15:12–21',
      textSays: `He asked for his share while his father was alive, wasted it, and ended up hungry in a pig field where "no man gave unto him". He rehearsed a speech: "I have sinned against heaven, and before thee".`,
      shaped: [
        { text: `He had an older brother who, by his own account, never put a foot wrong.`, refs: 'Luke 15:29' },
      ],
      imagine: [
        `Picture practising the speech all the way home. Take out that word, it sounds like begging. Put it back, you are begging. And he's coming home filthy from a job no Jewish boy would ever want to admit to.`,
        `He's got as far as not being worthy when his father interrupts to shout for a robe. He never gets to the part about being a servant. What do you do with the rest of a speech nobody needs?`,
      ],
      otherWay: `Or he was just hungry. The story says he remembered the bread before he says anything about being sorry. His father runs to him without checking which it is.`,
      cost: [
        { text: `The money is gone. What's left belongs to his brother: "all that I have is thine".`, refs: 'Luke 15:14, 31' },
      ],
    },
    {
      who: 'The father', role: 'The one who waited', refs: 'Luke 15:12, 15:20–32',
      textSays: `He gave him the money and let him go. He saw him "a great way off", ran, "fell on his neck, and kissed him". Then he left his own party to plead with the other son.`,
      shaped: [
        { text: `Jesus told this story to people grumbling, "This man receiveth sinners, and eateth with them."`, refs: 'Luke 15:1–3' },
      ],
      imagine: [
        `You don't spot someone a long way off unless you're in the habit of looking. Picture him going up to check the road every evening, and the servants learning not to mention it.`,
        `Then he gets his boy back, and before the food's cold he finds out he's missing the other one. He goes out twice in one day, once for each of them.`,
      ],
      cost: [
        { text: `The story ends with him outside in the dark, still talking to his eldest. We're never told whether he comes in.`, refs: 'Luke 15:28–32' },
      ],
    },
    {
      who: 'The older son', role: 'The one who stayed', refs: 'Luke 15:25–32',
      textSays: `He heard music and had to ask a servant what was happening. He "was angry, and would not go in". He told his father, "Lo, these many years do I serve thee", and "thou never gavest me a kid".`,
      shaped: [
        { text: `He was in the field, working, on the day his brother came home.`, refs: 'Luke 15:25' },
      ],
      imagine: [
        `Nobody came to fetch him. There's a whole party going and he finds out from the staff. Picture standing in the yard in your work clothes, hearing them laugh.`,
        `He says serve. He's lived in that house his whole life and he thinks he works there. Maybe he's been waiting years for someone to notice, and too proud to say he'd have liked a party.`,
      ],
      otherWay: `He's got a point, too. He carried the farm and the worry. He watched his dad look down that road every night at somebody who wasn't him.`,
      cost: [
        { text: `He calls him "this thy son". His father gently gives him back the other word: "this thy brother".`, refs: 'Luke 15:30–32' },
      ],
    },
  ],
  ask: 'Which side of the door are you on tonight? Who\'s come out to talk to you?',
};

const JOHN_11: Story = {
  book: 'John', chapter: 11, title: 'Four days late', status: 'draft',
  headsUp: 'This one is about the death of a brother.',
  people: [
    {
      who: 'Martha', role: 'The sister who went out', refs: 'John 11:20–27, 11:39',
      textSays: `She heard Jesus was coming and went to meet him. "Lord, if thou hadst been here, my brother had not died." Then, in the same breath, "I know, that even now, whatsoever thou wilt ask of God, God will give it thee."`,
      shaped: [
        { text: `She was the practical one, who'd once complained to Jesus that she was doing all the work.`, refs: 'Luke 10:38–42' },
        { text: `The sisters had sent for him while there was still time: "he whom thou lovest is sick".`, refs: 'John 11:3' },
      ],
      imagine: [
        `They'd have worked out how long it takes. A day for the message, a day for him to walk. Picture listening for the gate on the second day, and the third.`,
        `When she finally sees him, out it comes, before hello. It's what you say to someone you're sure of. You don't bother being angry with a person you've given up on.`,
      ],
      cost: [
        { text: `She says one of the clearest things anyone says in the Gospels, four days into grief: "I believe that thou art the Christ, the Son of God".`, refs: 'John 11:27' },
      ],
    },
    {
      who: 'Mary', role: 'The sister who stayed in', refs: 'John 11:20, 11:28–33',
      textSays: `She "sat still in the house". When she did come, she fell at his feet and said the same words as her sister, and wept.`,
      shaped: [
        { text: `She was the one who used to sit at his feet and listen.`, refs: 'Luke 10:39' },
      ],
      imagine: [
        `Same sentence as Martha, word for word. You can guess how many times they'd said it to each other in that house.`,
        `But Mary stops there. She hasn't got a second half. Maybe she stayed inside because she didn't trust herself to see him.`,
      ],
      otherWay: `Or she simply didn't know he'd come. Martha had to go and tell her, quietly.`,
      cost: [
        { text: `Soon afterwards she poured a pound of costly ointment on his feet, and he said it was for the day of his burying.`, refs: 'John 12:3–7' },
      ],
    },
    {
      who: 'Jesus', role: 'Their friend', refs: 'John 11:5–6, 11:33–38',
      textSays: `He "loved Martha, and her sister, and Lazarus", and stayed two more days where he was. When he saw Mary crying, "he groaned in the spirit, and was troubled". "Jesus wept."`,
      shaped: [
        { text: `He'd already told the disciples what he was going to do: "I go, that I may awake him out of sleep."`, refs: 'John 11:11' },
        { text: `Going back to Judea meant going back to people who'd tried to stone him.`, refs: 'John 11:8' },
      ],
      imagine: [
        `We won't guess at his thoughts. What the text shows is enough to sit with: he knew how it was going to end, and he cried anyway. He didn't tell either sister to cheer up.`,
      ],
      cost: [
        { text: `Raising Lazarus is what got the council talking: "from that day forth they took counsel together for to put him to death".`, refs: 'John 11:47–53' },
      ],
    },
    {
      who: 'Lazarus', role: 'The brother', refs: 'John 11:43–44',
      textSays: `He "came forth, bound hand and foot with graveclothes". The chapter doesn't record a word from him.`,
      shaped: [
        { text: `He was loved. It's nearly the only thing we're told about him.`, refs: 'John 11:3, 36' },
      ],
      imagine: [
        `Everyone's staring, and you can't see, because there's a cloth on your face. Then hands you know, your sisters', picking at the knots.`,
        `And after that? Picture going to the market the next week. Picture having to do it all again one day, and whether you'd be less afraid, or more.`,
      ],
      cost: [
        { text: `The chief priests planned to kill him as well, because people kept believing on account of him.`, refs: 'John 12:10–11' },
      ],
    },
  ],
  ask: 'What\'s the sentence you\'d say to God before hello?',
};

const MATTHEW_26: Story = {
  book: 'Matthew', chapter: 26, title: 'Two friends who let him down', status: 'draft',
  headsUp: 'This one is about betrayal, and it mentions a suicide.',
  people: [
    {
      who: 'Peter', role: 'The one who swore he wouldn\'t', refs: 'Matthew 26:33–35, 26:69–75',
      textSays: `"Though I should die with thee, yet will I not deny thee." Hours later, asked by servant girls and bystanders, he said three times that he didn't know him. The cock crew. "And he went out, and wept bitterly."`,
      shaped: [
        { text: `He'd left his nets to follow him.`, refs: 'Matthew 4:18–20' },
        { text: `He'd stepped out of a boat once, been brilliant for a moment, then been frightened and started to sink.`, refs: 'Matthew 14:28–31' },
        { text: `Jesus had told him this was coming, and had said he'd prayed for him.`, refs: 'Matthew 26:34; Luke 22:31–34' },
      ],
      imagine: [
        `He did follow. Give him that. Everyone else had run, and he's sitting in the enemy's yard, trying to look like nobody. He was ready for swords. He wasn't ready for a girl saying, weren't you with him?`,
        `The first lie probably slipped out. The second had to match the first. By the third he's swearing. Picture hearing your own voice say it, and then the bird.`,
      ],
      otherWay: `Or he meant every word at supper. It's possible to love someone completely and still find out, at two in the morning, that you're not who you thought you were.`,
      cost: [
        { text: `Luke says that when the cock crew, "the Lord turned, and looked upon Peter".`, refs: 'Luke 22:60–61' },
        { text: `On a beach, by another fire, he was asked three times, "lovest thou me?" Once for each. It hurt, and he was given his work back.`, refs: 'John 18:18; John 21:9, 15–17' },
      ],
    },
    {
      who: 'Judas', role: 'The one who sold him', refs: 'Matthew 26:14–16, 26:25, 26:47–50, 27:3–5',
      textSays: `He asked, "What will ye give me", and got thirty pieces of silver. At the table he said, "Master, is it I?" He gave the signal with a kiss. When he saw Jesus condemned, he tried to give the money back: "I have sinned in that I have betrayed the innocent blood."`,
      shaped: [
        { text: `He was one of the twelve. He'd been sent out to preach and heal with the rest.`, refs: 'Matthew 10:1–8' },
        { text: `He kept the money bag. John says he used to steal from it.`, refs: 'John 12:4–6' },
      ],
      imagine: [
        `At supper every one of them asks if it's him. Nobody says, it's Judas, obviously. Three years, and his friends had no idea. Picture being that far away from people while passing them the bread.`,
        `Then he sees what it's actually going to lead to, and he runs back with the coins as if that could stop it. The men he did it for shrug. He might have been the loneliest person in Jerusalem that morning, and there was some competition.`,
      ],
      otherWay: `Nobody knows why he did it. The Gospels mention money and they mention Satan. Some readers have wondered if he was trying to force Jesus' hand and never thought it would end in a cross. That's a guess, and the text doesn't back it up or rule it out.`,
      cost: [
        { text: `He died by suicide. Peter wept and stayed near the others. Judas went off alone.`, refs: 'Matthew 27:5; Luke 24:33–34' },
        { text: `Jesus' last word to him in this Gospel is a question that starts with "Friend".`, refs: 'Matthew 26:50' },
      ],
    },
    {
      who: 'The other ten', role: 'The ones who also ran', refs: 'Matthew 26:35, 26:56',
      textSays: `They all promised what Peter promised. Then "all the disciples forsook him, and fled".`,
      shaped: [
        { text: `They'd just fallen asleep on him three times, when he'd asked them to stay awake.`, refs: 'Matthew 26:36–45' },
      ],
      imagine: [
        `Peter's the famous one because he got close enough to fail in public. Picture being Thomas or Andrew, somewhere in the dark, listening to Peter tell the story later and not adding that you never even made it to the yard.`,
      ],
      cost: [
        { text: `On the Sunday they were behind locked doors. "Peace be unto you", he said.`, refs: 'John 20:19' },
      ],
    },
  ],
  ask: 'If you\'ve let someone down badly, which way did you run? Is there someone you could go and stand near?',
};

const LUKE_19: Story = {
  book: 'Luke', chapter: 19, title: 'Zacchaeus, up a tree', status: 'draft',
  people: [
    {
      who: 'Zacchaeus', role: 'Chief tax collector, rich', refs: 'Luke 19:2–8',
      textSays: `He was short, so he ran ahead and climbed a sycomore tree. Called down by name, he hurried and "received him joyfully". He promised half his goods to the poor, and fourfold back to anyone he'd cheated.`,
      shaped: [
        { text: `He was "chief among the publicans", which meant working for Rome and living off his neighbours.`, refs: 'Luke 19:2' },
        { text: `In this Gospel, "publicans and sinners" is practically one word.`, refs: 'Luke 5:30; Luke 15:1–2' },
      ],
      imagine: [
        `Picture being the richest man in Jericho and still having to climb a tree to see. Nobody in that crowd was going to shuffle over for him.`,
        `Being called by name, in public, before he'd said a word, might have landed harder than any telling-off. Fourfold is a big number. People don't usually overpay when they feel cornered. It sounds more like relief that has finally found somewhere to go.`,
      ],
      otherWay: `Or he was a careful man doing the sums out loud, putting it right in front of witnesses so that no one could doubt him later.`,
      cost: [
        { text: `Half of everything, and then the refunds.`, refs: 'Luke 19:8' },
        { text: `He got a word back that his neighbours had stopped using for him: "he also is a son of Abraham".`, refs: 'Luke 19:9' },
      ],
    },
    {
      who: 'The neighbours', role: 'The crowd in Jericho', refs: 'Luke 19:7',
      textSays: `When they saw it, "they all murmured", saying he'd gone to be guest with "a man that is a sinner".`,
      shaped: [
        { text: `When tax collectors asked John the Baptist what to do, he said, "Exact no more than that which is appointed you." People knew what usually happened.`, refs: 'Luke 3:12–13' },
      ],
      imagine: [
        `If he'd overcharged your family, that murmur isn't gossip. It's a wound. Watching the teacher walk past your door and into his might have felt like being forgotten.`,
        `Then came the promise to pay back fourfold. Some would have believed it when the money arrived. Trust in a small town gets rebuilt one repayment at a time.`,
      ],
      cost: [
        { text: `Jesus' answer to them is why he came: "to seek and to save that which was lost".`, refs: 'Luke 19:10' },
      ],
    },
    {
      who: 'His household', role: 'Family and servants', refs: 'Luke 19:9',
      textSays: `Jesus said salvation had come "to this house".`,
      shaped: [
        { text: `They'd eaten well on that money, and gone about town as his.`, refs: 'Luke 19:2' },
      ],
      imagine: [
        `Picture a house where an unexpected guest is suddenly at the table, the neighbours are talking outside, and half the wealth is about to walk out of the door. Nobody asked them.`,
        `Pride, worry about money, relief, embarrassment: quite possibly all at the same dinner. When one person changes, everybody around them has to shift over.`,
      ],
      cost: [
        { text: `We aren't told how they took it.`, refs: 'Luke 19:9–11' },
      ],
    },
  ],
  ask: 'Whose change of heart are you still waiting to see the receipts for?',
};

export const LATER = [RUTH_1, SAMUEL_1, SAMUEL_11, LUKE_15, LUKE_19, JOHN_11, MATTHEW_26];
