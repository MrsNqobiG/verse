import type { Story } from './types';

// Rule for this folder: double quotation marks are only ever used for words of the KJV, and every quoted fragment is
// checked against the verses cited beside it (empathy.test.ts). Imagined thoughts are never put in quotation marks.

const GENESIS_3: Story = {
  book: 'Genesis', chapter: 3, title: 'The day they hid', status: 'draft',
  people: [
    {
      who: 'Eve', role: 'The woman, mother of all living', refs: 'Genesis 3:1–6, 3:13',
      textSays: `The serpent questioned what God had said, then flatly denied it. She saw that the tree was good for food, pleasant to the eyes and "to be desired to make one wise". She ate, and gave some to her husband. Asked what she had done, she said, "The serpent beguiled me, and I did eat."`,
      shaped: [
        { text: `The command about the tree was given to the man before she was made. The text never says how she came to hear it.`, refs: 'Genesis 2:16–22' },
        { text: `She had only ever known a world where the two of them were naked "and were not ashamed".`, refs: 'Genesis 2:25' },
        { text: `The serpent was "more subtil than any beast of the field". Nothing in the story warns her about it.`, refs: 'Genesis 3:1' },
      ],
      imagine: [
        `Picture the second after. Nobody had ever lied to her before. She had no word for that sick drop in the stomach, going back over a conversation and seeing exactly where it turned.`,
        `Then she looks at him, and he's holding the fruit too, because she handed it to him. Being fooled is one kind of pain. Realising you passed it on to the person you love is another, and it might have been the louder one.`,
        `And when God asks, he points at her. She's lost the garden, and for a moment she might have wondered if she'd lost him as well.`,
      ],
      otherWay: `Or she wasn't crushed so much as clear. Her answer is short and it's true: she names who did it and she names what she did. Paul later says the same thing about her, that "the serpent beguiled Eve through his subtilty" (2 Corinthians 11:3).`,
      cost: [
        { text: `Sorrow in having children, and a changed marriage: "he shall rule over thee".`, refs: 'Genesis 3:16' },
        { text: `The first death anyone sees in the Bible is her own son's, at the hands of her other son.`, refs: 'Genesis 4:8' },
        { text: `She named her next boy Seth: "For God, said she, hath appointed me another seed instead of Abel, whom Cain slew."`, refs: 'Genesis 4:25' },
      ],
    },
    {
      who: 'Adam', role: 'The man', refs: 'Genesis 3:6–12, 3:17–20',
      textSays: `He was there. She gave the fruit "also unto her husband with her; and he did eat". Then he hid, and when God asked, he said, "The woman whom thou gavest to be with me, she gave me of the tree, and I did eat."`,
      shaped: [
        { text: `He'd been alone, and God had said it wasn't good. He named every animal and "there was not found an help meet for him".`, refs: 'Genesis 2:18–20' },
        { text: `The first words we hear from him are about her: "This is now bone of my bones, and flesh of my flesh".`, refs: 'Genesis 2:23' },
        { text: `He heard the command himself, and ruling the earth had been given to both of them together: "let them have dominion".`, refs: 'Genesis 2:16–17; Genesis 1:26–28' },
      ],
      imagine: [
        `Picture trusting someone completely, because distrust hasn't been invented yet. She holds something out and you take it. Then your eyes open, and the first feeling you've ever wanted to run from is sitting in your chest.`,
        `Maybe he felt she had walked him into it. He goes from bone of my bones to the woman you gave me in the space of one conversation. That's what fear can do: it turns the person beside you into the reason.`,
        `Under the blame there might have been something he couldn't say out loud. He'd been standing right there. He'd heard the command first. He could have spoken, and he didn't.`,
      ],
      otherWay: `The text never says Eve deceived him. She was deceived, and he was with her. Paul puts it bluntly: "Adam was not deceived" (1 Timothy 2:14). So perhaps what he felt wasn't betrayal at all. Perhaps he couldn't bear to be on the other side of this from her, and chose to go where she had gone.`,
      cost: [
        { text: `The ground he was made from now fights him: "In the sweat of thy face shalt thou eat bread".`, refs: 'Genesis 3:17–19' },
        { text: `The next thing he does is give her a name that means life, "because she was the mother of all living". Whatever he'd said about her, he stayed.`, refs: 'Genesis 3:20' },
        { text: `He was sent out to work the ground he came from, with the way back closed.`, refs: 'Genesis 3:23–24' },
      ],
    },
    {
      who: 'The two of them', role: 'A marriage after the worst day', refs: 'Genesis 3:7–8, 3:21',
      textSays: `Their eyes were opened, they sewed fig leaves together, and they hid among the trees when they heard God walking in the garden. Before sending them out, God made them coats of skins, "and clothed them".`,
      shaped: [
        { text: `One flesh, no shame, and work to do side by side.`, refs: 'Genesis 2:15; Genesis 2:24–25' },
      ],
      imagine: [
        `They sewed the leaves together. That's a strange little detail: two people who can't look at each other, sharing the same needlework.`,
        `Picture the first night outside. Who speaks first? What do you say to the only other person in the world who knows what you did, because they did it too? There's nobody else to be angry with, and nobody else to hold.`,
      ],
      otherWay: `Or the coats are the part they remembered longest. Being dressed by the one you were hiding from might have undone them more than the punishment did.`,
      cost: [
        { text: `They left the garden together, and a family began.`, refs: 'Genesis 3:23; Genesis 4:1–2' },
      ],
    },
  ],
  chain: {
    title: 'How it travelled',
    links: [
      { text: `He blames her, and God for giving her. She blames the serpent. Nobody in the garden asks how the other one is.`, refs: 'Genesis 3:12–13' },
      { text: `One generation later, Cain is asked where his brother is and answers, "Am I my brother's keeper?"`, refs: 'Genesis 4:9' },
      { text: `Paul reads the whole human story as running through that one man, and then through another: "so by the obedience of one shall many be made righteous".`, refs: 'Romans 5:12–19' },
    ],
  },
  ask: 'When something went wrong that you had a hand in, who did you point at first? What were you afraid would happen if you didn\'t?',
};

const GENESIS_4: Story = {
  book: 'Genesis', chapter: 4, title: 'Two brothers in a field', status: 'draft',
  headsUp: 'This one is about violence inside a family, and losing a child.',
  people: [
    {
      who: 'Cain', role: 'The firstborn, a farmer', refs: 'Genesis 4:3–9, 4:13–14',
      textSays: `God looked with favour on Abel's offering but not on his. He "was very wroth, and his countenance fell". God spoke to him about it before anything happened. He killed his brother anyway, then said his punishment was "greater than I can bear".`,
      shaped: [
        { text: `His mother greeted his birth with "I have gotten a man from the LORD."`, refs: 'Genesis 4:1' },
        { text: `He worked the ground, the same ground that had been cursed because of his father.`, refs: 'Genesis 4:2; Genesis 3:17' },
      ],
      imagine: [
        `Picture doing the hard job, the one with thorns in it, bringing what you grew, and watching your little brother get the smile. Maybe it wasn't really about the offering. Maybe it was every other time.`,
        `Resentment is quiet work. You go over it while you're digging. By the time he says come out to the field with me, he might have had the whole argument in his head a hundred times, and Abel had never once been told there was a fight.`,
      ],
      otherWay: `Or he couldn't stand being seen. God asks him, "Why art thou wroth?" and leaves the door open: "If thou doest well, shalt thou not be accepted?" (Genesis 4:6–7). Some people find an open door harder than a closed one.`,
      cost: [
        { text: `The ground stopped answering him, and he became "a fugitive and a vagabond".`, refs: 'Genesis 4:12' },
        { text: `He was terrified someone would do to him what he had done. God put a mark on him so that nobody would.`, refs: 'Genesis 4:14–15' },
      ],
    },
    {
      who: 'Abel', role: 'The younger, a shepherd', refs: 'Genesis 4:2, 4:4, 4:8, 4:10',
      textSays: `He kept sheep and brought "of the firstlings of his flock and of the fat thereof". His brother rose up against him in the field. He never says a word in the whole story. God says his blood "crieth unto me from the ground".`,
      shaped: [
        { text: `He came second. His mother announces Cain; Abel is introduced as "his brother Abel".`, refs: 'Genesis 4:1–2' },
      ],
      imagine: [
        `He might have gone out to that field pleased to be asked. Cain had been in a mood for days, and now he wanted to talk. Picture thinking this was the making up.`,
      ],
      cost: [
        { text: `The first person to die in the Bible is somebody's little brother. Centuries on he's still remembered: "he being dead yet speaketh".`, refs: 'Genesis 4:8; Hebrews 11:4' },
      ],
    },
    {
      who: 'Eve and Adam', role: 'The parents', refs: 'Genesis 4:1–2, 4:25',
      textSays: `The text goes quiet about them until another son is born. Then Eve says God has given her "another seed instead of Abel, whom Cain slew".`,
      shaped: [
        { text: `They had been told that dust would return to dust. This is the first time anyone sees what that means.`, refs: 'Genesis 3:19' },
      ],
      imagine: [
        `Picture losing both sons on one afternoon. One in the ground, one walking east and not coming back. Who do you grieve for first, and are you allowed to miss the one who did it?`,
        `And nobody has ever done this before. There's no funeral to copy, no older woman down the road who can tell Eve that you do, somehow, get up again.`,
      ],
      otherWay: `When Seth is born she names all three of her boys in one sentence. Maybe that's a mother refusing to pretend any of them hadn't existed.`,
      cost: [
        { text: `Cain "went out from the presence of the LORD" and lived east of Eden, even further from the garden.`, refs: 'Genesis 4:16' },
      ],
    },
  ],
  ask: 'Is there somebody you\'ve been having an argument with in your head? Do they know?',
};

const GENESIS_16: Story = {
  book: 'Genesis', chapter: 16, title: 'Hagar, the one nobody asked', status: 'draft',
  headsUp: 'This one is about slavery, infertility, and a woman who had no say over her own body.',
  people: [
    {
      who: 'Hagar', role: 'An Egyptian, Sarai\'s slave', refs: 'Genesis 16:1–14',
      textSays: `Sarai "took Hagar her maid" and gave her to Abram. Once pregnant, she looked down on her mistress. Sarai "dealt hardly with her", and she ran. By a spring on the road, the angel of the LORD called her by name, and she named God: "Thou God seest me".`,
      shaped: [
        { text: `She was an Egyptian slave in somebody else's country. Abram had left Egypt with menservants and maidservants among his goods; the text doesn't say if she was one of them.`, refs: 'Genesis 16:1; Genesis 12:16' },
        { text: `Nobody in the house uses her name. To Sarai and Abram she's "my maid" and "thy maid".`, refs: 'Genesis 16:2–6' },
      ],
      imagine: [
        `Nobody asked her. Picture hearing your life decided in the next room, by people who'd have been surprised to learn you had an opinion.`,
        `Then, for the first time, she has something they want and can't get. If that went to her head a little, you can see how. It might have been the only power she'd ever held.`,
        `And then alone by the water, pregnant, on the road back towards Egypt, someone says her name. Asks where she's come from and where she's going. When did anyone last ask her a question and wait for the answer?`,
      ],
      otherWay: `Being told to go back is hard to read, and it's right to feel that. Some readers think she went back because the desert would have killed them both. Some think the promise about her son changed what going back meant. The text doesn't explain it, and nobody should use it to send a person back to someone who hurts them.`,
      cost: [
        { text: `She went back and had a son. His name, Ishmael, was given "because the LORD hath heard thy affliction".`, refs: 'Genesis 16:11, 15' },
        { text: `Years later she was sent out for good, with bread and a bottle of water.`, refs: 'Genesis 21:14' },
      ],
    },
    {
      who: 'Sarai', role: 'Abram\'s wife, without a child', refs: 'Genesis 16:1–6',
      textSays: `She said the LORD had kept her from having children, and offered Hagar to her husband: "it may be that I may obtain children by her". When it worked, she was despised in Hagar's eyes. She blamed Abram, then treated Hagar so harshly that she fled.`,
      shaped: [
        { text: `The first thing the Bible tells us about her, after her name, is "Sarai was barren; she had no child."`, refs: 'Genesis 11:30' },
        { text: `She'd left home on a promise about descendants, and ten years in the land had gone by.`, refs: 'Genesis 12:1–5; Genesis 16:3' },
        { text: `In Egypt, Abram had asked her to say she was his sister, and she had been taken into Pharaoh's house.`, refs: 'Genesis 12:11–15' },
      ],
      imagine: [
        `Picture ten years of hope arriving every month and leaving again. At some point, maybe, she stopped being able to wait and decided to arrange it. She might have told herself it was generous.`,
        `Then it worked first time, for somebody else. Now she knows for certain where the problem is, and so does everyone in the camp. Hurt that has nowhere to go often lands on whoever is standing lowest.`,
      ],
      otherWay: `Or her anger at Abram was the truest thing she said. She'd carried the shame of this for years. He'd simply agreed, and then handed the mess straight back to her.`,
      cost: [
        { text: `When she finally had her own son, she couldn't bear to see Hagar's boy near him: "Cast out this bondwoman and her son".`, refs: 'Genesis 21:9–10' },
      ],
    },
    {
      who: 'Abram', role: 'The husband', refs: 'Genesis 16:2–6, 16:15–16',
      textSays: `He "hearkened to the voice of Sarai". When she came to him furious, he said, "Behold, thy maid is in thy hand; do to her as it pleaseth thee."`,
      shaped: [
        { text: `God had told him his heir would be his own child. God hadn't, at this point, said who the mother would be.`, refs: 'Genesis 15:4; Genesis 16:1–2' },
      ],
      imagine: [
        `Two women in pain, and he steps out of the room. Picture a man who's brave with kings and useless in his own kitchen. Maybe he thought staying out of it was keeping the peace.`,
        `He was eighty-six and about to be a father for the first time. He might have been happy, and had nobody in the house he could safely be happy in front of.`,
      ],
      cost: [
        { text: `Sending Ishmael away later "was very grievous in Abraham's sight because of his son".`, refs: 'Genesis 21:11' },
      ],
    },
  ],
  chain: {
    title: 'How it travelled',
    links: [
      { text: `Hagar and Ishmael are sent into the desert when Isaac is weaned.`, refs: 'Genesis 21:8–14' },
      { text: `Isaac later lives by the very well Hagar named, Lahai-roi.`, refs: 'Genesis 24:62; Genesis 16:14' },
      { text: `When Abraham dies, the two half-brothers bury him together.`, refs: 'Genesis 25:9' },
      { text: `A generation later it's a company of Ishmeelites, Ishmael's people, who carry Isaac's grandson Joseph off as a slave to Egypt.`, refs: 'Genesis 37:27–28' },
    ],
  },
  ask: 'Who in this story have you been? The one who wasn\'t asked, the one who couldn\'t wait any longer, or the one who left the room?',
};

const GENESIS_21: Story = {
  book: 'Genesis', chapter: 21, title: 'One boy\'s party, another boy\'s exile', status: 'draft',
  headsUp: 'This one is about a mother who thinks her child is dying.',
  people: [
    {
      who: 'Hagar', role: 'Ishmael\'s mother', refs: 'Genesis 21:14–19',
      textSays: `Sent off early in the morning with bread and water, she wandered until the water was gone. She put the boy under a shrub and sat a bowshot away: "Let me not see the death of the child." Then she "lift up her voice, and wept".`,
      shaped: [
        { text: `She'd run into the desert once before, and been found, and gone back.`, refs: 'Genesis 16:6–9' },
        { text: `She'd been promised a son whose descendants couldn't be counted.`, refs: 'Genesis 16:10–11' },
      ],
      imagine: [
        `A bowshot. Far enough not to hear his breathing, close enough not to have left him. Picture working out that distance.`,
        `She'd done what she was told last time. She went back, she had the baby, she stayed. If she'd believed the promise, this might have been the hour it felt like a cruel joke.`,
      ],
      otherWay: `Or she still half believed. You don't lift up your voice in an empty desert unless some part of you thinks it might be heard.`,
      cost: [
        { text: `The first thing said to her is a question: "What aileth thee, Hagar?" Then her eyes were opened, and she saw a well.`, refs: 'Genesis 21:17–19' },
        { text: `She raised him on her own in the wilderness, and found him a wife from Egypt, where she came from.`, refs: 'Genesis 21:20–21' },
      ],
    },
    {
      who: 'Ishmael', role: 'Abraham\'s first son', refs: 'Genesis 21:9–20',
      textSays: `Sarah saw him mocking at the feast and wanted him gone. In the desert, "God heard the voice of the lad", and God was with him as he grew.`,
      shaped: [
        { text: `For about fourteen years he had been the only son. His father had even prayed, "O that Ishmael might live before thee!"`, refs: 'Genesis 17:18; Genesis 16:16; Genesis 21:5' },
        { text: `He'd been circumcised at thirteen, on the same day as his father.`, refs: 'Genesis 17:25–26' },
      ],
      imagine: [
        `He was a teenager at a party for a toddler, and the toddler had just taken his place. If he laughed at the wrong moment, he wouldn't be the first.`,
        `Then his father, who adored him, is up before dawn packing a bag that isn't very big. Picture looking back to see if he's still standing there.`,
      ],
      cost: [
        { text: `He grew up without his father and became an archer in the wilderness. He came back to bury him.`, refs: 'Genesis 21:20; Genesis 25:9' },
      ],
    },
    {
      who: 'Sarah', role: 'Isaac\'s mother', refs: 'Genesis 21:6–10',
      textSays: `She laughed for joy: "God hath made me to laugh". Not long after, she told Abraham to "Cast out this bondwoman and her son".`,
      shaped: [
        { text: `She'd laughed before, to herself, when it sounded impossible, and then been frightened and denied it.`, refs: 'Genesis 18:12–15' },
        { text: `She waited until she was past ninety.`, refs: 'Genesis 17:17; Genesis 21:5' },
      ],
      imagine: [
        `Picture finally holding the thing you'd stopped asking for. You'd think that would make a person gentle. Sometimes it makes them frightened, because now there's something to lose.`,
      ],
      otherWay: `Or every time she looked at Ishmael she saw her own worst idea walking around the camp, and she couldn't stand to be reminded.`,
      cost: [
        { text: `Her son grew up without his brother. The next time we see them together is at their father's grave.`, refs: 'Genesis 25:9' },
      ],
    },
    {
      who: 'Abraham', role: 'Father of both', refs: 'Genesis 21:11–14',
      textSays: `It "was very grievous" to him because of his son. God told him to listen to Sarah, and promised to make a nation of Ishmael too. He got up early and sent them away.`,
      shaped: [
        { text: `He'd loved this boy as the answer to the promise before Isaac was ever thought of.`, refs: 'Genesis 17:18' },
      ],
      imagine: [
        `He's a rich man, and he hands her bread and one bottle of water. Was that all he could bear to do in daylight? Maybe he thought that if he stayed long enough to pack properly, he wouldn't be able to let them go.`,
      ],
      cost: [
        { text: `In the very next chapter he's asked to give up the other son.`, refs: 'Genesis 22:1–2' },
      ],
    },
  ],
  ask: 'When you\'ve finally been given something good, did it make you more generous or more afraid?',
};

const GENESIS_22: Story = {
  book: 'Genesis', chapter: 22, title: 'The walk up the mountain', status: 'draft',
  headsUp: 'This one is about a father told to offer his son. It\'s hard, and it has been hard for everyone who ever read it.',
  people: [
    {
      who: 'Abraham', role: 'The father', refs: 'Genesis 22:1–14',
      textSays: `Told to offer "thine only son Isaac, whom thou lovest", he got up early, split the wood himself and walked for three days. He told his servants, "I and the lad will go yonder and worship, and come again to you."`,
      shaped: [
        { text: `He'd left his country and his father's house on God's word, and he'd waited twenty-five years for this boy.`, refs: 'Genesis 12:1–4; Genesis 21:5' },
        { text: `He'd already sent one son away.`, refs: 'Genesis 21:14' },
        { text: `He'd once argued with God for a whole city: "Shall not the Judge of all the earth do right?"`, refs: 'Genesis 18:25' },
      ],
      imagine: [
        `This is the man who bargained for Sodom, and this time he doesn't argue. Picture three days of small talk. Cooking for the boy at night. Watching him sleep.`,
        `He carries the fire and the knife himself. Maybe that was the only protecting he had left: at least the child wouldn't be the one holding the dangerous things.`,
      ],
      otherWay: `Or he really meant that they'd both come back. The letter to the Hebrews says he counted "that God was able to raise him up, even from the dead" (Hebrews 11:19). Trust and terror can walk up the same hill.`,
      cost: [
        { text: `He named the place Jehovah-jireh, after the ram that was provided. The text says Abraham went back to his young men. It doesn't mention Isaac on the way down.`, refs: 'Genesis 22:14, 19' },
      ],
    },
    {
      who: 'Isaac', role: 'The son', refs: 'Genesis 22:6–10',
      textSays: `He carried the wood. He asked one question: "Behold the fire and the wood: but where is the lamb for a burnt offering?" Then his father bound him and laid him on the altar.`,
      shaped: [
        { text: `His name means laughter, and he was the child of a promise.`, refs: 'Genesis 17:19; Genesis 21:3–6' },
      ],
      imagine: [
        `He was old enough to carry the wood and old enough to notice what was missing. Picture asking the question lightly, and hearing your father's voice do something odd on the answer.`,
        `Some things don't end when they end. He got off the altar alive. Did he sleep that night? Did he ever watch his father pick up a knife again without counting?`,
      ],
      otherWay: `Or he trusted him, all the way up. The text says it twice: "they went both of them together" (Genesis 22:6–8). Jewish and Christian readers have long wondered if a boy strong enough to carry the wood let himself be tied.`,
      cost: [
        { text: `Years later Jacob swears by "the fear of his father Isaac". That's the name Isaac's God goes by in his son's mouth.`, refs: 'Genesis 31:42, 53' },
        { text: `He grew up to be a father with a favourite, and an old man lied to by the ones he trusted.`, refs: 'Genesis 25:28; Genesis 27:18–24' },
      ],
    },
    {
      who: 'Sarah', role: 'The mother, who isn\'t mentioned', refs: 'Genesis 23:1–2',
      textSays: `She doesn't appear in the story at all. The next thing we're told about her is her death at Hebron, at a hundred and twenty-seven, and Abraham coming "to mourn for Sarah, and to weep for her".`,
      shaped: [
        { text: `She'd waited most of a century for this son, and said God had made her laugh.`, refs: 'Genesis 21:6–7' },
      ],
      imagine: [
        `The text doesn't say if she knew. Picture seeing the wood gone, the donkey gone, the boy gone, and no note.`,
        `Or picture hearing it afterwards, from Isaac, at supper.`,
      ],
      cost: [
        { text: `Isaac wasn't "comforted after his mother's death" until he married Rebekah.`, refs: 'Genesis 24:67' },
      ],
    },
  ],
  ask: 'Has trusting God ever cost you something you couldn\'t explain to the people it touched?',
};

export const BEGINNINGS = [GENESIS_3, GENESIS_4, GENESIS_16, GENESIS_21, GENESIS_22];
