// What the people of a city have to say. It depends on how far their city has healed, what you have done, and whether you have met.
import { ASK, DREAMS, KID_DREAMS, KID_NATURES, KID_STORIES, KID_TOPICS, MORE_NAMES, NATURES, STORIES, TOPICS, WORK, type Topic } from './lives.ts'

export type Place = { city: string; next: string | null; heal: number /* 0..1 */; cleared: number; left: number; litter: number /* bits you picked up here */; mode: 'idle' | 'focus' | 'paused' | 'break'; home: string[] /* animals that came back */ }
/** `then` works out what they answer once you have said it, so a talk can go anywhere. */
export type Line = { text: string; replies: { say: string; then: (() => Line) | null }[] }

const NAMES = ['Remy', 'Noor', 'Sasha', 'Ari', 'Kai', 'Marlow', 'Indra', 'Robin', 'Jun', 'Nico', 'Amari', 'Billie', 'Charlie', 'Dara', 'Ellis', 'Frankie', 'Gabi', 'Harper', 'Imani', 'Jules', 'Kiran', 'Lou', 'Mika', 'Nima', 'Ollie', 'Paz', 'Quinn', 'Rio', 'Sam', 'Toni', 'Uma', 'Vale', 'Wren', 'Yael', 'Zuri', 'Bo', 'Cleo', 'Dev', 'Emery', 'Lupe', 'Teo', ...MORE_NAMES]
const JOBS = ['baker', 'fisher', 'gardener', 'teacher', 'boat builder', 'postal worker', 'beekeeper', 'potter', 'bookseller', 'nurse', 'painter', 'clock mender', 'cook', 'tailor', 'bird watcher', 'lighthouse keeper', 'carpenter', 'music teacher', 'florist', 'ferry pilot']
const KID_JOBS = ['shell collector', 'kite flyer', 'tree climber', 'frog finder', 'puddle jumper', 'bug expert', 'future vet', 'map maker', 'skateboarder', 'football captain']

/** Steady shuffling: the same numbers always give the same answer. */
const mixed = (a: number, b: number) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0 }
const townOf = (city: string) => { let h = 7; for (const c of city) h = (h * 31 + c.charCodeAt(0)) % 100003; return h }
const KID_EVERY = 7, nth = (id: number, kid: boolean) => (kid ? Math.floor(id / KID_EVERY) : id - Math.floor((id + KID_EVERY - 4) / KID_EVERY)) // counting grown-ups and children apart
/** Everybody in a city has a name of their own, and nobody shares a life story until the stories run out. `id` is their number among the people of the city. */
export function who(id: number, kid: boolean, city: string): { name: string; job: string } {
  const h = townOf(city), n = nth(id, kid), jobs = kid ? KID_JOBS : JOBS
  return { name: NAMES[(id * 29 + h) % NAMES.length], job: jobs[(n * 7 + h) % jobs.length] }
}

/** A reply, what they answer, and perhaps one more exchange. */
type Reply = [say: string, answer?: string, more?: Reply[]]
type Opening = { from: number; to: number; who: 'adult' | 'kid'; first?: boolean; mode?: Place['mode']; text: string; replies: Reply[] }
const list: Opening[] = []
const add = (from: number, to: number, who: Opening['who'], text: string, replies: Reply[], more: Pick<Opening, 'first' | 'mode'> = {}) => { list.push({ from, to, who, text, replies, ...more }) }
const hello = { first: true }, BYE: Reply = ['See you around'], BACK: Reply = ['Back to work']

// ---- the first time you meet
add(0, 0.2, 'adult', "Oh! *cough* A visitor. I'm {name}, the {job}. Sorry about the smell.", [['I came to help', 'Help? Here? Then maybe {city} has a chance after all.'], ['What happened here?', 'We threw things away, and there was no "away". It all stayed.', [["We'll fix it", "I'd like to see that. I really would."]]]], hello)
add(0, 0.2, 'adult', "I'm {name}. I was the {job} here, back when people came outside.", [["They'll come back", 'You sound sure. I like that.'], ["That's sad", 'It is. But you are here, and that is new.']], hello)
add(0.15, 0.5, 'adult', "You're the one clearing the junk! I'm {name}, the {job}.", [["That's me", 'Then thank you. Really. Every quiet minute of yours shows.'], ["We're all helping", 'Ha! Modest, too. Welcome to {city}.']], hello)
add(0.4, 0.8, 'adult', "Hello there! {name}, {job}. Isn't {city} looking better?", [['Much better', 'I opened my windows this morning. First time in years.'], ['Not done yet', "No, but look how far it's come. Don't forget to look."]], hello)
add(0.75, 1, 'adult', 'Welcome! I am {name}, the {job}, and this is the finest city by the sea.', [['I believe it', 'You should. You made it so.'], ['Nice to meet you', 'And you. My door is open, and so is my window!']], hello)
add(0, 0.25, 'kid', "Hi. I'm {name}. I'm not allowed to play outside much. It's too yucky.", [["I'm cleaning it up", 'All of it? Even the really big bits?', [['Even those', 'Whoa. Okay. I want to watch.']]], ['Stay safe', "I will. I've got my good shoes on."]], hello)
add(0.2, 0.7, 'kid', "I'm {name}! I'm a {job}. Are you the cleaning person?", [['Yes, I am', 'I knew it! I told everybody it was you.'], ['Sort of', "You're famous here, you know. Sort of famous."]], hello)
add(0.65, 1, 'kid', "Hi hi hi! I'm {name}! Wanna see how fast I can run?", [['Show me!', "I'll do it later. I'm saving it for a race."], ['Maybe later', "Okay! I'll be even faster later."]], hello)

// ---- when it is still bad
add(0, 0.2, 'adult', '*cough* The air is thick today. You get used to it. You should not have to.', [["It'll clear", 'Say that again. I like how it sounds.'], ['Rest a little', 'Kind of you. I will sit down in a while.']])
add(0, 0.2, 'adult', "I can't remember the last time I heard a bird in {city}.", [["They'll return", "If they do, I'll cry. Don't tell anyone."], ['What did they sound like?', 'Like morning. That is all I can tell you. Like morning.']])
add(0, 0.2, 'adult', 'There are {left} heaps of junk left. I counted. I had nothing else to do.', [['One at a time', 'One at a time. Yes. That is how it got here, too.'], ["That's a lot", 'It is. But it is a number, and numbers go down.']])
add(0, 0.2, 'adult', 'My grandmother swam in this sea. I would not dip a toe in it now.', [['You will again', 'Then I had better find my swimsuit.'], ['It must hurt', 'It does. Some days I just look the other way.']])
add(0, 0.2, 'adult', 'People say one person cannot change anything. *cough* What do you say?', [["Let's find out", "Hm. That's the best answer I've heard all year."], ['Maybe not alone', 'Then let me carry something too. Tomorrow. My back, you know.']])
add(0, 0.2, 'adult', 'Mind your step. There is a fridge down that way. A whole fridge.', [['I saw it', 'Who throws a fridge in the street? Nobody ever says.'], ["I'll get to it", 'Bless you. It hums at night, I swear it does.']])
add(0, 0.2, 'adult', 'Everything looks brown to me lately. The sea, the sky, my soup.', [['Even your soup?', 'Well. The soup is lentil. That one is fair.'], ['Colour comes back', 'I hope I get to see blue again.']])
add(0, 0.25, 'adult', 'Did you know there were trees all along here? Shade the whole way to the sea.', [['Tell me more', 'Lovers cut their names in them. Mine is on one, somewhere.'], ["They'll grow", 'Trees are patient. I am trying to be.']])
add(0.02, 0.25, 'adult', "You've cleared {cleared} already? I thought the street looked wider.", [['Just getting going', 'Keep that up and I will have to buy a new coat for spring.'], ['Thanks for noticing', 'Of course I noticed. I notice everything. I am very nosy.']])
add(0, 0.25, 'adult', "I nearly moved away last week. Bags packed. Then I saw you.", [["I'm glad you stayed", 'I unpacked the kettle first. That means I am serious.'], ['Give it time', "I'll give it a season. For you."]])
add(0, 0.2, 'kid', "My ball went in the water and it came out a different colour.", [['Oh no!', "It's green now. I call it Pickle."], ["We'll clean the sea", 'Then can Pickle go swimming?']])
add(0, 0.2, 'kid', 'Mum says I can only breathe through my scarf. *cough* It tickles.', [['Not for long', 'Promise? Pinky promise?', [['Pinky promise', 'Okay. Now you have to.']]], ['Good idea', "It's got a hole in it, though. For my nose."]])
add(0, 0.2, 'kid', "Is it true there used to be rabbits here? Real ones?", [["It's true", 'What do they even do all day?', [['They hop', 'That is the best job ever.']]], ["They'll be back", "I'm going to save them a carrot. Half a carrot."]])
add(0, 0.25, 'kid', "I counted the junk but I ran out of numbers.", [["There's {left}", "That IS a number! Okay. I'll start again."], ['Good try', 'I got to a hundred and eleventy.']])
add(0, 0.25, 'kid', "What's under all the trash? Is there treasure?", [['There might be', "I bet it's grass. I'd be okay with grass."], ['Flowers, I think', 'Flowers are sort of treasure.']])

// ---- on the way
add(0.15, 0.45, 'adult', 'I saw a green leaf today. One! I stood there like a fool, smiling at it.', [['More will come', 'I went back twice to check that it was real.'], ["That's lovely", 'It is. You did that, you know.']])
add(0.15, 0.45, 'adult', 'The smell is going. I noticed because I smelled bread instead.', [['Lucky you', 'Lucky all of us. The bakery is thinking of opening early.'], ['Now I am hungry', 'Finish your focus first. Bread tastes better after.']])
add(0.2, 0.5, 'adult', '{cleared} pieces gone. My neighbour did not believe me, so I showed the number.', [['And now?', 'Now my neighbour is sweeping the steps. Miracles!'], ['Every one counts', 'That is what I said! Well. Nearly what I said.']])
add(0.2, 0.55, 'adult', "Somebody hummed on my street today. I'd forgotten that people hum.", [['Was it you?', '...Maybe it was me.'], ['What song?', 'No idea. I hummed along anyway.']])
add(0.25, 0.6, 'adult', 'The {animals} are back! I nearly dropped my shopping.', [['I saw them too!', "Don't they look at home? As if they'd never left."], ['They trust you', 'I think it is you they trust.']])
add(0.25, 0.6, 'adult', 'Some of us are thinking about a party when the last {left} are gone.', [['Will there be cake?', 'My friend, there will be three kinds of cake.', [["I'll hurry", "Don't hurry. Just don't stop."]]], ['Count me in', 'You are the guest of honour! It would be odd without you.']])
add(0.3, 0.6, 'adult', 'Half of me wants to look at how much is left. The other half looks at you.', [['Look how far we are', "You're right. I'll look at the {cleared} that are gone."], ['{left} to go', 'Said like it was nothing. I admire that.']])
add(0.2, 0.6, 'adult', 'When you sit down and focus, the wind changes here. Did you know that?', [["I didn't", 'We feel it on this side. It smells of rain and leaves.'], ['I hoped so', 'Well, now you have it from someone who lives here.']])
add(0.3, 0.65, 'adult', 'I planted tomatoes. In {city}! Last year I would have laughed at myself.', [['How are they?', 'Small. Green. Perfect. I say good night to them.'], ['Save me one', 'The first red one is yours.']])
add(0.3, 0.7, 'adult', "The children are out later every evening. I pretend to mind the noise.", [['Do you mind it?', 'Not one bit. Quiet streets are the sad ones.'], ['Sounds happy', 'It is. Very loud, and very happy.']])
add(0.35, 0.7, 'adult', "I found my old bicycle under a heap you cleared. It still rolls!", [['Take me for a ride', 'It has one brake, so only uphill.'], ["That's great", 'I have been to the sea and back twice since.']])
add(0.35, 0.7, 'adult', "Funny thing. I started tidying my own house after watching you.", [['How is it going?', 'I found the floor. It is wood! Who knew?'], ['It spreads', 'It does. My sister has started on her garage.']])
add(0.4, 0.7, 'adult', 'Look at the water. You can nearly see the bottom again.', [['Nearly!', 'My grandmother would have been in already, hat and all.'], ['Is that a fish?', 'Where? ...I think that was a shoe. A clean shoe, though.']])
add(0.15, 0.5, 'kid', "I saw a bug! A good one! Its bottom was shiny!", [['A beetle?', "I named it Gerald. It didn't mind."], ['Very cool', 'I KNOW.']])
add(0.2, 0.55, 'kid', "You did {cleared} pieces? With your own hands?", [['By focusing', "I can focus too. Watch. ...Okay, I'm done."], ['One by one', "That's how I eat peas."]])
add(0.25, 0.65, 'kid', 'I saw the {animals}! I saw them first! Before everybody!', [['No way!', 'Yes way! I was so quiet I forgot to breathe.'], ['Did you say hi?', "I waved. I think one of them nodded."]])
add(0.2, 0.6, 'kid', 'We made up a game. You have to jump over all the clean bits.', [['Is it hard?', "It's getting really hard. There's too much clean."], ['Can I play?', "You're the one who keeps wrecking it! But okay."]])
add(0.3, 0.7, 'kid', 'When there are only {left} left, can I do the very last one?', [['You can help', "YES. I'm going to practise lifting things."], ["Let's do it together", "Deal. I'll bring gloves. And a snack."]])
add(0.3, 0.7, 'kid', "My scarf is just a scarf now. I don't have to breathe through it!", [['Hooray!', 'I use it as a cape mostly.'], ['Deep breath', "*sniff* It smells like... outside!"]])
add(0.4, 0.75, 'kid', "I drew you! You've got really big arms because of the junk.", [['I love it', "I gave you a dog too. You don't have to keep it."], ['How big?', 'They go off the paper.']])

// ---- nearly there, and home
add(0.65, 0.96, 'adult', 'Only {left} left. I keep saying it out loud. Only {left}!', [['Nearly there', "I'm not ready. I'll cry in front of everyone."], ['Say it again', 'Only {left}! Oh, that feels good.']])
add(0.65, 0.96, 'adult', "I slept with the window open. I could hear the sea, and nothing else.", [['Sleep well?', 'Like a stone on a warm beach.'], ['Sounds perfect', 'It was. Thank you for the quiet.']])
add(0.65, 1, 'adult', 'A ship slowed down today, just so people could look at us.', [['Did you wave?', 'With both arms. I may have shouted, too.'], ['They should!', 'Let them look. {city} has earned it.']])
add(0.7, 1, 'adult', 'The {animals} walk about as if they own the place.', [['Maybe they do', 'Fair enough. They were here first.'], ['Do you mind?', 'Mind? I leave the gate open for them.']])
add(0.7, 1, 'adult', 'I sat in the shade today. Real shade, from a real tree.', [['How was it?', 'Dappled. I have waited years to use that word.'], ['You earned it', 'We both did. Sit down some time. There is room.']])
add(0.75, 1, 'adult', 'People from other cities ask how we did it. I tell them about you.', [['What do you say?', 'That someone sat down, focused, and did not give up.'], ['It was all of us', 'I tell them you would say that, too.']])
add(0.98, 1, 'adult', 'Not one heap left. I walked the whole city this morning, just to be sure.', [['And?', 'And I found a flower growing where the fridge used to be.'], ['We did it', 'We did. I keep having to sit down and smile.']])
add(0.98, 1, 'adult', "{cleared} minutes of your life are in these streets. I won't forget that.", [['Worth every one', 'I hoped you would say so.'], ['It went fast', 'Good work does. Rest now. You are home here.']])
add(0.98, 1, 'adult', 'I hear {next} is in a bad way. They could use someone like you.', [["I'm on my way", 'Go gently. And come back to see us!'], ['After a rest', 'Wise. The sea is right there. Put your feet in.']])
add(0.98, 1, 'adult', 'Do you hear that? No? Exactly. Just wind, waves and somebody laughing.', [['Beautiful', 'It is. I stop here every day to listen.'], ['Who is laughing?', 'No idea. That is the best part.']])
add(0.98, 1, 'adult', "I painted my door blue. Now that the sky's back, I wanted them to match.", [['Do they match?', 'Not at all. I love it.'], ['Nice touch', 'Next week, the shutters. I am unstoppable.']])
add(0.65, 0.96, 'kid', "There's hardly any junk left to climb on. It's okay. We have trees now.", [['Trees are better', "Way better. They don't wobble."], ['Climb carefully', 'I only go up to the scary bit.']])
add(0.7, 1, 'kid', "I put my feet in the sea and a tiny fish kissed my toe!", [['Aww!', 'I screamed. But a happy scream.'], ['Lucky you', "I'm going back tomorrow. It might miss me."]])
add(0.7, 1, 'kid', 'One of the {animals} looked right at me. We are best friends now.', [['Does it know?', "Not yet. I'm going to tell it."], ['What is its name?', "Sir Pancake. It's a noble name."]])
add(0.7, 1, 'kid', "I'm going to do your job when I'm big. I already have a bucket.", [["You'll be great", "I know. It's a really good bucket."], ['Start with your room', '...Did my mum tell you to say that?']])
add(0.98, 1, 'kid', "It's all done! I ran everywhere and there's NO junk! I checked behind things!", [['Good checking', 'I even looked under my bed. There was some there.'], ['We did it!', "High five! ...Okay, now a low one. Now a sneaky one."]])
add(0.98, 1, 'kid', 'Are you going to {next} now? Will you come back?', [['I will visit', "Okay. I'll look after it here. I'm in charge."], ['Not just yet', "Good! There's a race and you have to watch."]])
add(0.98, 1, 'kid', "My teacher says you're in our history lesson. You don't look that old.", [["I'm not!", "That's what a history person would say."], ['Thank you?', "You're welcome!"]])

// ---- about you: what you have picked up, and how the focusing goes
add(0, 0.7, 'adult', 'You picked up {litter} bits by hand? You could have walked past. You did not.', [['It adds up', 'It does. So do good people.'], ['Couldn\'t resist', 'Ha! Neither can I. My pockets are full of bottle tops.']])
add(0.5, 1, 'adult', '{litter} bits of litter, picked up by hand. The street thanks you, and so do I.', [['Happy to', 'That is what makes it nice. You really are.'], ['Any I missed?', 'If I find one, I will save it for you.']])
add(0, 1, 'kid', "I saw you pick up trash {litter} times. I'm keeping score.", [['Am I winning?', "You're winning. But only because I'm the judge."], ['Your turn!', 'I picked up a stick. Does a stick count?']])
add(0, 0.6, 'adult', "Shh, you're focusing, aren't you? I can tell. The dust is settling.", [BACK, ['Just a quick hello', 'Hello, then! Now off you go. We are rooting for you.']], { mode: 'focus' })
add(0.4, 1, 'adult', "You came to see us in the middle of your focus? I'm honoured. Now shoo!", [BACK, ['One more minute', 'One. I am counting, and I count quickly.']], { mode: 'focus' })
add(0, 1, 'kid', "Are you doing the focus thing RIGHT NOW? I'll whisper. *hi*", [['*hi*', '*good luck*'], BACK], { mode: 'focus' })
add(0, 1, 'adult', 'Taking a pause? Everyone needs one. {city} will wait for you.', [['Just a moment', 'Take two moments. They are free.'], ["I'll start again", 'There you go. That is the hardest part done.']], { mode: 'paused' })
add(0, 1, 'kid', 'Did you stop? Are you stuck? I get stuck on spelling.', [['A bit stuck', 'I do the easy word first. Then the others get jealous.'], ['Just pausing', "Okay! I'll guard your spot."]], { mode: 'paused' })
add(0, 1, 'adult', "On your break? Good. Stretch, drink some water. I'll wait.", [['Good idea', 'I have them now and then. Mostly then.'], ['Thank you', 'Thank you. We only get better when you come back rested.']], { mode: 'break' })
add(0, 1, 'kid', "It's break time! Quick, look at something far away! That's good for eyes.", [['I see the sea', "I see it too! We're so good at this."], ['Who told you that?', 'My eyes did.']], { mode: 'break' })
add(0, 1, 'adult', 'Back again? It is good to see a face I know.', [['How are you?', 'Better than yesterday. That is all I ask of a day.'], BYE])
add(0, 1, 'kid', "It's you again! I knew you'd come back. I told my shoe.", [['Your shoe?', "It's a good listener. It has a tongue, though."], BYE])

const fill = (text: string, seed: number, kid: boolean, p: Place, met: number) => {
  const { name, job } = who(seed, kid, p.city), animals = p.home.length ? p.home[mixed(seed, met + 40) % p.home.length].toLowerCase() : ''
  return text.replaceAll('{name}', name).replaceAll('{job}', job).replaceAll('{city}', p.city).replaceAll('{next}', p.next ?? '').replaceAll('{cleared}', `${p.cleared}`).replaceAll('{left}', `${p.left}`).replaceAll('{litter}', `${p.litter}`).replaceAll('{animals}', animals)
}
const words = (o: Opening) => o.text + JSON.stringify(o.replies)
/** Only what is true right now: no thanks for litter nobody picked up, no animals that are still away. */
const fits = (o: Opening, p: Place) => { const t = words(o); return p.heal >= o.from && p.heal <= o.to && (!o.mode || o.mode === p.mode) && (!t.includes('{left}') || p.left > 1) && (!t.includes('{cleared}') || p.cleared > 1) && (!t.includes('{litter}') || p.litter > 1) && (!t.includes('{next}') || !!p.next) && (!t.includes('{animals}') || p.home.length > 0) }

/** What each person said last, and what was heard lately from anybody, so nothing comes twice in a row. */
const last = new Map<string, { met: number; o: Opening }>(), heard: Opening[] = []
/** What each person has told you already, and at which meeting, so they pick up where you left off. */
const told = new Map<string, Map<string, number>>()
/** The last person who gave you a view on something, so you can bring it up with the next. */
const views = new Map<string, { view: number; name: string; key: string }>()

export function chat(id: number, kid: boolean, place: Place, met: number): Line {
  const key = `${place.city}|${id}`, before = last.get(key), mine = list.filter((o) => (o.who === 'kid') === kid && fits(o, place)), me = townOf(place.city) + id * 131
  let o = before?.met === met && mine.includes(before.o) ? before.o : undefined
  if (!o) {
    // strangers introduce themselves; if you are in the middle of something they usually mention that
    let some = mine.filter((o) => !!o.first === (met === 0) && o !== before?.o)
    const now = some.filter((o) => o.mode)
    if (now.length && mixed(me, met + 7) % 2) some = now
    if (!some.length) some = mine.filter((o) => o !== before?.o)
    const fresh = some.filter((o) => !heard.includes(o)), from = fresh.length ? fresh : some
    o = from[mixed(me, met + 100) % from.length]
    last.set(key, { met, o })
    heard.push(o); if (heard.length > 5) heard.shift()
  }
  const say = (t: string) => fill(t, id, kid, place, met), n = nth(id, kid), h = townOf(place.city), { name, job } = who(id, kid, place.city)
  const pick = <T,>(from: T[], salt: number) => from[mixed(me, salt + met * 31) % from.length]
  const nature = kid ? KID_NATURES[(n * 2 + h) % KID_NATURES.length] : NATURES[(n * 5 + h + Math.floor(n / 6)) % NATURES.length], story = kid ? KID_STORIES[(n * 5 + h) % KID_STORIES.length] : STORIES[(n * 13 + h) % STORIES.length]
  const dream = (kid ? KID_DREAMS : DREAMS)[(n * 5 + h) % (kid ? KID_DREAMS : DREAMS).length], topics = kid ? KID_TOPICS : TOPICS
  const known = told.get(key) ?? new Map<string, number>(); told.set(key, known)
  const patience = nature.long[0] + (mixed(me, met + 900) % (nature.long[1] - nature.long[0] + 1))

  type Choice = Line['replies'][number]
  const line = (text: string, replies: Choice[]): Line => ({ text: say(text), replies })
  const goodbye = (salt: number): Choice => ({ say: pick(ASK.bye, salt), then: null })
  /** Where the talk can go from here. `left` is how many more things they have time for, and `done` is what has come up already. */
  function next(left: number, done: string[], most = 4): Choice[] {
    const at = done.length * 17
    if (left <= 0) return [{ say: pick(ASK.nice, at), then: () => line(pick(nature.bye, at + 1), [goodbye(at + 2)]) }, { say: 'One more question?', then: () => line(pick(nature.last, at + 3), [goodbye(at + 4)]) }, goodbye(at + 2)]
    const old = (k: string) => (known.get(k) ?? met) < met, open = ['story', 'work', 'dream', 'how', ...topics.map((_, i) => `t${i}`)].filter((k) => !done.includes(k) && !old(k))
    // their story early on, and never more than two questions about what they think
    const rank = (k: string) => (mixed(me, at + 50 + [...k].reduce((s, c) => s * 7 + c.charCodeAt(0), 0)) % 1000) - (k === 'story' ? 550 : 0)
    let asked = 0
    const some = open.sort((a, b) => rank(a) - rank(b)).filter((k) => k[0] !== 't' || asked++ < 2).slice(0, most)
    return [...some.map((k) => about(k, left - 1, [...done, k])), goodbye(at + 2)]
  }
  function about(k: string, left: number, done: string[]): Choice {
    const at = done.length * 17 + 5, on = (say: string, then: () => Line): Choice => ({ say, then: () => { known.set(k, met); return then() } })
    if (k === 'how') return on(pick(ASK.how, at), () => line(pick(nature.how, at), next(left, done)))
    if (k === 'work') return on(pick(ASK.work, at), () => line(WORK[job][0], [{ say: pick(ASK.secret, at), then: () => line(WORK[job][1], next(left, done)) }, ...next(left, done, 2)]))
    if (k === 'dream') return on(pick(ASK.dream, at), () => line(dream[0], [{ say: pick(ASK.more, at), then: () => line(dream[1], next(left, done)) }, ...next(left, done, 2)]))
    if (k === 'story') {
      const [open, a, b, end] = story, after = (): Choice[] => (end ? [{ say: pick(ASK.end, at), then: () => line(end, next(left, done)) }, ...next(left, done, 2)] : next(left, done))
      return on(pick(kid ? ASK.story.slice(0, 2) : ASK.story, at), () => line(open, [a, b].map(([ask, answer]) => ({ say: ask, then: () => line(answer, after()) }))))
    }
    const topic: Topic = topics[Number(k.slice(1))], v = mixed(me, 300 + Number(k.slice(1))) % topic.views.length, [view, why] = topic.views[v], id2 = `${kid}${k}`
    return on(topic.ask, () => {
      const was = views.get(id2), other = was && was.view !== v && was.key !== key ? was.name : null
      if (!was || was.key !== key) views.set(id2, other || !was ? { view: v, name, key } : was)
      const answer = (from: string[], salt: number) => () => line(pick(from, at + salt).replaceAll('{other}', other ?? ''), next(left, done))
      return line(view, [
        { say: pick(ASK.why, at), then: () => line(why, [{ say: pick(ASK.yes, at), then: answer(nature.yes, 1) }, { say: pick(ASK.no, at), then: answer(nature.no, 2) }, ...next(left, done, 1)]) },
        { say: pick(ASK.yes, at + 3), then: answer(nature.yes, 1) }, { say: pick(ASK.no, at + 3), then: answer(nature.no, 2) },
        ...(other ? [{ say: `${other} sees it differently`, then: answer(nature.other, 4) }] : []), goodbye(at)])
    })
  }
  const busy = o.mode === 'focus'
  const replies = (r: Reply[], top = false): Choice[] => {
    const own: Choice[] = r.map(([s, answer, more]) => ({ say: say(s), then: answer ? () => line(answer, more ? replies(more) : next(busy ? 1 : patience, [])) : null }))
    return top && !busy ? [...own, ...next(patience, [], 2).slice(0, -1)] : own // or go straight to what you want to know
  }
  return line(o.text, replies(o.replies, true))
}

/** How somebody holds themselves while they say this. The numbers are the gestures in people.ts. */
export type Feel = 'think' | 'hips' | 'shrug' | 'heart' | 'point' | 'laugh' | 'cross' | 'clap' | 'talk'
export function feelOf(text: string): Feel {
  if (/\bHa!|High five|Hooray|Wonderful|YES|KNEW/.test(text)) return /YES|Hooray|High five/.test(text) ? 'clap' : 'laugh'
  if (/^(Hmph|Wrong|Right\.|Fine\.)/.test(text)) return 'cross'
  if (/^(Hm|Mm|Perhaps|Maybe|Interesting|Honestly)|^\.\.\./.test(text)) return 'think'
  if (/nobody|Who knew|No idea|don't know|Why choose|either\b|who knows/i.test(text)) return 'shrug'
  if (/over there|that way|up there|Look at|Look for|two streets|across the/i.test(text)) return 'point'
  if (/thank|love|miss(ed)? |mother|grand|heart|cry|sorry|kind/i.test(text)) return 'heart'
  if (/^(Well|Good|I trust|I need|I fixed)/.test(text)) return 'hips'
  return 'talk'
}
