// Conversations that each work in their own way: riddles, games, arguments, secrets, people who need advice and people who hardly talk.
// A step is what you can say, what they answer, and what you can say after that. A scene also has a way in: what you say to start it.
// "{seed}" in an answer means they press a seed into your hand. Everything here is made up for Wildback.
export type Step = [say: string, answer: string, ...more: Step[]]
export type Scene = [lead: string, text: string, ...steps: Step[]]

export const SCENES: Scene[] = [
  // a riddle, and a prize
  ['You look like you know a riddle', 'I do! I have a bed but never sleep, and a mouth but never eat. What am I?',
    ['A river', 'Straight off! You have done this before. Here, a prize. {seed}'], ['A very tired chef', 'Ha! No. But I’m keeping that one. Try again.', ['Is it a river?', 'A river it is. We got there together. {seed}'], ['I give up', 'A river! Bed, mouth, never sleeps. Go and listen to ours. You’ll hear it not sleeping.']], ['The sea?', 'So close! The sea is where I end up.', ['Then you’re a river', 'Yes! You followed me all the way down. {seed}']]],
  // needs advice, both answers matter
  ['Why the long face?', 'My brother wants to come and live with me. He is lovely. He also plays the drums.',
    ['Say yes', 'You think so? ...He did teach me to swim.', ['Get him a quiet drum', 'There’s such a thing? Then the last problem is my cat.'], ['Give him the shed', 'The shed! He can drum to the spiders.']], ['Say no, kindly', 'Kindly is the hard bit. How would you put it?', ['"I love you. No drums."', 'Four words. I have written him nine pages.'], ['Offer him Sundays', 'Every Sunday. Lunch and one song. That I could enjoy.']]],
  // which hand
  ['What are you hiding?', 'Pick a hand. One has something nice. The other has a snail.',
    ['Left', '*opens it* The snail. His name is Doctor. He is pleased to meet you.', ['Hello, Doctor', 'He never does this, but look, he put his eyes out for you.'], ['And the right one?', 'Fine, fine. You were polite to the snail. {seed}']], ['Right', 'Clever! Or lucky. I never know which. {seed}'], ['Both!', 'Greedy! ...I respect it. A seed AND a snail. The snail comes back to me, though. {seed}']],
  // an argument you can win
  ['You disagree with me, I can tell', 'I do. One person can’t save a city. That’s just arithmetic.',
    ['One person can start', 'Starting is easy! I have started eleven diets.', ['Did any of them work?', '...One. The one where my neighbour joined in. Oh, I see what you did there.'], ['Starting is the hard bit', 'Hm. Then I have done the hard bit eleven times. I feel rather better.']], ['Then help me', 'I walked right into that. All right. I’ll do my own front step.', ['And the next one?', 'You’re worse than my mother. Yes. And the next one.']], ['Do the sums again', '{cleared} gone, {left} to go. ...Well, those numbers are moving. I withdraw the word "arithmetic".']],
  // says very little
  ['*sit down next to them*', '...',
    ['...', '... *nods at the sea*', ['*nod back*', '*shifts over to make more room*', ['Nice, this', 'Mm. Most people talk.']]], ['Lovely day', '*thinks about it for a long time* Yes.', ['Are you always this quiet?', 'I used up most of my words in my twenties.']]],
  // a secret
  ['Can you keep a secret?', 'Me? I’m a bucket with no hole. Do you have one, or do you want one?',
    ['I want one', 'The bench by the fountain is not old. I scratched it myself, so people would trust it.', ['That’s terrible', 'It’s the most sat-on bench in town.'], ['It worked on me', 'It works on everyone. Sit gently, though.']], ['I have one', 'Go on, then. Whisper it.', ['I talk to the animals', 'Oh, my dear. We all do. The secret is that they answer.'], ['Sometimes I skip a day', 'And you came back. That’s the only half worth telling.'], ['Actually, never mind', 'Good. The best ones stay in.']]],
  // interviews you
  ['Are you writing something down?', 'An interview, for the street paper. It has nine readers. First question: early bird or night owl?',
    ['Early bird', 'Noted: "smug at breakfast". And what makes you sit down and actually begin?', ['A list', 'A list! My readers will be thrilled. Six of the nine are lists.'], ['Panic', 'Ha! Front page. "Hero Runs On Panic."'], ['Music', 'Lovely. I shall draw little notes around your name.']], ['Night owl', 'Noted: "owns a good lamp". And what do you do when you get stuck?', ['Go for a walk', 'Printed in bold. The doctor will cut it out.'], ['Stare at it', 'Honest. The paper is mostly staring too.']], ['No comment', '"The hero smiled, and said nothing." Oh, that’s far better. Thank you!']],
  // gossip about somebody
  ['What is the news?', 'You didn’t hear it from me, but the ferry pilot has been seen buying two ice creams. TWO.',
    ['For whom?', 'That’s what the whole street would like to know. I say the clock mender.', ['They would be sweet', 'They would be late for everything and happy about it.'], ['Maybe it was a hot day', 'You have no poetry in you at all.']], ['Leave them be', 'You’re right. ...I’m only going to walk past the ice cream stand once.']],
  // a deal
  ['Are you selling something?', 'Trading! One very good stick, for one very good compliment.',
    ['You have kind eyes', 'Oh! ...Oh. Take the stick. Take this as well. {seed}'], ['Your hat is remarkable', 'I’m not wearing a hat.', ['That’s what is remarkable', 'Ha! Quick! The stick is yours, and it’s an honour.']], ['Can I see the stick first?', '*holds it up* Look at the balance. Look at the little knot, there.', ['It’s a great stick', 'That was a compliment to the stick. It will do. Deal!'], ['It’s a stick', 'And you’re a hard one to trade with. Come back when you have feelings.']]],
  // fortune teller
  ['What do the cards say?', 'I read shells, not cards. Pick one. The curly one, the flat one or the broken one.',
    ['The curly one', 'You go round and round a thing before you begin. But look: it does come out at the end.', ['That’s a bit too true', 'The shells see everything. Also, your shoelace is undone.']], ['The flat one', 'A calm day is coming. Don’t fill it. That’s the whole message.', ['Not even a little?', 'The shell is frowning at you. It’s flat, so it’s hard to see.']], ['The broken one', 'Nobody picks that one! It says: carry on, chipped and all. The sea never threw it back.', ['I like that', 'So do I. Keep it in your pocket. Well, keep the thought in your pocket. It’s my shell.']]],
  // in a hurry
  ['Is something wrong?', 'Can’t stop! I have left a cake in the oven, a bath running and a goat in the kitchen.',
    ['Run!', 'I AM running! This is my running!'], ['The goat first', 'The goat first. Yes. Of course. You have saved a cake today.'], ['In that order?', 'It was the goat who turned on the bath!']],
  // a quiz about the sea
  ['Are you testing people?', 'One question, no cheating. How many hearts does an octopus have?',
    ['One', 'One! Poor thing. No. It has far more love to give.', ['Two?', 'Up a bit.', ['Three', 'Three! And all three are proud of you. {seed}']], ['Tell me', 'Three. Two for breathing, one for everything else.']], ['Three', 'Correct, and you didn’t even blink. {seed}', ['Lucky guess', 'Then your luck has been reading books.']], ['Eight', 'That’s arms. You’re thinking of arms.', ['Three, then', 'Better! Nobody gets a prize for the second try. But I’ll clap. *claps*']]],
  // regrets a letter
  ['Is that a letter?', 'It’s from someone I was unkind to, a long time ago. I haven’t opened it. It has been a week.',
    ['Open it now', 'Now? With you here? ...All right. *reads* ...They want to know if I still make the plum jam.', ['Send them a jar', 'I’ll send them the whole shelf.'], ['Do you?', 'I’ll by Friday.']], ['Wait until you’re ready', 'And if I never am?', ['Then you still know they wrote', 'That’s true. Nobody writes to someone they have given up on.'], ['Set a day', 'Sunday. After soup. I can be brave after soup.']]],
  // teaches you to do something
  ['How do you whistle like that?', 'It’s all in the lips. Do as I do. Make a small, sad O.',
    ['*small, sad O*', 'Good! Now think of someone who owes you money, and blow.', ['*pffff*', 'That was a tyre. But a promising tyre.', ['*fweeet!*', 'THERE it is! Half the dogs in the street looked up.'], ['I’ll practise', 'In the bath. That’s where I learned. The echo is very kind.']], ['*fweeet!*', 'First try! I’m not jealous. I’m leaving now.']], ['I’ll only listen', 'Then hear this one. It’s what my mother whistled for supper. *whistles* I still get hungry.']],
  // a wager
  ['What are you staring at?', 'Shh. Two gulls, one chip. I say the small one gets it. What do you say?',
    ['The big one', 'Watch... watch... NO! The small one! It went underneath!', ['You have done this before', 'Every day at four. The small one is called Taxes. Always gets a share.'], ['One more round', 'I have no chips left. I have a cracker. Nobody bets on crackers.']], ['The small one', 'We can’t both... oh, fine. There it goes! Ha! We’re both rich in wisdom.'], ['The chip is mine', 'You would have to get past Taxes. Many have tried.']],
  // lost something
  ['Have you lost something?', 'My glasses. I have looked everywhere twice. I’d look harder if I had my glasses.',
    ['They’re on your head', '*pats head* ...We will not be telling anyone about this.', ['Telling anyone what?', 'Exactly. You’re a true friend.'], ['I might tell one person', 'Then make me taller in the story.']], ['When did you last see them?', 'Well, that’s just it. I didn’t see them. I saw everything else, very clearly.', ['Check your head', '...Oh, for goodness sake. Thank you. Thank you, and go away.']]],
  // a very small complaint
  ['You seem cross', 'Somebody has straightened my crooked gate. Fourteen years it hung like that. I liked it.',
    ['Maybe they meant well', 'That’s what makes it so hard to shout at them.', ['Make it crooked again', 'With a hammer? At night? ...What time are you free?'], ['Give it fourteen years', 'Ha. Yes. It will lean when it’s ready. So will I.']], ['It was me', 'It wasn’t. You have an honest face and no hammer.', ['Fair', 'But I like that you would take the blame. That’s an old-fashioned thing to do.']]],
  // two truths and a lie
  ['Want to play something?', 'Two truths, one lie. I have met a queen. I have eaten a candle. I have never been on a bicycle.',
    ['The queen is the lie', 'She came to open the bridge. She sneezed on me. I haven’t washed that coat.', ['So you ate a candle?', 'It was a birthday, it was dark, and it looked like marzipan.']], ['The candle is the lie', 'I wish it were. Vanilla. Don’t be fooled by vanilla.', ['Then it’s the bicycle', 'I have ridden one every day of my life! You should have looked at my calves.']], ['The bicycle is the lie', 'Yes! What gave me away?', ['The clip on your trousers', 'Undone by my own ankle. Well played. {seed}'], ['Just a feeling', 'Trust those. They’re usually right about ankles.']]],
  // naming things
  ['What have you got there?', 'It’s a seedling. It came up through a crack by itself. It needs a name.',
    ['Hope', 'Bit much, for a weed. ...But look at it. All right. Hope.'], ['Kevin', 'KEVIN. Yes. Look at him. That’s a Kevin if ever I saw one.', ['Water him often', 'Twice a day, and I’ll tell him who named him.']], ['What do you want to call it?', 'After my father. He came up through a crack by himself, too.', ['What was his name?', 'Augustin. There. Now I have said it, it’s settled.']]],
  // someone practising a speech
  ['Who are you talking to?', 'Myself. I have to give a speech at a wedding. It’s terrible. Do you want to hear it?',
    ['From the top', '"Dear friends. Marriage is like a boat." And then I have nothing. I don’t know why a boat.', ['It needs two people rowing', 'Oh, that is GOOD. Slow down, I’m writing.', ['And one to bail water', 'Ha! That will get the grandmothers.']], ['Skip the boat', 'Just... say that I’m happy for them?', ['Yes. Only that', 'I could do that without the paper, even.']]], ['Just the ending', '"...and that’s why I forgive you for the soup." It makes sense if you know the middle.', ['Don’t change a word', 'You have heard one line, and you’re the best audience I have had.']]],
  // birdwatcher tip with a choice
  ['Shh? Why shh?', 'You’re standing in the good spot. If you stay still, things come. Do you want to know how to get close?',
    ['Yes, teach me', 'Slow feet. Hold Shift and sneak. And never look hungry.', ['What if they run?', 'Then throw down a few seeds, step back, and wait. They always forgive a snack.'], ['Do you use a camera?', 'Press C, my friend. Then zoom. The best photos are taken by people who didn’t move.']], ['I prefer to wave', 'Then you’ll know a great many tails.']],
  // shopkeeper with a rule
  ['Is the shop open?', 'It is, but you must answer the door question. What did you do kindly today?',
    ['Picked up some litter', 'In you go! Ah, there’s no shop. I just like asking. {seed}'], ['Nothing yet', 'Then the day is not over. Go and do one, and come back boasting.'], ['I said hello to you', 'And very nicely, too. That counts. It counts double before noon.']],
  // a duel of proverbs
  ['Any words of wisdom?', 'Slow water still gets to the sea. Your turn.',
    ['A small broom, a clean street', 'Oh, very good. "He who waits for the wind should bring a sandwich."', ['"A borrowed boat sails crooked"', 'I’m beaten. I’m going to say that one at dinner as if it were mine.'], ['Did you make that up?', 'Every one of them. You just say it slowly and look at the horizon.']], ['I don’t know any', 'Nobody does. Say two true things and put "but" in the middle.', ['Rain falls, but tea is warm', 'You’re a natural. That’s going on a cushion.']]],
  // someone about to leave
  ['Is that a suitcase?', 'It has been packed since spring. Every morning I decide, and every evening I water the plants.',
    ['What would make you stay?', 'If I heard frogs again. That’s all. Silly, for a grown person.', ['There are {left} to clear', 'Then I’ll stay for that many. After that, no promises.'], ['Not silly at all', 'No? ...Then I’ll unpack the socks. Only the socks.']], ['What would make you go?', 'If nobody asked me that question. So. There goes today.', ['Same time tomorrow?', 'Bring a biscuit. I’m easier to convince with a biscuit.']]],
  // wants a judge
  ['What are you two arguing about?', 'It’s just me. I argue both sides. Does soup count as a drink?',
    ['Yes', 'Then I have had eleven drinks today and I’m a disgrace.'], ['No', 'Then why do I drink it from a mug? Answer me that!', ['The mug is wrong', 'The MUG is wrong. Of course. We were blaming the soup all this time.'], ['Some foods wear a disguise', 'You frighten me a little. Go on your way.']], ['It depends on the lumps', 'The Lump Rule! Yes! Finally, somebody who has thought about it.']],
  // a treasure hint
  ['Is that a map?', 'My uncle drew it. "Ten steps from the oldest tree, face the sea, look down." I have dug up four gardens.',
    ['Which tree is the oldest?', 'That’s the trouble. They all say it’s them.', ['Ask the biggest one', 'The biggest one lied to me last time.']], ['What is buried there?', 'He never said. He only laughed. He was that kind of uncle.', ['Maybe the view is the treasure', '...I have looked down for thirty years. He told me to face the SEA. Oh, that old rascal.'], ['Maybe there’s nothing', 'Then he gave me thirty years of digging in the fresh air. I’ll take it.']]],
  // counting game
  ['How many what?', 'Sorry, I was counting. Windows with flowers in them. Yesterday it was twelve.',
    ['And today?', 'Nineteen! Someone on the hill has gone completely overboard.', ['Do you have any?', 'I’m the overboard one. I couldn’t wait for the others.']], ['I made you lose count', 'You did. Now I’ll have to look at all those flowers again. How awful.']],
  // someone who mishears
  ['Can you hear me?', 'A BEAR? WHERE?',
    ['No, HEAR me!', 'BEER? At this hour? Well, if you insist.', ['Never mind!', 'TREVOR BLIND? That’s terrible. He seemed fine on Tuesday.']], ['*point at your ear*', 'Oh! I have cotton wool in. *pop* The birds start at four. I asked for birds, and I got birds.', ['Shall I send them back?', 'Don’t you dare.']], ['*point behind them*', '*spins round* There’s no... You’re a wicked person. I like you.']],
  // apology practice
  ['You wanted to say something?', 'I threw a bottle in the stream once. Forty years ago. I have never told anyone. Was it you who found it?',
    ['It might have been', 'Green glass? A chip on the neck? ...I’m sorry. There. That was heavier than the bottle.', ['It’s gone now', 'So it is. Funny. I feel I could walk a bit faster.']], ['There were thousands', 'Mine was one of them. That’s how thousands works, I suppose.', ['And one is gone', 'One is gone. I’ll match you. I’ll go and find somebody else\'s.']]],
  // cooking disaster
  ['What is that smell?', 'Soup. I was following a recipe, and then I wasn’t. Taste it and be honest.',
    ['*taste it*', 'Well? Your eyebrows have gone up. Is that good?', ['It needs salt', 'It has had salt. It has had all of the salt.', ['Then it needs less', 'You can’t un-salt a soup! ...You add a potato? You clever thing.']], ['It is... brave', 'Brave! I shall put that on the menu. "Brave Soup."']], ['I just ate', 'You didn’t. You have the look of someone who saw the soup.', ['It moved', 'That was a bubble! ...I think that was a bubble.']]],
  // philosophical ferry
  ['Deep in thought?', 'If you clean a whole city, a piece at a time, on which piece does it become clean?',
    ['The last one', 'So the others did nothing? No, no. Try again.', ['The one you do today', 'Hm! Every day, that one. I could live with that answer.']], ['The first one', 'Ohh. Because that’s when somebody decided. You have been here before.'], ['Nobody knows', 'Then we should clean it all and check. That’s called science.']],
  // new neighbour with a list
  ['Settling in all right?', 'I have a list of things nobody tells you when you move here. Number one: the wind steals hats.',
    ['What is number two?', 'The bakery sells out by nine. Number three: never ask the fisher about "the big one".', ['I asked', 'How long ago? ...You have aged, friend. Sit down.'], ['Add one from me', 'Go on, I have a pencil.', ['People here wave back', 'They DO. That’s going to the top. Above the hats.']]], ['I lost a hat that way', 'Was it blue? There’s a very stylish heron by the water.']],
  // stage fright musician
  ['Play us something!', 'Me? No. No, no. I only play for the wall. The wall has never booed.',
    ['I’m very like a wall', '*plays eight quiet notes, then stops* ...That’s as far as I have written.', ['What comes next?', 'I was hoping you would hum it.', ['*hum something*', 'Again. Again! That’s it. That’s the ending. It was in YOU the whole time.']], ['Those eight were lovely', 'You think I should leave it there? A small song. Yes. The street is full of long ones.']], ['Maybe tomorrow', 'You said that kindly, so maybe actually tomorrow.']],
  // measuring
  ['Why the measuring tape?', 'I measure how wide the street is. It gets wider every time you clear a heap. Hold the other end?',
    ['*hold the end*', 'Further... further... Ha! Two whole steps more than last week. We could dance here.', ['Shall we?', '*one careful turn* There. My hip will complain, and I’ll not listen to it.'], ['I have two left feet', 'Then we would go in circles. That’s still dancing.']], ['Is that useful?', 'Not at all. I was a surveyor. I did useful for forty years. This one is for me.']],
  // seeds collector
  ['What is in your pockets?', 'Seeds! I drop one everywhere I have been happy. You should see the path to my sister\'s house.',
    ['Can I try?', 'Here. Don’t plan it. Wait until you smile, and then let go. {seed}'], ['Does anything grow?', 'Mostly dandelions. So people know I was happy, but not very precise.', ['I like dandelions', 'Of course you do. You’re the right sort. {seed}']]],
  // ghost story
  ['Is that house haunted?', 'By a very polite ghost. It knocks before it comes through the wall.',
    ['What does it want?', 'Somebody to close the window upstairs. It gets a chill.', ['Have you closed it?', 'I went up, and it was already closed. With a little note: "Thank you anyway."'], ['Ghosts get cold?', 'You would too, in just a sheet.']], ['I don’t believe you', '*from somewhere, two soft knocks* ...That was my knee. I promise it was my knee.', ['Your knee is over here', 'Then shall we both walk that way? Quickly?']]],
]

/** The way in to each life story, in the same order as STORIES in lives.ts. */
export const LEADS = ['Are you from around here?', 'Did you ever do another job?', 'Do you have family here?', 'You have a lovely voice', 'Whose bowl is that on the step?', 'You look like you can stand cold', 'Did you always want this?', 'Were you ever rich?', 'Do you like films?', 'Did you ever marry?',
  'What is the oldest thing you own?', 'Those boots have seen some roads', 'Do you miss working?', 'Is there something you hid?', 'Do you ever go swimming?', 'Who were you talking to just now?', 'Been on any adventures?', 'Any special talents?', 'What were you like at school?', 'You could sell me anything',
  'Which town was your favourite?', 'You remind me of someone', 'You know this street well', 'Who taught you to cook?', 'Why no umbrella?', 'Why did you pick this place?', 'How do you know where water is?', 'Was that a violin I heard?', 'Your clock is fast', 'Had an exciting life?',
  'Why the whistle round your neck?', 'What are you reading?', 'What is with all the bird food?', 'Does it ever snow here?', 'Have you travelled much?', 'Whose empty chair is that?']
export const KID_LEADS = ['Do you like boats?', 'Where do you live?', 'Are you brave?', 'Have you got friends here?', 'What happened to your arm?', 'Nice rock! Where is it from?', 'Are you famous?', 'Are you sleepy?', 'You’re very quiet', 'What do you collect?', 'Have you got a pet?', 'What is that green thing?']

export const KID_SCENES: Scene[] = [
  ['Want to play a game?', 'Rock, paper, scissors! I ALWAYS win. Ready? One, two...',
    ['Rock', 'PAPER! I win! I told you! I win so much it’s boring!', ['Best of three?', 'No. I’m retiring. As a champion.']], ['Paper', 'ROCK! ...Wait. That means... Paper is a SILLY rule.', ['Good game', 'Okay. You’re the second best in the world. {seed}']], ['Scissors', 'Scissors too! We’re the same person!', ['Again!', 'SCISSORS! Me too! Stop being me!']]],
  ['What is that noise?', 'I’m being an animal. Guess which one! *snff snff* *hop*',
    ['A rabbit', 'YES! Did you see my ears? I was doing ears.', ['Do another!', '*stands very still on one leg* ...', ['A heron!', 'How are you SO good at this?'], ['Are you all right?', 'I’m a HERON. Herons are fine.']]], ['A frog', 'Frogs don’t SNIFF. Everybody knows that.', ['A rabbit, then', 'Finally! It was so obvious.']], ['A tired horse', 'That’s the worst guess I have ever heard. I love it. I’m going to be that now.']],
  ['Why are you on one leg?', 'The floor is lava. You’re standing in it. You have been dead the whole time.',
    ['Oh no!', 'Quick! That stone is safe! Jump!', ['*jump*', 'You made it! You only burned a bit.'], ['I like lava', 'Nobody LIKES lava. ...Are you a dragon?', ['Yes', 'I KNEW there was one.']]], ['Save yourself!', 'I’ll tell everyone you were brave. Mostly brave.']],
  ['What is your question?', 'I have got a list. First: do fish know they’re wet?',
    ['No', 'So what if nobody has TOLD them? Should we tell them?', ['Yes, gently', 'I’ll put it in a letter. In a bottle. ...No. No bottles. On a LEAF.']], ['Yes', 'Then why do they never dry off? THINK about it.'], ['What do you think?', 'I think they think WE are weird. For being so dry.', ['They might be right', 'I’m going to go and get a bit wet. To be fair to them.']]],
  ['Is that a shop?', 'It’s a leaf shop. This leaf is one hundred. This leaf is free, but it’s sad.',
    ['I’ll take the sad one', 'You CHOSE it? *whispers to the leaf* You’re going home. {seed}'], ['One hundred what?', 'One hundred jumps. You have to do them now.', ['*jump once*', 'Ninety-nine more. I’ll wait. ...Okay, it’s on sale. It’s one.']], ['Just looking', 'That’s okay. Please don’t touch the worm. He works here.']],
  ['Are you in trouble?', 'I drew on the wall. But it was a REALLY good whale. Should I tell Mum?',
    ['Tell her', 'What if she is cross?', ['Say sorry, then show her', 'Sorry FIRST. Then whale. Okay. I’m going to be so honest.'], ['Bring a sponge', 'But then the whale... okay. A photo first. THEN a sponge.']], ['Is it really good?', 'It has eyelashes.', ['Then she has to see it', 'Yeah! She will be cross and AMAZED.']]],
  ['Can you do a trick?', 'I can burp the alphabet. Up to F. Mum says not in front of people.',
    ['Then you had better not', 'You’re the first grown-up who listens to my mum. She will be so happy.'], ['What happens at G?', 'Nobody knows. It’s dangerous.', ['Science needs you', 'One day. When I have had enough lemonade.']], ['I can go up to H', '...Teach me. TEACH me.', ['It takes years', 'I have got years! I’m only seven!']]],
  ['Shh, are we hiding?', 'Yes! Get down! They’re looking for me. I have been here since breakfast.',
    ['Who is looking?', 'Everyone! ...I think everyone. Do you think they stopped?', ['Let’s go and check', 'If they went home I win. If they didn’t, I ALSO win.'], ['They miss you, I bet', 'Yeah. Okay. I’ll let them find me. But only a foot.']], ['I’ll not tell', 'Good. If they ask, I’m a bush.', ['A nice bush', '*rustles proudly*']]],
  ['Do you have a joke?', 'What do you call a fish with no eyes?',
    ['I don’t know', 'A fsh! Get it? Because there’s no I! It took me a week to get it.', ['Ha! Another one!', 'Why did the crab not share? Because he was SHELLfish. I have got forty of these.']], ['A fsh', 'You KNEW it. Did you hear it from my cousin?', ['Everybody knows it', 'Then I need new ones. This is an emergency.']]],
  ['Would you rather what?', 'Would you rather have hands for feet, or feet for hands?',
    ['Hands for feet', 'You could do FOUR high fives. Good choice. Mine too.'], ['Feet for hands', 'But how would you eat spaghetti?!', ['With my face', 'That’s how I do it already!'], ['Somebody helps me', 'Aww. I’d help you. If you did my shoes. All four.']], ['Neither', 'You HAVE to choose. It’s the law of the game.', ['Hands, then', 'Phew. You nearly broke the game.']]],
  ['What are you building?', 'A hotel. For beetles. It has got a pool, but it’s a bottle top. Do they need a door?',
    ['A big door', 'Yes! For beetles with luggage.'], ['Two doors', 'One for in and one for out! You think like a beetle.', ['Thank you', 'It’s the best thing I say to anyone. {seed}']], ['Can I stay there?', '*looks at you* *looks at the hotel* ...You can have the pool.']],
  ['Why the serious face?', 'I’m guarding this puddle. There’s a sky in it.',
    ['So there is', 'If you step in it, the sky breaks. But then it comes back. I checked.', ['Shall we break it?', 'Together. Big feet. One, two... SPLASH! ...Look, it’s coming back!']], ['Is it heavy, guarding?', 'A bit. I have to be here until the sun drinks it.', ['You’re doing well', 'I know. Tell the others I was still here.']]],
]

/** Things people ask of you. `n` is how much of it, and `pay` how many seeds they give you for it. */
export type Favour = { who: 'adult' | 'kid'; what: 'litter' | 'photo' | 'plant'; n: number; pay: number; ask: string; yes: string; no: string; fine: string; wait: string; done: string; thanks: string }
export const FAVOURS: Favour[] = [
  { who: 'adult', what: 'litter', n: 12, pay: 4, ask: 'My sister visits on Sunday, and she counts everything. Could you pick up twelve little bits of trash before then?', yes: 'Twelve. She will hate it', no: 'Sundays are busy', fine: 'Then I’ll tell her it’s art.', wait: 'She is already packing! {k} more bits, please.', done: 'Not one wrapper on the step! She will have to complain about my hair instead. {seed}', thanks: 'Leave the hair to her' },
  { who: 'adult', what: 'photo', n: 1, pay: 3, ask: 'My eyes are not what they were. Would you take a photo of an animal for me? Any animal. I just want to know they’re really back.', yes: 'I’ll bring you a good one', no: 'I’m no photographer', fine: 'Nor was my husband. All our holidays are thumbs.', wait: 'Any luck with that photo? I have cleared a space on the wall.', done: 'Oh. Oh, look at that face. It’s really here. I’m going to need a bigger wall. {seed}', thanks: 'It looks right at home' },
  { who: 'adult', what: 'plant', n: 2, pay: 4, ask: 'I used to know this street by its smell. Would you plant two things? Anywhere. I’ll find them with my nose.', yes: 'Two things. No hints', no: 'My hands are full', fine: 'Then I’ll go on sniffing at the bakery.', wait: '*sniffs* Not yet. {k} still to go, by my nose.', done: '*long breath in* Found them. Don’t tell me where. I want to walk there with my eyes shut. {seed}', thanks: 'Mind the lamp post' },
  { who: 'adult', what: 'litter', n: 20, pay: 6, ask: 'A bet! I told the whole café that nobody could pick up twenty bits of trash in one go. Prove me wrong?', yes: 'You’re going to lose', no: 'I don’t gamble', fine: 'Wise. I do, and look at my shoes.', wait: 'The café is watching, you know. {k} to go!', done: 'Twenty! I have never been so happy to lose. The whole café is on its feet! {seed}', thanks: 'Double or nothing?' },
  { who: 'adult', what: 'plant', n: 3, pay: 5, ask: 'The bees have moved in on my roof, and they have nowhere to eat. Could you plant three things for them?', yes: 'A table for the bees, then', no: 'Bees make me nervous', fine: 'They say the same about you, but they’re polite about it.', wait: 'They keep looking at me. {k} more, for the bees!', done: 'They did the dance! The good dance! I don’t know what it means, but there’s a lot of bottom in it. {seed}', thanks: 'Give them my best' },
  { who: 'adult', what: 'photo', n: 3, pay: 5, ask: 'I’m making a calendar and I have three empty months. Could you take three photos of animals?', yes: 'Which months?', no: 'Use the same one three times', fine: 'You joke, but that was last year\'s calendar.', wait: 'February is still bare! {k} more photos.', done: 'Look at them! This one is June. This one is SO June. Nobody will know what day it is, only that it’s lovely. {seed}', thanks: 'Save me a copy' },
  { who: 'adult', what: 'litter', n: 8, pay: 3, ask: 'I dropped my shopping list by my own door and couldn’t find it among the wrappers. Eight bits fewer would help an old fool.', yes: 'You’re no fool', no: 'Try writing on your hand', fine: 'I did. Then I washed it. That was on the list.', wait: 'I still haven’t found it. {k} more bits, I should think.', done: 'I found it! It says "Say thank you." ...I must have written that for you. {seed}', thanks: 'And the milk?' },
  { who: 'kid', what: 'litter', n: 10, pay: 4, ask: 'We need a football pitch but it’s all crunchy. If you pick up ten bits you can be on MY team.', yes: 'What position?', no: 'I have a bad knee', fine: 'You can be the coach. Coaches just shout.', wait: 'It’s still crunchy! {k} more!', done: 'It is NOT crunchy! You’re on the team! You’re in goal! You’re also the goal! {seed}', thanks: 'I’ll wear my best shoes' },
  { who: 'kid', what: 'photo', n: 2, pay: 4, ask: 'Nobody believes me about the animals. I need PROOF. Can you take two photos of some?', yes: 'Detective, you have a deal', no: 'I believe you', fine: 'That’s nice. But you’re not my cousin.', wait: 'My cousin is STILL laughing. {k} more proof!', done: 'PROOF! Ha! HA! I’m going to go and be right at somebody. {seed}', thanks: 'Case closed' },
  { who: 'kid', what: 'plant', n: 1, pay: 2, ask: 'I’m too small to dig. Can you plant one thing, and I’ll be in charge of growing it?', yes: 'You’re the boss of it', no: 'You look big enough', fine: 'I AM big. The spade is just bigger.', wait: 'I’m ready to be in charge! Is it planted yet?', done: 'I already told it a story! It leaned in! It LEANED! {seed}', thanks: 'Read it the long one next' },
]

/** One question for every job. */
export const JOB_ASK: Record<string, string> = {
  baker: 'What time do you get up?', fisher: 'Catch anything today?', gardener: 'What should I plant?', teacher: 'How is the class?', 'boat builder': 'Will she float?', 'postal worker': 'Any interesting letters?', beekeeper: 'Do they ever sting you?', potter: 'Is that clay on your nose?', bookseller: 'What should I read?', nurse: 'Long shift?',
  painter: 'What are you painting?', 'clock mender': 'What is the right time?', cook: 'What is for lunch?', tailor: 'Is my collar straight?', 'bird watcher': 'Seen anything rare?', 'lighthouse keeper': 'Is it lonely up there?', carpenter: 'What are you making?', 'music teacher': 'Can anyone learn to sing?', florist: 'Which flower am I?', 'ferry pilot': 'Is the sea calm today?',
  'shell collector': 'Found any good shells?', 'kite flyer': 'How high does it go?', 'tree climber': 'What can you see up there?', 'frog finder': 'Where do frogs hide?', 'puddle jumper': 'What makes a good puddle?', 'bug expert': 'What is the best bug?', 'future vet': 'Who was your first patient?', 'map maker': 'Am I on your map?', skateboarder: 'Know any tricks?', 'football captain': 'Who is winning?',
}
export const PHRASES = {
  secret: ['Go on, teach me', 'There’s a trick to it, then?', 'I never thought of that', 'What do most people get wrong?', 'And the hard part?', 'Who showed you that?', 'Say more', 'Is that hard to learn?'],
  dream: ['What would you do with a free year?', 'What do you still want to do?', 'What is on your wish list?', 'What are you looking forward to?', 'Where do you go in your head?', 'What would you wish for?'],
  more: ['How far have you got?', 'Do it!', 'What is stopping you?', 'I’d come and see that', 'Since when?', 'Have you told anyone?'],
  why: ['Go on, convince me', 'What makes you say so?', 'Since when?', 'That’s a strong opinion', 'Tell me how you got there', 'Really?', 'What happened?', 'Explain that one'],
  yes: ['You have a point', 'I feel the same', 'Well said', 'I was hoping you would say that', 'Put that on a sign', 'Hear, hear', 'That’s just how it is', 'My thoughts exactly'],
  no: ['I’m not so sure', 'I see it differently', 'Oh, come on', 'Not in my experience', 'You nearly had me', 'Half of that’s true', 'I’d argue with you all day', 'Hmm, no'],
  end: ['And then?', 'Is that the whole story?', 'How does it end?', 'There’s more, isn’t there?', 'What about now?', 'You’re leaving something out', 'And today?'],
  bye: ['I have to go', 'See you around', 'Bye for now', 'Look after yourself', 'Until next time', 'I’ll leave you to it', 'Mind how you go', 'My feet are getting itchy', 'Back to it, then', 'Good luck with everything', 'I should keep moving', 'Say hello to the sea for me', 'You take care', 'Off I go', 'We will talk again', 'The street is calling', 'Enjoy the day', 'So long', 'Stay out of trouble', 'I’ll let you get on', '*wave*', 'Right, onwards', 'I should stretch my legs', 'Duty calls', 'I am off, then', 'Keep an eye on things', 'Good day to you', 'Catch you later', 'Till we meet again'],
  thanks: ['I’ll remember that', 'You made my day', 'I’m glad I stopped', 'You’re good company', 'That was worth the walk', 'I needed that', 'What a chat', 'You should write that down', 'I like the way you think', 'I’ll be thinking about that'],
}

/** The first time you meet: what they say, and two things to say back. Any of these fits a city in any state. */
export type Meeting = [text: string, a: [string, string], b: [string, string]]
export const MEETINGS: Meeting[] = [
  ["{name}. {job}. And you’re the one with the bag.", ['And the grabber', 'And the grabber! Forgive me. It’s a very fine grabber.'], ['Is it that obvious?', 'A bit. You also smell faintly of old bottles.']],
  ["Oh, good, a person. I'm {name}. I have been talking to a lamp post.", ['What did it say?', 'Very little. But it lit up at the end.'], ['Go on, talk to me', 'Now I have forgotten everything I wanted to say. Typical.']],
  ["Stop! ...Sorry. There was a beetle. It has passed. I'm {name}, the {job}.", ['You saved it', 'That’s the third today. They have no idea how to cross.'], ['My foot thanks you', 'Your foot is welcome. The beetle didn’t even look back.']],
  ["You walk like somebody with something to do. I'm {name}.", ['I’m in no hurry', 'Then you walk fast for somebody in no hurry. I like it.'], ['There’s a lot to do', 'There always is. Leave some for the afternoon.']],
  ["{name}, pleased to meet you. Don’t shake this hand, it has been in glue.", ['The other one, then', 'The other one was holding the glue. Let’s just nod.'], ['*shake it anyway*', 'Well. We’re friends now. For about twenty minutes, I should think.']],
  ["New face! I collect those. I'm {name}, a {job} most days.", ['And on the others?', 'On the others I’m in bed with a book and a biscuit.'], ['How many have you got?', 'Four hundred and six. Yours is a good one.']],
  ["I'm {name}. Before you ask: yes, this is my real hair.", ['I wasn’t going to ask', 'Everyone says that. With their eyebrows up here.'], ['It’s magnificent', 'It has its own opinions. Today we agree.']],
  ["Were you looking for me? I'm {name}. No? People usually are not. Hello anyway.", ['I’m now', 'Oh! Then I shall stand up straight.'], ['Just passing through', 'The best people do. And then they forget to leave.']],
  ["Ssh, listen. ...No, it has gone. I'm {name}, by the way.", ['What was it?', 'My own stomach, I now believe. Forget I said anything.'], ['*listen anyway*', 'Nobody ever does that. You’re all right, you are.']],
  ["Ah! You have met my favourite wall. I'm {name}. I lean on it.", ['Room for one more?', 'There’s always room on a wall. That’s the beauty of them.'], ['It’s a good wall', 'Warm until nine at night. You don’t get that from a fence.']],
  ["Name's {name}. I make a living as a {job}, and trouble as a hobby.", ['What sort of trouble?', 'Small. I move garden gnomes. Never far.'], ['Any today?', 'It’s early yet.']],
  ["You there! Tall or short, I can’t tell from here. I'm {name}.", ['I’m right here', 'So you are! I shall need new glasses, or a smaller street.'], ['Medium', 'Honest! Most people round up.']],
  ["{name}. I’m told I talk too much. By people who weren’t listening.", ['I’m listening', 'Well, now I’m nervous.'], ['Who told you?', 'My aunt. For three hours.']],
  ["Good day! Or is it? I'm {name}, and I haven’t looked up yet.", ['Look up', '...Ah. There’s a whole sky. How long has that been there?'], ['It’s what we make it', 'You sound like my calendar. I like my calendar.']],
  ["I'm {name}. I know who you are. The cat told me.", ['Which cat?', 'She asked me not to say. She has a name to protect.'], ['What did it say?', '"Decent. Could bring fish." From her, that’s a poem.']],
  ["Pardon me, is this yours? No? Then it’s mine. I'm {name}, {job} and finder of buttons.", ['It looks good on you', 'I’ll sew it on the outside, then. For show.'], ['Finders keepers', 'That’s the whole of the law, as far as buttons go.']],
  ["I'm {name}. I was just about to be somewhere else, but this is nicer.", ['Will they mind?', 'They will say so. And then they will give me cake.'], ['Glad you stayed', 'That was quick. It took my last friend two years to say that.']],
  ["Hold on, don’t tell me. You are... no. I have never seen you before. {name}.", ['We could pretend', 'Then how are the twins? Still in the circus? Marvellous.'], ['Nice to start fresh', 'Yes. No old stories. I can be witty from the beginning.']],
  ["{name}! That’s me, I’m not shouting at you. I’m the {job}.", ['*shout your own name*', 'HA! The whole street knows us now.'], ['Hello, {name}', 'Oh, you say it well. Most people squash the middle.']],
  ["You caught me sitting down. I was standing all morning, I promise. I'm {name}.", ['Your secret is safe', 'It’s not much of a secret. There’s a dent in the bench.'], ['Sitting is work, too', 'I want that sewn on a pillow.']],
  ["I don’t like strangers. I'm {name}. There, now we aren’t strangers.", ['That was fast', 'I have a lot of dislikes and not much time.'], ['Same here', 'Then let’s dislike some strangers together, some day.']],
  ["Do you smell toast? No? Good. I'm {name}, and I left nothing on, then.", ['Are you sure?', '...I was. I WAS sure.'], ['Now I want toast', 'It’s the most catching thing there is.']],
  ["A {job}, they said. Steady work, they said. I'm {name}. Never believe them.", ['Is it not steady?', 'It wobbles. So do I. We get along.'], ['Who are "they"?', 'I have been trying to find them for years.']],
  ["Mind the paint! ...There’s no paint. I just like to see people jump. {name}.", ['You got me', 'Both feet off the ground! Lovely height.'], ['I didn’t jump', 'You did on the inside.']],
  ["I'm {name}. If we have met, forgive me. If we haven’t, forgive me anyway.", ['Forgiven', 'So easily? I should have done something worse.'], ['For what?', 'Oh, it will come up. Give it time.']],
  ["You have leaves in your hair. It suits you. I'm {name}, the {job}.", ['I’ll leave them in', 'Do. You look like you’re about to flower.'], ['Whose leaves?', 'The big tree by the corner. It gives them to people it likes.']],
  ["*bows* {name}. I’m practising. Too low?", ['A bit lower', '*bows lower* I may need you to help me back up.'], ['It was perfect', 'It’s all in the ankle. Nobody ever says that about bowing.']],
  ["I'm {name}. Quick, say something surprising. My day is very flat.", ['Bananas are berries', 'They are NOT. ...Are they? Oh, today has a hill in it now!'], ['*bark like a dog*', 'Ha! That will do me until Thursday.']],
  ["{name}. You’ll forget it. Everyone does. It’s fine. I have a badge at home.", ['Not me, {name}', 'We shall see. I’m going to ask you next time.'], ['Wear the badge', 'It says somebody else\'s name on it. That’s a long story.']],
  ["I'm {name}, and I have been waiting for this exact cloud. Look. There.", ['It looks like a teapot', 'A TEAPOT. I had it down as a bishop. But you’re right.'], ['I missed it', 'There will be another. There’s always another. That’s why I like clouds.']],
  ["Lost, are you? Good. I'm {name}. It’s the only way to see this place.", ['A little lost', 'Turn left where it feels wrong. Works every time.'], ['I know the way', 'Then I’m sorry for you. You’ll miss the good bits.']],
  ["Come in, come in! ...We’re outside. Force of habit. {name}, {job}.", ['Lovely place', 'High ceilings. Bit draughty.'], ['Shall I shut the door?', 'Ha! Were you born in a street? ...I like you.']],
  ["I'm {name}. I bet you can’t guess what I had for breakfast.", ['Eggs', 'No. And now I wish I had.'], ['Soup', '...How? HOW? Who have you been talking to?']],
  ["Two things about me. One: {name}. Two: my feet hurt.", ['New shoes?', 'Old feet. I’m breaking them in.'], ['Which came first?', 'The name. But only by a year or two.']],
  ["Oh dear, I was singing, wasn’t I? I'm {name}. How much did you hear?", ['Only the high bit', 'Then you heard the worst of it. The rest is all downhill, in a good way.'], ['All of it', 'And you’re still here! I shall do a second verse some day.']],
  ["{name}, {job}, and undefeated at staring. Don’t even try.", ['*stare*', '...You blinked. No, I blinked. No, it was the wind.'], ['I give up', 'Wise. The last one still can’t look at a spoon.']],
]
export const KID_MEETINGS: Meeting[] = [
  ["I'm {name}. How old are you? Are you a hundred?", ['Nearly', 'WOW. Did you know a dinosaur?'], ['How old are you?', 'Seven and FIVE sixths. The sixths are important.']],
  ["Are you a robot? Your arm goes *click*. I'm {name}.", ['Beep boop', 'I KNEW it! I’ll not tell. Beep.'], ['It’s a grabber', 'A grabber! Can it grab me? ...No, don’t. But can it?']],
  ["I'm {name} and this is my stick. He is called Stick.", ['Hello, Stick', '*in a deep voice* "Hello." That was him.'], ['Good name', 'He picked it himself.']],
  ["Don’t move. I'm {name}. There’s a bug on you. It’s a GOOD bug.", ['Can it stay?', 'You’re so nice. Most people go AAAH.'], ['Where?!', 'It heard you. It has gone. It was called Barbara.']],
  ["You’re in my way! ...Actually I wasn’t going anywhere. I'm {name}.", ['Where should we go?', 'Over there. No, there. No. Here is fine.'], ['Sorry!', 'It’s okay. It’s a big street. I was just being a traffic light.']],
  ["I lost a tooth! LOOK! I'm {name}! It was in an apple!", ['Where is it now?', 'I ate it. So I’ll be extra strong.'], ['Show me!', '*aaaah* You can put your whole tongue in it. I mean, I can.']],
  ["I'm {name}. My shoes light up. Watch. Watch. ...They used to.", ['Stamp harder', '*STAMP* THERE! Did you see? It was only one, but it was a good one.'], ['I believe you', 'Good. Because it was AMAZING.']],
  ["Guess how many sweets I have got in my mouth. I'm {name}.", ['One', '*holds up four fingers* Mmf.'], ['Too many', 'Dat ith wot Mum thaid.']],
  ["I'm {name}, a {job}. That’s my real job. I get paid in crisps.", ['Good pay', 'I asked for more, and I got a different flavour.'], ['Any jobs going?', 'You would have to start at the bottom. That means carrying my coat.']],
  ["Hi. I'm {name}. I was going to be shy, but you have got a nice bag.", ['It’s full of trash', 'That’s what makes it nice. It’s like a treasure bag, but bad.'], ['Shy is fine, too', '...Okay. *hides behind own hands* Hello.']],
  ["I'm {name}! I can hold my breath for a whole hour. Count!", ['One... two...', '*PAH!* ...Was that it? Was that an hour?'], ['Please keep breathing', 'That’s what my teacher said! Word for WORD.']],
  ["My name is {name} but today I’m called Captain. You have to say it.", ['Yes, Captain', 'At ease! ...I don’t know what that means, but you did it really well.'], ['Captain of what?', 'I haven’t got that far. Of you?']],
]
