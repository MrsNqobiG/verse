// The verified question bank (GAM-007, PIPE-002). Every fact quotes its verse (KJV, public domain) and the test suite
// checks each quote, and each answer, against the text (src/lib/games/kjv-cited.json, built by scripts/game-verses.mjs).
// Used by Tiered Quiz, Bible Bingo, Quiz Night, Armour of God, Two Truths and a Lie and Sword Drill.
// Status: auto_checked against the KJV. Wording of questions and wrong options is DRAFT until content review (PIPE-001/003).
export type Cite = { ref: string; quote: string };
export type Cat = 'ot' | 'gospels' | 'people' | 'places' | 'church';
export const CATS: Record<Cat, string> = { ot: 'Old Testament', gospels: 'Gospels', people: 'Bible People', places: 'Bible Places', church: 'Early Church' };
/** Seed → Sprout → Root → Branch → Cedar (GAM-003). */
export const LEVELS = ['Seed', 'Sprout', 'Root', 'Branch', 'Cedar'] as const;
export type Level = 1 | 2 | 3 | 4 | 5;

export type Fact = Cite & {
  id: string; cat: Cat; level: Level;
  q: string; a: string; wrong: [string, string, string];
  /** A true statement, for Two Truths and a Lie. */
  truth: string;
  /** A bingo-caller clue ("Lived 969 years") whose answer is `a`. */
  clue?: string;
  /** The word(s) the verse must contain to prove the answer, when `a` itself isn't in the KJV wording. */
  check?: string;
};

const F = (id: string, cat: Cat, level: Level, q: string, a: string, wrong: [string, string, string], truth: string, ref: string, quote: string, more: Partial<Fact> = {}): Fact =>
  ({ id, cat, level, q, a, wrong, truth, ref, quote, ...more });

export const FACTS: Fact[] = [
  // Old Testament
  F('ark-rain', 'ot', 1, 'How long did it rain while Noah was in the ark?', '40 days and 40 nights', ['7 days', '100 days', '12 days and nights'], 'It rained for forty days and forty nights during the flood.', 'Genesis 7:12', 'the rain was upon the earth forty days and forty nights', { check: 'forty days and forty nights' }),
  F('ark-dove', 'ot', 2, 'What did the dove bring back to Noah?', 'An olive leaf', ['A fig', 'A twig of cedar', 'A grape'], 'The dove came back to Noah with an olive leaf in its mouth.', 'Genesis 8:11', 'in her mouth was an olive leaf pluckt off', { check: 'olive leaf' }),
  F('ark-raven', 'ot', 4, 'Which bird did Noah send out first?', 'A raven', ['A dove', 'A sparrow', 'An eagle'], 'Before the dove, Noah sent out a raven.', 'Genesis 8:7', 'he sent forth a raven', { check: 'raven' }),
  F('ark-sevens', 'ot', 4, 'How many of each clean animal went into the ark?', 'By sevens', ['Two', 'Three', 'One'], 'Clean animals went into the ark by sevens, not just in twos.', 'Genesis 7:2', 'Of every clean beast thou shalt take to thee by sevens', { check: 'by sevens' }),
  F('ark-length', 'ot', 4, 'How long was the ark?', '300 cubits', ['100 cubits', '40 cubits', '1,000 cubits'], 'The ark was three hundred cubits long.', 'Genesis 6:15', 'The length of the ark shall be three hundred cubits', { check: 'three hundred cubits' }),
  F('methuselah', 'people', 2, 'Who lived 969 years?', 'Methuselah', ['Noah', 'Adam', 'Enoch'], 'Methuselah lived nine hundred and sixty-nine years.', 'Genesis 5:27', 'all the days of Methuselah were nine hundred sixty and nine years', { clue: 'Lived 969 years' }),
  F('enoch', 'people', 3, 'Who "walked with God: and he was not; for God took him"?', 'Enoch', ['Elijah', 'Moses', 'Seth'], 'Enoch walked with God, and God took him.', 'Genesis 5:24', 'And Enoch walked with God: and he was not; for God took him', { clue: 'Walked with God, then was not' }),
  F('lots-wife', 'ot', 1, "What did Lot's wife become?", 'A pillar of salt', ['A pillar of stone', 'A tree', 'A statue of gold'], "Lot's wife looked back and became a pillar of salt.", 'Genesis 19:26', 'she became a pillar of salt', { check: 'pillar of salt' }),
  F('abraham-100', 'people', 3, 'How old was Abraham when Isaac was born?', '100', ['75', '90', '120'], 'Abraham was a hundred years old when Isaac was born.', 'Genesis 21:5', 'Abraham was an hundred years old, when his son Isaac was born unto him', { check: 'an hundred years old' }),
  F('sarah-laughed', 'people', 2, 'Who laughed when told she would have a son in old age?', 'Sarah', ['Rebekah', 'Hannah', 'Rachel'], 'Sarah laughed when she heard she would have a son.', 'Genesis 18:12', 'Therefore Sarah laughed within herself', { clue: 'Laughed at the news of a baby' }),
  F('esau-stew', 'ot', 2, 'What did Esau sell his birthright for?', 'Bread and lentil stew', ['A goat', 'Thirty pieces of silver', 'A coat'], 'Esau sold his birthright for bread and lentil stew.', 'Genesis 25:34', 'Jacob gave Esau bread and pottage of lentiles', { check: 'pottage of lentiles', clue: 'Swapped a birthright for soup' }),
  F('jacob-ladder', 'ot', 1, 'What did Jacob dream about at Bethel?', 'A ladder reaching to heaven', ['A burning bush', 'Seven fat cows', 'A great statue'], 'Jacob dreamed of a ladder reaching to heaven.', 'Genesis 28:12', 'behold a ladder set up on the earth, and the top of it reached to heaven', { check: 'ladder', clue: 'Dreamed of a ladder' }),
  F('jacob-7yrs', 'people', 3, 'How many years did Jacob first serve to marry Rachel?', 'Seven', ['Three', 'Twelve', 'Forty'], 'Jacob served seven years for Rachel, and they felt like a few days.', 'Genesis 29:20', 'Jacob served seven years for Rachel; and they seemed unto him but a few days', { check: 'seven years' }),
  F('joseph-coat', 'people', 1, 'Whose father made him a coat of many colours?', 'Joseph', ['Benjamin', 'David', 'Isaac'], 'Jacob made Joseph a coat of many colours.', 'Genesis 37:3', 'he made him a coat of many colours', { check: 'coat of many colours', clue: 'Had a coat of many colours' }),
  F('frogs', 'ot', 1, 'Which plague covered the land of Egypt and got into everything?', 'Frogs', ['Bees', 'Snakes', 'Mice'], 'Frogs came up and covered the land of Egypt.', 'Exodus 8:6', 'the frogs came up, and covered the land of Egypt', { check: 'frogs' }),
  F('aaron-rod', 'ot', 3, "What happened to the magicians' rods in Pharaoh's court?", "Aaron's rod swallowed them", ['They burst into flame', 'They turned to dust', 'They flew away'], "Aaron's rod swallowed up the magicians' rods.", 'Exodus 7:12', "they became serpents: but Aaron's rod swallowed up their rods", { check: 'swallowed up their rods' }),
  F('manna-taste', 'ot', 3, 'What did manna taste like?', 'Wafers made with honey', ['Fresh bread', 'Dates', 'Salted fish'], 'Manna was white like coriander seed and tasted like wafers made with honey.', 'Exodus 16:31', 'it was like coriander seed, white; and the taste of it was like wafers made with honey', { check: 'wafers made with honey' }),
  F('moses-120', 'people', 3, 'How old was Moses when he died?', '120', ['80', '100', '150'], 'Moses was a hundred and twenty when he died, and his eye was not dim.', 'Deuteronomy 34:7', 'Moses was an hundred and twenty years old when he died: his eye was not dim', { check: 'an hundred and twenty years old' }),
  F('og-bed', 'people', 5, "What was King Og's bed made of?", 'Iron', ['Cedar', 'Gold', 'Ivory'], "King Og of Bashan had an iron bed nine cubits long.", 'Deuteronomy 3:11', 'his bedstead was a bedstead of iron … nine cubits was the length thereof', { check: 'iron', clue: 'Slept in a nine-cubit iron bed' }),
  F('balaam', 'people', 2, 'Whose donkey spoke to him?', 'Balaam', ['Gideon', 'Saul', 'Abraham'], "The LORD opened the mouth of Balaam's donkey and she spoke.", 'Numbers 22:28', 'the LORD opened the mouth of the ass, and she said unto Balaam', { clue: 'Got told off by his own donkey' }),
  F('jericho', 'places', 1, 'Which city\'s wall fell down flat?', 'Jericho', ['Ai', 'Jerusalem', 'Nineveh'], 'The wall of Jericho fell down flat.', 'Joshua 6:20', 'the wall fell down flat', { check: 'wall fell down flat', truth: 'At Jericho, the wall fell down flat.' }),
  F('rahab', 'people', 2, 'Who tied a scarlet thread in her window?', 'Rahab', ['Ruth', 'Deborah', 'Miriam'], 'Rahab was told to bind a line of scarlet thread in the window.', 'Joshua 2:18', 'thou shalt bind this line of scarlet thread in the window', { check: 'scarlet thread', clue: 'Hung a scarlet cord from her window' }),
  F('sun-still', 'ot', 3, 'In whose battle did the sun stand still?', 'Joshua', ['Gideon', 'David', 'Saul'], 'In Joshua\'s battle the sun stood still and the moon stayed.', 'Joshua 10:12–13', 'Then spake Joshua … And the sun stood still, and the moon stayed', { check: 'Joshua' }),
  F('ehud', 'people', 4, 'Which judge was left-handed?', 'Ehud', ['Gideon', 'Samson', 'Othniel'], 'Ehud, the judge, was a left-handed man.', 'Judges 3:15', 'Ehud the son of Gera, a Benjamite, a man lefthanded', { clue: 'Left-handed judge with a hidden dagger' }),
  F('ehud-thigh', 'people', 5, 'Where did Ehud hide his dagger?', 'On his right thigh', ['In his sandal', 'On his left thigh', 'In a basket'], 'Ehud strapped his dagger to his right thigh, under his clothes.', 'Judges 3:16', 'he did gird it under his raiment upon his right thigh', { check: 'right thigh' }),
  F('shamgar', 'people', 5, 'Who struck down 600 Philistines with an ox goad?', 'Shamgar', ['Samson', 'Jonathan', 'Ehud'], 'Shamgar killed six hundred Philistines with an ox goad.', 'Judges 3:31', 'Shamgar the son of Anath, which slew of the Philistines six hundred men with an ox goad', { clue: 'Fought with an ox goad' }),
  F('gideon-300', 'people', 2, 'How many men did Gideon keep for battle?', '300', ['12', '1,000', '10,000'], 'God saved Israel through Gideon\'s three hundred men who lapped water.', 'Judges 7:7', 'By the three hundred men that lapped will I save you', { check: 'three hundred men' }),
  F('samson-foxes', 'people', 4, 'Who tied 300 foxes tail to tail?', 'Samson', ['Gideon', 'Jephthah', 'Saul'], 'Samson caught three hundred foxes and tied them tail to tail.', 'Judges 15:4', 'Samson went and caught three hundred foxes, and took firebrands, and turned tail to tail', { clue: 'Had a plan involving 300 foxes' }),
  F('jael', 'people', 3, 'Who defeated Sisera with a tent peg?', 'Jael', ['Deborah', 'Delilah', 'Rahab'], 'Jael took a nail of the tent and a hammer.', 'Judges 4:21', 'Then Jael Heber\'s wife took a nail of the tent', { clue: 'Handy with a tent peg' }),
  F('delilah', 'people', 4, "In the text, who actually shaved Samson's hair?", 'A man Delilah called', ['Delilah herself', 'A Philistine king', 'Samson\'s mother'], 'Delilah called for a man to shave off Samson\'s seven locks.', 'Judges 16:19', 'she called for a man, and she caused him to shave off the seven locks of his head', { check: 'called for a man' }),
  F('obed', 'people', 4, "Who was Ruth's son, David's grandfather?", 'Obed', ['Jesse', 'Boaz', 'Perez'], 'Ruth\'s son Obed was the father of Jesse, the father of David.', 'Ruth 4:17', 'they called his name Obed: he is the father of Jesse, the father of David', { clue: 'Grandfather of King David' }),
  F('samuel-speak', 'people', 2, 'Who answered God with "Speak; for thy servant heareth"?', 'Samuel', ['Eli', 'Saul', 'David'], 'Young Samuel answered, "Speak; for thy servant heareth."', '1 Samuel 3:10', 'Then Samuel answered, Speak; for thy servant heareth', { clue: 'Heard his name called in the night' }),
  F('goliath', 'people', 3, 'How tall was Goliath?', 'Six cubits and a span', ['Four cubits', 'Ten cubits', 'Eight cubits'], 'Goliath was six cubits and a span tall.', '1 Samuel 17:4', 'whose height was six cubits and a span', { check: 'six cubits and a span' }),
  F('mephibosheth', 'people', 4, "Which of Jonathan's sons was lame in both feet?", 'Mephibosheth', ['Ishbosheth', 'Abner', 'Absalom'], 'Mephibosheth ate at King David\'s table and was lame in both feet.', '2 Samuel 9:13', 'did eat continually at the king\'s table; and was lame on both his feet', { check: 'lame on both his feet', clue: 'Always had a seat at the king\'s table' }),
  F('absalom-hair', 'people', 5, 'Whose hair weighed about 200 shekels when cut?', 'Absalom', ['Samson', 'Saul', 'Esau'], 'Absalom\'s hair weighed two hundred shekels after the king\'s weight.', '2 Samuel 14:26', 'he weighed the hair of his head at two hundred shekels after the king\'s weight', { check: 'two hundred shekels' }),
  F('six-fingers', 'people', 5, 'What was unusual about the giant at Gath?', 'Six fingers and six toes', ['Two heads', 'One eye', 'Golden armour'], 'A giant at Gath had six fingers on each hand and six toes on each foot.', '2 Samuel 21:20', 'that had on every hand six fingers, and on every foot six toes', { check: 'six fingers' }),
  F('ravens', 'people', 2, 'Who was fed by ravens by the brook?', 'Elijah', ['Elisha', 'Jonah', 'Daniel'], 'Ravens brought Elijah bread and meat, morning and evening.', '1 Kings 17:6', 'the ravens brought him bread and flesh in the morning, and bread and flesh in the evening', { check: 'ravens', clue: 'Got breakfast delivered by ravens' }),
  F('elijah-run', 'people', 4, "Who outran King Ahab's chariot?", 'Elijah', ['Elisha', 'Jehu', 'Gehazi'], 'Elijah ran ahead of Ahab all the way to Jezreel.', '1 Kings 18:46', 'he girded up his loins, and ran before Ahab to the entrance of Jezreel', { check: 'ran before Ahab', clue: "Outran a king's chariot" }),
  F('whirlwind', 'people', 2, 'Who went up to heaven by a whirlwind?', 'Elijah', ['Enoch', 'Moses', 'Elisha'], 'Elijah went up by a whirlwind into heaven.', '2 Kings 2:11', 'Elijah went up by a whirlwind into heaven', { clue: 'Left in a whirlwind' }),
  F('double', 'people', 3, "Who asked for a double portion of Elijah's spirit?", 'Elisha', ['Gehazi', 'Jehu', 'Naaman'], 'Elisha asked for a double portion of Elijah\'s spirit.', '2 Kings 2:9', 'Elisha said, I pray thee, let a double portion of thy spirit be upon me', { clue: 'Asked for a double portion' }),
  F('hezekiah', 'people', 4, 'Which king was given fifteen extra years?', 'Hezekiah', ['Josiah', 'Uzziah', 'Asa'], 'God added fifteen years to Hezekiah\'s life.', 'Isaiah 38:5', 'Go, and say to Hezekiah … I will add unto thy days fifteen years', { clue: 'Got fifteen bonus years' }),
  F('dry-bones', 'ot', 2, 'Who was told to prophesy to a valley of dry bones?', 'Ezekiel', ['Jeremiah', 'Daniel', 'Isaiah'], 'Ezekiel spoke to the dry bones: "hear the word of the LORD."', 'Ezekiel 37:4', 'O ye dry bones, hear the word of the LORD', { check: 'dry bones' }),
  F('furnace', 'ot', 1, 'How many men did the king see walking in the fiery furnace?', 'Four', ['Three', 'Two', 'Seven'], 'The king saw four men loose, walking in the fire.', 'Daniel 3:25', 'Lo, I see four men loose, walking in the midst of the fire', { check: 'four men' }),
  F('lions', 'people', 1, "Who said God's angel shut the lions' mouths?", 'Daniel', ['Shadrach', 'Darius', 'Joseph'], 'Daniel said God sent his angel and shut the lions\' mouths.', 'Daniel 6:21–22', 'Then said Daniel … My God hath sent his angel, and hath shut the lions\' mouths', { clue: 'Spent a night with lions' }),
  F('grass', 'people', 4, 'Which king ate grass like an ox?', 'Nebuchadnezzar', ['Belshazzar', 'Darius', 'Pharaoh'], 'Nebuchadnezzar was driven from men and ate grass as oxen.', 'Daniel 4:33', 'the thing fulfilled upon Nebuchadnezzar: and he was driven from men, and did eat grass as oxen', { clue: 'Ate grass like an ox for a season' }),
  F('jonah-3', 'ot', 1, 'How long was Jonah inside the great fish?', 'Three days and three nights', ['Seven days', 'Forty days', 'One night'], 'Jonah was in the fish three days and three nights.', 'Jonah 1:17', 'Jonah was in the belly of the fish three days and three nights', { check: 'three days and three nights', clue: 'Three days in a fish' }),
  F('gourd', 'ot', 4, 'What did God make grow to shade Jonah?', 'A gourd', ['A fig tree', 'A palm', 'A vine'], 'God prepared a gourd to shade Jonah.', 'Jonah 4:6', 'the LORD God prepared a gourd', { check: 'gourd' }),
  // Gospels
  F('manger', 'gospels', 1, 'Where was baby Jesus laid?', 'In a manger', ['In a basket', 'In a cradle', 'In a boat'], 'Mary laid Jesus in a manger, because there was no room in the inn.', 'Luke 2:7', 'laid him in a manger; because there was no room for them in the inn', { check: 'manger' }),
  F('temple-12', 'gospels', 2, 'How old was Jesus when he stayed behind in the temple?', '12', ['7', '10', '30'], 'Jesus was twelve when he stayed behind in Jerusalem.', 'Luke 2:42', 'when he was twelve years old', { check: 'twelve years old' }),
  F('anna', 'people', 5, 'Which widow of about 84 served in the temple night and day?', 'Anna', ['Elisabeth', 'Hannah', 'Lois'], 'Anna, a widow of about eighty-four, served God in the temple.', 'Luke 2:36–37', 'there was one Anna, a prophetess … a widow of about fourscore and four years', { clue: 'Prophetess who never left the temple' }),
  F('thirty', 'gospels', 3, 'About how old was Jesus when he began his ministry?', '30', ['25', '33', '40'], 'Jesus was about thirty when he began.', 'Luke 3:23', 'Jesus himself began to be about thirty years of age', { check: 'thirty years' }),
  F('locusts', 'people', 1, 'Who ate locusts and wild honey?', 'John the Baptist', ['Elijah', 'Peter', 'Amos'], 'John the Baptist ate locusts and wild honey.', 'Matthew 3:1–4', 'came John the Baptist … his meat was locusts and wild honey', { check: 'John the Baptist', clue: 'Locusts and wild honey diet' }),
  F('cana', 'places', 2, "Where did Jesus do his first miracle?", 'Cana of Galilee', ['Capernaum', 'Bethlehem', 'Jericho'], 'Jesus turned water into wine at Cana: the beginning of his miracles.', 'John 2:11', 'This beginning of miracles did Jesus in Cana of Galilee', { check: 'Cana', clue: 'Town of the water-into-wine wedding' }),
  F('nicodemus', 'people', 2, 'Who came to Jesus by night?', 'Nicodemus', ['Zacchaeus', 'Judas', 'Lazarus'], 'Nicodemus came to Jesus by night.', 'John 3:1–2', 'a man of the Pharisees, named Nicodemus … The same came to Jesus by night', { clue: 'Came to Jesus by night' }),
  F('five-loaves', 'gospels', 1, 'What food fed the five thousand?', 'Five loaves and two fish', ['Seven loaves', 'Bread and honey', 'Twelve fish'], 'The disciples had just five loaves and two fishes.', 'Matthew 14:17', 'We have here but five loaves, and two fishes', { check: 'five loaves, and two fishes' }),
  F('baskets', 'gospels', 2, 'How many baskets of leftovers after feeding the five thousand?', 'Twelve', ['Seven', 'Five', 'Three'], 'They gathered twelve baskets full of leftovers.', 'Matthew 14:20', 'twelve baskets full', { check: 'twelve baskets' }),
  F('zacchaeus', 'people', 1, 'Who climbed a sycomore tree to see Jesus?', 'Zacchaeus', ['Bartimaeus', 'Nathanael', 'Matthew'], 'Zacchaeus was short, so he climbed a sycomore tree.', 'Luke 19:2–4', 'Zacchaeus … because he was little of stature … climbed up into a sycomore tree', { clue: 'Short king, tall tree' }),
  F('jesus-wept', 'gospels', 2, 'What is the shortest verse in the King James Bible?', '"Jesus wept."', ['"Rejoice evermore."', '"Pray without ceasing."', '"God is love."'], 'John 11:35, "Jesus wept.", is the shortest verse in the KJV.', 'John 11:35', 'Jesus wept', { check: 'Jesus wept' }),
  F('153', 'gospels', 5, 'How many great fish were in the net after the resurrection?', '153', ['100', '144', '200'], 'The net held a hundred and fifty-three great fish, and did not break.', 'John 21:11', 'full of great fishes, an hundred and fifty and three', { check: 'an hundred and fifty and three' }),
  F('young-man', 'gospels', 5, 'What happened to the young man in a linen cloth at Jesus\' arrest?', 'He fled naked', ['He was arrested', 'He fainted', 'He hid in a tree'], 'At the arrest a young man left his linen cloth and fled naked.', 'Mark 14:52', 'he left the linen cloth, and fled from them naked', { check: 'fled from them naked' }),
  F('matthew-job', 'people', 2, "What was Matthew's job before following Jesus?", 'Tax collector', ['Fisherman', 'Carpenter', 'Shepherd'], 'Matthew was a publican: a tax collector.', 'Matthew 10:3', 'Matthew the publican', { check: 'publican' }),
  // Early Church
  F('antioch', 'places', 3, 'Where were the disciples first called Christians?', 'Antioch', ['Jerusalem', 'Rome', 'Corinth'], 'The disciples were first called Christians in Antioch.', 'Acts 11:26', 'the disciples were called Christians first in Antioch', { check: 'Antioch' }),
  F('eutychus', 'people', 4, "Who fell out of a window during Paul's long sermon?", 'Eutychus', ['Timothy', 'Silas', 'Tychicus'], 'Eutychus fell asleep during Paul\'s long sermon and fell from the third loft.', 'Acts 20:9', 'a certain young man named Eutychus … as Paul was long preaching, he sunk down with sleep, and fell down from the third loft', { clue: 'Dozed off in a very long sermon' }),
  F('peter-shadow', 'church', 4, 'People hoped what would fall on the sick in Jerusalem?', "Peter's shadow", ["Paul's handkerchief", 'Rain', "John's cloak"], "People laid the sick in the street, hoping Peter's shadow would fall on them.", 'Acts 5:15', 'the shadow of Peter passing by might overshadow some of them', { check: 'shadow of Peter' }),
  F('rhoda', 'people', 4, 'Who was so happy Peter was at the gate that she forgot to open it?', 'Rhoda', ['Mary', 'Dorcas', 'Lydia'], 'Rhoda was so glad to hear Peter that she didn\'t open the gate.', 'Acts 12:13–14', 'a damsel came to hearken, named Rhoda … she opened not the gate for gladness', { clue: 'Left Peter standing at the gate' }),
  F('tentmakers', 'church', 3, 'What was Paul\'s trade?', 'Tentmaker', ['Fisherman', 'Physician', 'Potter'], 'Paul worked with Aquila and Priscilla as a tentmaker.', 'Acts 18:3', 'by their occupation they were tentmakers', { check: 'tentmakers' }),
  F('lydia', 'people', 3, 'Who was a seller of purple from Thyatira?', 'Lydia', ['Dorcas', 'Priscilla', 'Phoebe'], 'Lydia was a seller of purple from the city of Thyatira.', 'Acts 16:14', 'Lydia, a seller of purple, of the city of Thyatira', { clue: 'Sold purple cloth' }),
  F('dorcas', 'people', 4, 'What was Tabitha\'s other name?', 'Dorcas', ['Damaris', 'Drusilla', 'Lydia'], 'Tabitha was also called Dorcas.', 'Acts 9:36', 'Tabitha, which by interpretation is called Dorcas', { clue: 'Known for her good works and coats' }),
  F('barnabas', 'people', 3, 'Whose name means "son of consolation"?', 'Barnabas', ['Silas', 'Timothy', 'Stephen'], 'Barnabas means "the son of consolation".', 'Acts 4:36', 'Barnabas, (which is, being interpreted, The son of consolation,)', { clue: 'Son of consolation' }),
  F('midnight', 'church', 2, 'What did Paul and Silas do at midnight in prison?', 'Prayed and sang', ['Escaped', 'Slept', 'Wrote letters'], 'At midnight in prison, Paul and Silas prayed and sang praises to God.', 'Acts 16:25', 'at midnight Paul and Silas prayed, and sang praises unto God', { check: 'sang praises' }),
  F('viper', 'church', 2, 'What fastened onto Paul\'s hand on Malta?', 'A viper', ['A scorpion', 'A crab', 'A spider'], 'A viper came out of the heat and fastened on Paul\'s hand.', 'Acts 28:3', 'there came a viper out of the heat, and fastened on his hand', { check: 'viper' }),
  F('luke-doc', 'people', 3, 'Who was "the beloved physician"?', 'Luke', ['Mark', 'Titus', 'Silas'], 'Paul called Luke the beloved physician.', 'Colossians 4:14', 'Luke, the beloved physician', { clue: 'The beloved physician' }),
];

/** Popular myths, for the lie in Two Truths and a Lie (A.11). Each has a correction with its verse, where one exists. */
export type Myth = { lie: string; fix: string; ref?: string; quote?: string };
export const MYTHS: Myth[] = [
  { lie: 'Jonah was inside the great fish for seven days.', fix: 'Three days and three nights.', ref: 'Jonah 1:17', quote: 'three days and three nights' },
  { lie: 'Eve ate an apple.', fix: 'The text just says "fruit". Apple got added along the way.', ref: 'Genesis 3:6', quote: 'she took of the fruit thereof, and did eat' },
  { lie: 'Three wise men visited baby Jesus.', fix: 'The number of wise men is never given. Three gifts, though.', ref: 'Matthew 2:11', quote: 'gold, and frankincense, and myrrh' },
  { lie: '"God helps those who help themselves" is in the Bible.', fix: "It isn't. Search all you like." },
  { lie: 'The Bible says money is the root of all evil.', fix: 'It says the love of money is.', ref: '1 Timothy 6:10', quote: 'the love of money is the root of all evil' },
  { lie: '"Cleanliness is next to godliness" is a Bible verse.', fix: 'Not in there. Your mother said it, not Moses.' },
  { lie: 'Jesus was born in a stable.', fix: 'A stable is never mentioned. He was laid in a manger.', ref: 'Luke 2:7', quote: 'laid him in a manger' },
  { lie: '"Spare the rod, spoil the child" is a direct Bible quote.', fix: 'Close, but the verse says it differently.', ref: 'Proverbs 13:24', quote: 'He that spareth his rod hateth his son' },
  { lie: 'The Bible says "pride comes before a fall".', fix: 'It says pride goes before destruction, and a haughty spirit before a fall.', ref: 'Proverbs 16:18', quote: 'Pride goeth before destruction, and an haughty spirit before a fall' },
  { lie: 'Noah took exactly two of every animal.', fix: 'Clean animals went in by sevens.', ref: 'Genesis 7:2', quote: 'Of every clean beast thou shalt take to thee by sevens' },
  { lie: 'Delilah cut Samson\'s hair herself.', fix: 'She called for a man to shave it.', ref: 'Judges 16:19', quote: 'she called for a man, and she caused him to shave off the seven locks of his head' },
];

/** Bluff Mode (Fibbage-style): a real fact with one blank. Players write fakes; find the truth. */
export type Bluff = Cite & { text: string; answer: string };
export const BLUFFS: Bluff[] = [
  { text: 'Ehud hid his dagger on his ___ thigh.', answer: 'right', ref: 'Judges 3:16', quote: 'upon his right thigh' },
  { text: "King Og's bed was made of ___.", answer: 'iron', ref: 'Deuteronomy 3:11', quote: 'a bedstead of iron' },
  { text: 'Manna tasted like wafers made with ___.', answer: 'honey', ref: 'Exodus 16:31', quote: 'wafers made with honey' },
  { text: 'Samson tied ___ foxes tail to tail.', answer: 'three hundred', ref: 'Judges 15:4', quote: 'three hundred foxes' },
  { text: 'The net held ___ great fish.', answer: 'an hundred and fifty and three', ref: 'John 21:11', quote: 'an hundred and fifty and three' },
  { text: 'Shamgar fought six hundred Philistines with an ox ___.', answer: 'goad', ref: 'Judges 3:31', quote: 'with an ox goad' },
  { text: 'Jonah was shaded by a ___.', answer: 'gourd', ref: 'Jonah 4:6', quote: 'prepared a gourd' },
  { text: 'Paul and his friends worked as ___.', answer: 'tentmakers', ref: 'Acts 18:3', quote: 'they were tentmakers' },
  { text: 'Absalom\'s hair weighed two hundred ___.', answer: 'shekels', ref: '2 Samuel 14:26', quote: 'two hundred shekels' },
  { text: 'Eutychus fell from the ___ loft.', answer: 'third', ref: 'Acts 20:9', quote: 'fell down from the third loft' },
];

export const factsAt = (max: Level, cat?: Cat) => FACTS.filter((f) => f.level <= max && (!cat || f.cat === cat));
