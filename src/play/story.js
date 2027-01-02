// The stories, as plain data. Change any line here; nothing else needs to change.
// Speakers: me and fr are the two best friends (whoever you play is me), then ritu, mini, ujjwal, sudip, and dl, a delivery rider.
// {me} and {fr} become names; {he} {him} {his} {He} follow the friend.
// Keep it a conversation: short, everyday words, and both people talk.
// An answer may carry a third word; a later { by: {...} } step then plays the steps kept under that word.
// Steps: phone / say (lines, or ask with answers), take a cycle, go somewhere, collect things, play a game, race, photo, lead a rider, follow, show,
// seat (the friend gets on behind you), tour (ride past places, talking), sit (both sit down on a bench and talk), tally (did your team win enough games).
export const TITLE = 'One Last Week';
export const BLURB = 'Your best friend leaves on Sunday for six months. Plan a surprise party in one week.';

export const STORY = [
  { id: 's1', min: 2, t: 'Good news', at: 'maingate', who: null, foot: true, pts: 100, d: 'You are back on campus, and {fr} has some news.', steps: [
    { phone: [['fr', 'Hi {me}! Are you back on campus?'], ['me', 'Yes, just now. Where are you?'], ['fr', 'At the shopping centre. At our table, near the fountain.'], ['me', 'Great! I will take a cycle and come.'], ['fr', 'Come soon. I have some news!']] },
    { take: 1, l: 'Take a cycle from the stand' },
    { go: 'fountain', npc: 'fr', l: 'Meet {fr} at the fountain' },
    { say: [['fr', 'You came! I missed you, yaar.'], ['me', 'I missed you too. So, what is the news?'], ['fr', 'I got the internship! Six months in Bengaluru.'], ['me', 'Wow! I am so happy for you. When do you go?'], ['fr', 'This Sunday.'], ['me', 'So soon? Then we have only one week.'], ['fr', 'Yes. Let us make it a really good week. Promise?', [['Promise!', 'Good! First, let us finish this chai.'], ['Yes, if you promise to come back.', 'Of course I will. Same table, same chai.']]]] } ] },

  { id: 's2', min: 3, t: 'The forgotten file', at: 'fountain', who: 'fr', pts: 150, d: '{fr} needs a project file, and the review starts soon.', steps: [
    { say: [['fr', 'I need your help. My project review starts soon, and my file is with Mini.'], ['me', 'Do not worry. Where is Mini?'], ['fr', 'At the Gargi gate. I will go to VLTC and wait for you there.'], ['me', 'Okay. You go, I will bring the file.'], ['fr', 'Thank you! Please hurry.']] },
    { go: 'gargi', npc: 'mini', time: 1.8, l: 'Get the file from Mini at the Gargi gate' },
    { say: [['mini', 'Hi! Here is the file. Is {fr} very tense?'], ['me', 'A little bit. Thank you for keeping it safe.'], ['mini', 'Anytime. Now go, the review is starting!'], ['me', 'Going! See you later.']] },
    { go: 'vltc', npc: 'fr', time: 1.8, l: 'Take the file to {fr} at VLTC' },
    { say: [['fr', 'You brought it! Thank you so much.'], ['me', 'Of course. Now take a deep breath.'], ['fr', 'I am so nervous.'], ['me', 'You worked hard on this. You will do great.'], ['fr', 'Okay. Wish me luck!'], ['me', 'All the best!']] },
    { phone: [['mini', 'Hi, can you talk? Is {fr} near you?'], ['me', 'No, {he} is in the review. What happened?'], ['mini', 'I want to give {him} a surprise party on Saturday, at the Open Air Theatre.'], ['me', 'That is a lovely idea! How can I help?'], ['mini', 'Everyone wrote {him} a letter. Sudip has them. Can you meet him at the library?'], ['me', 'Going now. I will not tell {fr}!']] } ] },

  { id: 's3', min: 5, t: 'Eight letters', at: 'library', who: 'sudip', pts: 150, d: 'Sudip opened a window, and the letters flew away.', steps: [
    { say: [['sudip', 'Oh no. I made a big mistake.'], ['me', 'What happened, Sudip?'], ['sudip', 'I opened the window, and all the letters flew away!'], ['me', 'It is okay. How many are there?'], ['sudip', 'Eight. They are on the lawn. Please get them before the wind takes them.'], ['me', 'Wait here. I will bring them all.']] },
    { collect: 'page', n: 8, area: 'lawn', time: 150, l: 'Pick up the letters on the lawn' },
    { go: 'library', npc: 'sudip', l: 'Take the letters back to Sudip' },
    { say: [['sudip', 'You found all eight! Thank you, thank you.'], ['me', 'No problem. Now close that window!'], ['sudip', 'I already did. You did not read them, right?', [['No, I did not.', 'Good. Yours is the longest one. {fr} will love it.'], ['Only my own.', 'That is fine. It is a very sweet letter.']]]] } ] },

  { id: 's4', min: 6, t: 'One game with Ritu', at: 'tennis', who: 'ritu', pts: 150, d: 'Ritu can bring the speaker. First, a tennis match.', steps: [
    { say: [['ritu', 'Hi! Mini told me you need the big speaker for the party.'], ['me', 'Yes, on Saturday. Can you bring it?'], ['ritu', 'I can. But first, play one game with me!'], ['me', 'You always win, Ritu.'], ['ritu', 'Not always! If you win, I will carry the speaker. If I win, you will carry it.'], ['me', 'Deal. Let us play!']] },
    { game: 'tennis', foe: 'ritu', l: 'Play Ritu at tennis' },
    { say: { win: [['ritu', 'You played so well today!'], ['me', 'Thank you! That was fun.'], ['ritu', 'A deal is a deal. I will bring the speaker.'], ['me', 'You are the best.']], lose: [['ritu', 'I won! But that was a close game.'], ['me', 'You are too good. Okay, I will carry the speaker.'], ['ritu', 'It is heavy. Come, we will carry it together.'], ['me', 'Thank you, Ritu!']] } } ] },

  { id: 's5', min: 9, t: 'Four lamps', at: 'theatre', who: 'mini', pts: 200, d: 'The party needs lights. Four friends have one lamp each.', steps: [
    { say: [['mini', 'The letters are ready, and the speaker is ready. Now we need lights.'], ['me', 'Do we have any lamps?'], ['mini', 'Yes, four. At the workshop, the canteen, VLTC and Spice Square.'], ['me', 'I will take my cycle and bring all four.'], ['mini', 'Thank you! I will put up the decorations.']] },
    { collect: 'lamp', spots: ['workshop', 'canteen', 'vltc', 'spice'], l: 'Collect the four lamps' },
    { go: 'theatre', npc: 'mini', l: 'Bring the lamps to Mini at the theatre' },
    { say: [['mini', 'All four! It will look so beautiful.'], ['me', 'I want to see {fr}\'s face on Saturday!'], ['mini', 'Me too. Only the sweets and the cake are left now.']] } ] },

  { id: 's6', min: 3, t: 'Who will carry the sweets?', at: 'spice', who: 'ujjwal', pts: 150, d: 'Ujjwal has forty boxes of sweets, and wants a race.', steps: [
    { say: [['ujjwal', 'Hi! I bought forty boxes of sweets for the party.'], ['me', 'Forty? That is a lot, Ujjwal!'], ['ujjwal', 'Everybody is coming! But I cannot carry them alone.'], ['me', 'I can help you.'], ['ujjwal', 'Let us make it fun. Race me to the Aurobindo gate. The loser carries the boxes!'], ['me', 'Okay, let us go!']] },
    { race: 'auro', foe: 'ujjwal', l: 'Race Ujjwal to the Aurobindo gate' },
    { say: { win: [['ujjwal', 'You are too fast!'], ['me', 'That was fun. You almost caught me.'], ['ujjwal', 'Okay, I will carry the boxes.'], ['me', 'Give me half. We are friends, no?']], lose: [['ujjwal', 'Yes! I won!'], ['me', 'Well done. You ride so fast now.'], ['ujjwal', 'I practise every morning. Come, take the boxes.'], ['me', 'Okay, okay. A deal is a deal.']] } } ] },

  { id: 's7', min: 9, t: 'Bring the cake', at: 'theatre', who: 'mini', pts: 200, d: 'The cake is at the Main Gate. The rider does not know the way.', steps: [
    { say: [['mini', 'The cake has come! But the delivery rider is lost at the Main Gate.'], ['me', 'Shall I bring him here?'], ['mini', 'Yes, please. Ride slowly, so that he can follow you.'], ['me', 'Do not worry. The cake will come safely.']] },
    { go: 'maingate', npc: 'dl', l: 'Find the delivery rider at the Main Gate' },
    { say: [['dl', 'Hello! Is this cake for you?'], ['me', 'Yes! Sorry, our campus is very big.'], ['dl', 'It is my first time here. I could not find the theatre.'], ['me', 'No problem. Follow me, I will go slowly.'], ['dl', 'Thank you! I am right behind you.']] },
    { lead: 'theatre', l: 'Lead the rider to the theatre. Do not lose him' },
    { say: [['mini', 'The cake is here, and it looks perfect!'], ['me', 'He rode very carefully.'], ['dl', 'Thank you for showing me the way. Enjoy the party!'], ['me', 'Thank you! Please take some cake with you.']] } ] },

  { id: 's8', min: 3, t: 'Surprise!', at: 'theatre', who: 'mini', pts: 500, d: 'Everyone is ready. Now bring {fr}.', steps: [
    { say: [['mini', 'Everyone is here. Only {fr} is missing.'], ['me', 'Where is {he}?'], ['mini', '{He} is at Pratap Sthal. Please bring {him} here, but do not say anything.'], ['me', 'Okay. Everybody, get ready!']] },
    { go: 'pratap', npc: 'fr', l: 'Find {fr} at Pratap Sthal' },
    { say: [['fr', 'There you are! It is my last evening here.'], ['me', 'Then let us go for one more ride.'], ['fr', 'Where are we going?'], ['me', 'You will see. Come with me.'], ['fr', 'Why are you smiling?'], ['me', 'No reason! Come, come.']] },
    { follow: 'fr' },
    { go: 'theatre', r: 9, l: 'Ride to the theatre with {fr}', with: 'fr', crew: true },
    { show: [['mini', 'Surprise!'], ['fr', 'Oh wow! All this is for me?'], ['me', 'Yes! We planned it the whole week.'], ['sudip', 'Everyone wrote you a letter.'], ['ritu', 'We have music!'], ['ujjwal', 'And forty boxes of sweets!'], ['fr', 'I do not know what to say. Thank you, all of you.'], ['me', 'We will miss you.'], ['fr', 'I will miss you more. Six months, and I will be back.'], ['me', 'Same table, same chai.']] } ] },
];

// The second story: Nupur waits at the Vinodini gate and rides behind Atul. You are always Atul in this one.
export const SEAT = [
  { id: 'b1', min: '6 to 14', t: 'Pick me up?', at: 'library', who: null, pts: 150, d: 'Nupur\'s cycle has a flat tyre. She is waiting at the Vinodini gate.', steps: [
    { phone: [['fr', 'Hi Atul! Are you free now?'], ['me', 'Yes, I am at the library. What happened?'], ['fr', 'My cycle has a flat tyre. Can you pick me up from the Vinodini gate?'], ['me', 'Of course. I am coming now.'], ['fr', 'Thank you! I am waiting here.']] },
    { go: 'vinodini', npc: 'fr', l: 'Pick up {fr} at the Vinodini gate' },
    { say: [['fr', 'You came! Thank you.'], ['me', 'Anytime. I am free today.'], ['fr', 'Me too! Where shall we go?', [
      ['Let us go round the campus.', 'Yes! I love that.', 'tour'],
      ['Chai at Spice Square?', 'Yes! I really want some chai.', 'spice'],
      ['The bench on the lawn?', 'Nice. It is so quiet there.', 'lawn'],
      ['Our table by the fountain?', 'Perfect. I hope it is empty.', 'table']]],
      ['me', 'Come, sit. Shall I hold your bag?'], ['fr', 'No, I have it. Just ride slowly, please.']] },
    { seat: 1 },
    { by: {
      tour: [
        { tour: [
          ['vltc', ['fr', 'Look, VLTC! We had so many classes here.'], ['me', 'And you always sat in the first row.'], ['fr', 'And you always slept in the last row!']],
          ['shops', ['fr', 'I need a new pen from here.'], ['me', 'Shall we stop?'], ['fr', 'Later. This ride is too nice.']],
          ['canteen', ['fr', 'I can smell samosas!'], ['me', 'Are you hungry?'], ['fr', 'Always! We will come back here.']],
          ['library', ['fr', 'Remember our first exam? We were here till night.'], ['me', 'Yes! And we drank so much tea.']],
          ['pratap', ['fr', 'I love this helicopter.'], ['me', 'In first year, you asked me if it still flies.'], ['fr', 'Please do not tell anyone that!']]], l: 'Take {fr} round the campus' },
        { go: 'spice', with: 'fr', l: 'Stop at Spice Square' },
        { say: [['fr', 'That was so nice. Thank you!'], ['me', 'Are you tired?'], ['fr', 'No, only hungry.'], ['me', 'Then let us eat something here.']] }],
      spice: [
        { go: 'spiceseat', with: 'fr', l: 'Take {fr} to Spice Square' },
        { sit: 'spice', l: [['me', 'Here is your chai. Careful, it is hot.'], ['fr', 'Thank you. This is so good!'], ['me', 'How was your week?'], ['fr', 'Busy. Two tests and one lab. And yours?'], ['me', 'Same. But today is a good day.'], ['fr', 'Yes. We should do this every week.'], ['me', 'Every week, then. Next time, you pay!']] }],
      lawn: [
        { go: 'lawnseat', with: 'fr', l: 'Take {fr} to the bench on the lawn' },
        { sit: 'lawn', l: [['fr', 'I always come here when I feel sad.'], ['me', 'Are you sad today?'], ['fr', 'No. Today I am happy.'], ['me', 'Good. Remember when you failed that first quiz?'], ['fr', 'Yes. You brought two samosas and sat with me.'], ['me', 'I did not know what to say.'], ['fr', 'You did not have to say anything. That was enough.']] }],
      table: [
        { go: 'fountain', with: 'fr', l: 'Take {fr} to the fountain' },
        { sit: 'table', l: [['fr', 'Our table is empty. We are lucky!'], ['me', 'It was waiting for us.'], ['fr', 'What will you do after college?'], ['me', 'I want to make games. And you?'], ['fr', 'I want to build bridges.'], ['me', 'Then I will put your bridge in my game!'], ['fr', 'Promise? I will remember that.']] }] } },
    { seat: 1 },
    { go: 'vinodini', with: 'fr', chat: 1, l: 'Drop {fr} back at the Vinodini gate' },
    { say: [['fr', 'Thank you for the ride, Atul. I needed this.'], ['me', 'Me too. It was fun.'], ['fr', 'See you tomorrow?'], ['me', 'See you tomorrow!']] } ] },

  { id: 'b2', min: 9, t: 'Your side of the campus', at: 'vinodini', who: 'fr', pts: 150, d: 'Nupur wants to see where Atul lives.', steps: [
    { say: [['fr', 'Atul, I have never seen your side of the campus.'], ['me', 'Really? Then let us go now!'], ['fr', 'Is it far?'], ['me', 'A little. But the road is nice.'], ['fr', 'Okay! You show me everything.']] },
    { seat: 1 },
    { tour: [
      ['temple', ['fr', 'There is a temple here?'], ['me', 'Yes. It is very full before exams!'], ['fr', 'Let us all come together next time.']],
      ['h7', ['fr', 'So many hostels!'], ['me', 'Yes. In the evening, everyone is outside talking.']],
      ['h9', ['me', 'My friend lives here. He plays the guitar.'], ['fr', 'Nice! I want to hear him play.']],
      ['h16', ['fr', 'Wow, this one is so new.'], ['me', 'That is Chandrashekhar Hostel. It looks very nice at night.']],
      ['h15', ['fr', 'And this is your hostel?'], ['me', 'Yes, Aravali. My room is on that side.'], ['fr', 'Now I know where you sleep till ten!']],
      ['h6', ['fr', 'Two hostels with one gate?'], ['me', 'Yes. So everyone here knows everyone.']]], l: 'Show {fr} your side of the campus' },
    { go: 'spice', with: 'fr', chat: 1, l: 'Ride back to Spice Square' },
    { say: [['fr', 'I liked it! Your side is so lively.'], ['me', 'Come anytime.'], ['fr', 'I will. Next time I will bring Ritu and Mini too.'], ['me', 'Then I will need a bigger cycle!']] } ] },

  { id: 'b3', min: 2, t: 'Hot chai', at: 'spice', who: 'fr', pts: 200, d: 'Take a flask of chai to the gate without spilling it.', steps: [
    { say: [['fr', 'Can you help me? I want to give this chai to the guard at our gate.'], ['me', 'That is so kind of you.'], ['fr', 'He stands there for so long. But this flask does not close well.'], ['me', 'Then I will ride very gently.'], ['fr', 'Yes. Brake early, and go slowly over the speed breakers.'], ['me', 'Okay. Hold it with both hands!']] },
    { seat: 1 },
    { go: 'vinodini', with: 'fr', smooth: 60, l: 'Take the chai to the Vinodini gate. Ride gently' },
    { say: { win: [['fr', 'It is still full! You ride so well.'], ['me', 'You held it well too.'], ['fr', 'He will be so happy.']], lose: [['fr', 'Oh no, half of it is gone.'], ['me', 'Sorry! I went too fast.'], ['fr', 'It is okay. There is still one full cup for him.']] } },
    { say: [['fr', 'Thank you, Atul. You are a good friend.'], ['me', 'You too, Nupur. Same time tomorrow?'], ['fr', 'Same time tomorrow!']] } ] },
];

// The third story: six games, two teams. Your team is you and your best friend.
export const CUP = [
  { id: 'c1', min: 4, t: 'You are the goalkeeper', at: 'spice', who: 'ujjwal', pts: 100, d: 'Two teams, six games. The losing team buys samosas for everybody.', steps: [
    { say: [['ujjwal', 'Hey! Come, sit. Ritu and I have a plan.'], ['me', 'What plan?'], ['ujjwal', 'The Samosa Cup! You and {fr} against Ritu and me. Six games.'], ['me', 'And what does the winner get?'], ['ujjwal', 'The losing team buys samosas for everybody!'], ['me', 'Ha! We are in. What is the first game?'], ['ujjwal', 'Football. Sudip will shoot, and you are the goalkeeper. Go to the football ground!']] },
    { go: 'football', npc: 'sudip', l: 'Meet Sudip at the football ground' },
    { say: [['sudip', 'Hi! Ready? I will take six shots.'], ['me', 'I have never been a goalkeeper. What do I do?'], ['sudip', 'Look for the red ring. The ball goes there. Then dive!'], ['me', 'Okay. Please shoot slowly!'], ['sudip', 'Ha ha, no chance!']] },
    { game: 'keeper', foe: 'sudip', l: 'Save four of six shots' },
    { say: { win: [['sudip', 'Wow! You are a real goalkeeper.'], ['me', 'I just looked for the ring!'], ['sudip', 'First point for your team.'], ['me', 'Yes! I will tell {fr}.']], lose: [['sudip', 'Good try! It is not easy.'], ['me', 'Your shots are so fast!'], ['sudip', 'Do not worry. There are five more games.'], ['me', 'True. We will come back!']] } } ] },

  { id: 'c2', min: 4, t: 'Hold your breath', at: 'kabaddi', who: 'ujjwal', pts: 100, d: 'Kabaddi with Ujjwal and his friends.', steps: [
    { say: [['ujjwal', 'Welcome to the kabaddi court! Do you know the rules?'], ['me', 'I go in, touch somebody, and run back?'], ['ujjwal', 'Yes. And come back before your breath runs out.'], ['me', 'What if you catch me?'], ['ujjwal', 'Then you get nothing. So pull away fast!'], ['me', 'Okay. Here I come!']] },
    { game: 'kabaddi', foe: 'ujjwal', l: 'Get 8 points in five raids' },
    { say: { win: [['ujjwal', 'You are so quick! We could not hold you.'], ['me', 'My heart is still running!'], ['ujjwal', 'Drink some water. You won this one.'], ['me', 'Thank you. Good game, Ujjwal.']], lose: [['ujjwal', 'We caught you! But you were very brave.'], ['me', 'You are too strong!'], ['ujjwal', 'Next time, go in for one touch and come back.'], ['me', 'Good tip. Thank you!']] } } ] },

  { id: 'c3', min: 5, t: 'Over the net', at: 'volley', who: 'fr', pts: 100, d: 'Volleyball. You and {fr} against Ritu and Ujjwal.', steps: [
    { say: [['fr', 'Finally, we play together! Volleyball, against Ritu and Ujjwal.'], ['me', 'Great! How do we win?'], ['fr', 'Go to the green ring. Hit the ball when the yellow ring closes on it.'], ['me', 'And then?'], ['fr', 'I send it up, and you smash it!'], ['me', 'I like that plan. Let us go!']] },
    { game: 'volley', foe: 'ritu', l: 'Win the volleyball match' },
    { say: { win: [['fr', 'We did it! That last ball was amazing.'], ['me', 'Your passes were perfect.'], ['fr', 'We are a good team.'], ['me', 'The best team!']], lose: [['fr', 'So close! They were good today.'], ['me', 'Sorry, I missed some easy balls.'], ['fr', 'Me too. It was still so much fun.'], ['me', 'Yes. We will win the next one.']] } } ] },

  { id: 'c4', min: 2, t: 'Ready, set, go', at: 'football', who: 'ritu', pts: 100, d: 'Everyone runs 80 metres. Ritu is very fast.', steps: [
    { say: [['ritu', 'Today we run! Eighty metres, all five of us.'], ['me', 'Is Mini not running?'], ['ritu', 'Mini has the whistle.'], ['me', 'You run every day, Ritu. Any tips for me?'], ['ritu', 'Left foot, right foot, in a steady beat. And wait for Go!'], ['me', 'Okay. Good luck!']] },
    { game: 'sprint', foe: 'ritu', l: 'Run 80 metres. Come first' },
    { say: { win: [['ritu', 'What? You beat me!'], ['me', 'I cannot believe it either!'], ['ritu', 'Come and train with me in the morning.'], ['me', 'How early?'], ['ritu', 'Five.'], ['me', 'Maybe in the evening!']], lose: [['ritu', 'Good run! You started well.'], ['me', 'My legs are finished.'], ['ritu', 'Keep a steady beat next time. You are getting faster.'], ['me', 'Thank you, coach!']] } } ] },

  { id: 'c5', min: 7, t: 'Photos for the poster', at: 'library', who: null, pts: 100, d: 'Mini needs three good photos of the campus.', steps: [
    { phone: [['mini', 'Hi! Are you free? I am making a poster for the cup.'], ['me', 'Nice! What do you need?'], ['mini', 'Three photos of our campus. Your phone has a good camera.'], ['me', 'Which places?'], ['mini', 'Pratap Sthal, VLTC and the fountain. Keep each one in the middle.'], ['me', 'Okay, I am going now!']] },
    { photo: ['pratap', 'vltc', 'shops'], time: 420, l: 'Photo' },
    { go: 'library', npc: 'mini', l: 'Show the photos to Mini at the library' },
    { say: { win: [['mini', 'These are so beautiful!'], ['me', 'Really? Thank you!'], ['mini', 'The poster will look great. One point for your team!'], ['me', 'Yes! Can I have a copy of the poster?'], ['mini', 'Of course.']], lose: [['mini', 'Good, I can use these.'], ['me', 'My hand was shaking a little.'], ['mini', 'No problem. The colours are lovely.'], ['me', 'Next time I will be steady.']] } } ] },

  { id: 'c6', min: 6, t: 'The last over', at: 'cricket', who: 'ujjwal', pts: 200, d: 'The final. Twelve balls to beat Ujjwal\'s score.', steps: [
    { say: [['ujjwal', 'This is it. The last game!'], ['me', 'Cricket! How many balls?'], ['ujjwal', 'Twelve. We have batted already. You have to beat our score.'], ['me', 'Who is bowling?'], ['ujjwal', 'Me, of course!'], ['me', 'Then get ready to run!']] },
    { game: 'cricket', foe: 'ujjwal', balls: 12, l: 'Beat Ujjwal\'s score' },
    { say: { win: [['ujjwal', 'What a game! You hit me everywhere.'], ['me', 'You bowled well. I was lucky.'], ['ujjwal', 'Come to Spice Square. Let us count the points.']], lose: [['ujjwal', 'Yes! I got you!'], ['me', 'That was a great ball.'], ['ujjwal', 'You played well. Come to Spice Square. Let us count the points.']] } },
    { go: 'spice', npc: 'ujjwal', l: 'Go to Spice Square' },
    { tally: 3 },
    { say: { win: [['ujjwal', 'We counted. You and {fr} won the Samosa Cup!'], ['me', 'We won? Yes!'], ['ujjwal', 'Okay, okay. The samosas are on us.'], ['me', 'Call everyone. Let us eat together!']], lose: [['ujjwal', 'We counted. Ritu and I won the cup!'], ['me', 'Well played! The samosas are on us, then.'], ['ujjwal', 'You two made it hard for us.'], ['me', 'Next month, we want our revenge!']] } } ] },
];

// The stories, as the Play sheet lists them. key: where progress is kept. as: who you have to be. min: rough length in minutes, timed with an automatic player and a little reading time.
export const BOOKS = {
  cup: { key: 'cupAt', t: 'The Samosa Cup', d: 'Six games, two teams. The losing team buys samosas for everybody.', ch: CUP, min: 28, end: 'What a cup! You can play every game again, any time, from Play.' },
  week: { key: 'story', t: TITLE, d: BLURB, ch: STORY, min: 40, end: '{fr} left on Sunday, with eight letters and a lot of sweets. The games, races and photos are open whenever you like.' },
  seat: { key: 'seat', t: 'The Back Seat', d: 'Nupur sits behind Atul on the same cycle. You choose where to go.', ch: SEAT, as: 'atul', min: '15 to 25', end: 'Want another ride? Talk to Nupur, or choose A ride together under Games and jobs.' },
};
// Where two people can sit: a bench [x, z, degrees], or two seats [x, z, facing].
export const SEATS = { lawn: { bench: [-446, 28, 166] }, spice: { bench: [150, 152, 90], cups: 1 }, table: { round: [-92.6, -217, 1.2] } };

// What to photograph with the phone: the place to go to, the middle of the picture, how far away you may stand, and about how big it is.
export const PHOTOS = {
  pratap: { n: 'the helicopter', at: 'pratap', x: -212, y: 3.6, z: 79, r: 44, s: 6 }, shops: { n: 'the fountain', at: 'shops', x: -95, y: 1.6, z: -211.5, r: 30, s: 3.4 }, vltc: { n: 'VLTC', at: 'vltc', x: 62, y: 6, z: -108, r: 75, s: 13 }, library: { n: 'the library', at: 'library', x: -509, y: 5, z: 62.5, r: 65, s: 11 },
  prabha: { n: 'Prabha Bhawan', at: 'prabha', x: -316.5, y: 5.5, z: -152, r: 60, s: 10 }, spice: { n: 'Spice Square', at: 'spice', x: 123, y: 2.4, z: 165, r: 45, s: 7 }, h16: { n: 'Chandrashekhar Hostel', at: 'h16', x: 716, y: 9, z: 12, r: 85, s: 15 }, oat: { n: 'the Open Air Theatre', at: 'oat', x: -176, y: 2.2, z: 82, r: 50, s: 8 },
};

// Talk from the back seat: about places you pass, and about your riding. Each one is a small conversation.
export const REMARKS = {
  vltc: [['fr', 'No class today. What a good feeling!'], ['me', 'Do not say it too loudly!']], shops: [['fr', 'Remind me to buy a notebook.'], ['me', 'Okay, on the way back.']], canteen: [['fr', 'Samosas later?'], ['me', 'Always!']], library: [['fr', 'I have two books to return.'], ['me', 'Me too. They are very late!']], prabha: [['fr', 'I was here all day for one form.'], ['me', 'Did you get it?'], ['fr', 'Yes, finally!']], pratap: [['fr', 'Look, our helicopter!'], ['me', 'Say hi to it.']], oat: [['fr', 'I danced on this stage once.'], ['me', 'I remember. You were great!']], tennis: [['fr', 'Teach me tennis one day?'], ['me', 'Sure. How about Sunday?']], cricket: [['fr', 'Who is winning?'], ['me', 'The ones who are shouting!']], football: [['fr', 'They run so much!'], ['me', 'And then they eat so much.']], spice: [['fr', 'I am not hungry. But Spice Square!'], ['me', 'So you are hungry.'], ['fr', 'A little!']], temple: [['fr', 'One minute, let me say a prayer.'], ['me', 'Say one for my exam too.']], h9: [['fr', 'So many cycles here!'], ['me', 'Everyone here has one.']], h16: [['fr', 'This building is so new.'], ['me', 'Yes, and so tall.']], h15: [['fr', 'It is so big!'], ['me', 'And always noisy.']], h6: [['fr', 'One gate for two hostels?'], ['me', 'Yes, they share it.']], 'main-gate': [['fr', 'Shall we go out?'], ['me', 'Not today. The road is too busy.']], workshop: [['fr', 'I made a hammer here in first year.'], ['me', 'I still have mine!']], guest: [['fr', 'My parents stayed here last time.'], ['me', 'I met them. Your mother gave me laddoos!']], tank: [['fr', 'When I was new, I used this tank to find my way.'], ['me', 'So did I!']], kabaddi: [['fr', 'Have you ever played kabaddi?'], ['me', 'Yes. My knees remember it.']], volleyball: [['fr', 'Let us play here one evening.'], ['me', 'Yes! Ask Ritu too.']] };
export const RIDING = {
  brake: [[['fr', 'Slowly, please!'], ['me', 'Sorry!']], [['fr', 'Brake a little earlier next time.'], ['me', 'Okay!']]], bump: [[['fr', 'Ouch! Speed breaker.'], ['me', 'Sorry, I did not see it.']], [['fr', 'That was a big bump!'], ['me', 'I will go slower.']]], hit: [[['fr', 'Careful! Are you okay?'], ['me', 'Yes. Are you?']], [['fr', 'We hit something!'], ['me', 'Sorry, my mistake.']]], lean: [[['fr', 'Not so fast in the turn!'], ['me', 'Okay, okay.']]], fast: [[['fr', 'Are we late?'], ['me', 'No! I will slow down.']]], fall: [[['fr', 'Are you hurt?'], ['me', 'I am fine. And you?'], ['fr', 'I am okay. Let us go slowly.']]] };

// What you and a friend say when you walk up with nothing going on. ask: the question at the end.
export const CHAT = {
  fr: { at: 'fountain', ride: 1, ask: 'Shall we go somewhere?', l: [
    [['fr', 'Hi! How was your day?'], ['me', 'Long, but good. And yours?'], ['fr', 'Good! My classes are over.']],
    [['me', 'You are here again!'], ['fr', 'It is our table. Somebody has to sit here.'], ['me', 'True. Thank you for keeping it.']],
    [['fr', 'Do you remember our first day here?'], ['me', 'Yes! We could not find our class.'], ['fr', 'And it was right behind us!']]],
  end: [[['fr', 'I am back! Did you miss me?'], ['me', 'Every day. How was Bengaluru?'], ['fr', 'Nice weather. But no table like this one.']], [['fr', 'I still have all eight letters.'], ['me', 'Mine too?'], ['fr', 'Yours is on top.']]] },
  ritu: { at: 'tennis', game: 'tennis', ask: 'Do you want to play?', l: [
    [['ritu', 'Hi! You came to play?'], ['me', 'Maybe. Are you practising?'], ['ritu', 'Every evening. It makes me happy.']],
    [['me', 'You never get tired, Ritu!'], ['ritu', 'I do. I just drink a lot of water.'], ['me', 'I will try that.']]] },
  mini: { at: 'theatre', l: [
    [['mini', 'Hi! How are you?'], ['me', 'Good! What are you doing here?'], ['mini', 'Planning the next show. Do you want to sing?'], ['me', 'Please, no. Save the audience!'], ['mini', 'Ha ha! Then come and clap.']],
    [['me', 'Mini, you are always busy.'], ['mini', 'I like it. And you all help me.'], ['me', 'Anytime.']]] },
  ujjwal: { at: 'spice', game: 'race', ask: 'Do you want to race?', l: [
    [['ujjwal', 'Hey! Have you eaten?'], ['me', 'Not yet. What is good today?'], ['ujjwal', 'Everything. I tried it all!']],
    [['me', 'Is that a new cycle?'], ['ujjwal', 'No, I only washed it.'], ['me', 'It looks new!']]] },
  sudip: { at: 'library', l: [
    [['sudip', 'Hi! Are you here to study?'], ['me', 'I wanted to. And you?'], ['sudip', 'I came for one book. Now I have six.'], ['me', 'Give me one!']],
    [['me', 'Sudip, are the windows closed?'], ['sudip', 'All of them. I checked two times.'], ['me', 'Good man.']]] },
};

// Small jobs that can be repeated.
export const JOBS = {
  race: { t: 'Cycle race with Ujjwal', d: 'First to the finish wins.', foe: 'ujjwal', to: [['auro', 'the Aurobindo gate'], ['maingate', 'the Main Gate'], ['library', 'the library'], ['guest', 'the guest house']] },
  heist: { t: 'Steal the cycle', d: 'Hard. Take a locked cycle out of Hostels 6 and 9. Guards and students can see you, chase you and catch you.', pts: 300,
    call: [['ujjwal', '{me}, I have a dare for you.'], ['me', 'Not again. What is it?'], ['ujjwal', 'There is a red cycle inside Hostels 6 and 9. Bring it to me at Spice Square.'], ['me', 'Steal a cycle? The guards will catch me!'], ['ujjwal', 'Students too, if they see you. So stay behind them, and save your energy for running.'], ['me', 'You owe me a big lunch for this.']],
    end: [['ujjwal', 'You really did it!'], ['me', 'My legs are shaking. Whose cycle is this?'], ['ujjwal', 'Mine. I lost the key last week.'], ['me', 'What? You could have told me!'], ['ujjwal', 'Then you would not have been so fast.'], ['me', 'Lunch. Right now.']] },
  parcel: { t: 'Parcel run', d: 'Take four parcels from the Main Gate to four hostels before the time is up.', from: 'maingate', n: 4 },
};
