/* Quote library.
   {title} → the countdown's name, {left} → time remaining (e.g. "12 days").
   Add your own freely — each entry is [text, author] (author may be "").
   This file is used by both the app (browser) and the push-notification server. */
(function (root) {
root.QUOTES = {
  serious: [
    ["The secret of getting ahead is getting started.", "Mark Twain (attributed)"],
    ["It always seems impossible until it's done.", "Nelson Mandela"],
    ["You are never too old to set another goal or to dream a new dream.", "C. S. Lewis (attributed)"],
    ["What we do now echoes in eternity.", "Marcus Aurelius (paraphrased)"],
    ["The best way to predict the future is to create it.", "Peter Drucker (attributed)"],
    ["Act as if what you do makes a difference. It does.", "William James"],
    ["Well done is better than well said.", "Benjamin Franklin"],
    ["Courage is not the absence of fear, but the triumph over it.", "Nelson Mandela (attributed)"],
    ["Do what you can, with what you have, where you are.", "Theodore Roosevelt"],
    ["It does not matter how slowly you go as long as you do not stop.", "Confucius (attributed)"],
    ["Begin anywhere.", "John Cage"],
    ["Every day is a chance to take one more step toward {title}.", ""],
    ["{left} to go. Not a deadline — a runway. Use it well.", ""],
    ["Big moments are built from small, quiet days like today.", ""],
    ["You chose to count down to {title} because it matters. Let today show it.", ""],
    ["The days will pass either way. Make these ones count.", ""],
    ["Progress you can't see yet is still progress.", ""],
    ["Somewhere {left} from now, you'll be glad you started today.", ""],
    ["Breathe. Prepare. Show up. {title} is closer than yesterday.", ""],
    ["Milestones aren't the finish line — they're proof you kept going.", ""],
    ["Be proud of how far you've come, and excited for how far you'll go.", ""],
    ["Tiny steps, taken daily, become giant leaps by {title}.", ""],
  ],
  silly: [
    ["{left} left. Not that anyone's counting. (We're counting.)", ""],
    ["Today's plan: exist, hydrate, and stare lovingly at this countdown.", ""],
    ["Reminder: {title} is approaching at the speed of exactly one second per second.", ""],
    ["Fun fact: staring at the countdown does not make it go faster. We've checked. Twice.", ""],
    ["{left} until {title}. Pace yourself. Snacks recommended.", ""],
    ["Somewhere, a calendar page just flipped with a little 'yeehaw'.", ""],
    ["Professional countdown watcher. Unpaid. Highly motivated.", ""],
    ["Mentally, you're already at {title}. Physically, you're here. Annoying, right?", ""],
    ["Current mood: 10% patience, 90% refreshing this page.", ""],
    ["Do not perform any strenuous tasks today. Save your energy for {title}.", ""],
    ["{left}. That's practically no time at all if you nap enough.", ""],
    ["Clocks: ticking. Vibes: immaculate. Patience: questionable.", ""],
    ["If anyone asks, this countdown is 'work-related research'.", ""],
    ["Every second that passes is a second you never have to wait through again. Science!", ""],
    ["You've survived 100% of your waiting days so far. Strong record.", ""],
    ["{title}? More like {title}-is-nearly-here. That's the joke. We're very tired.", ""],
    ["Some people count sheep. You count down to {title}. Respect.", ""],
    ["Plot twist: today also counts. Annoyingly.", ""],
    ["Breaking news: local legend gets one day closer to {title}. More at 11.", ""],
    ["Waiting is just suspense with extra steps.", ""],
    ["Days until {title}: fewer than yesterday. You're welcome.", ""],
    ["Keep calm and pretend you're not checking every hour.", ""],
  ],
  // Short-timer flavour (less than a day left)
  soon: {
    serious: [
      ["Almost there. Steady hands, open heart.", ""],
      ["The finish line is in sight. Take it in.", ""],
      ["Hours, not days. You've got this.", ""],
    ],
    silly: [
      ["Hours away! Begin the ceremonial wiggle.", ""],
      ["Sooo close. Do NOT jinx it. (Too late, we said it.)", ""],
      ["Final stretch! Stretch accordingly. 🤸", ""],
    ],
  },
  done: {
    serious: [
      ["The day has arrived. Everything that led here was worth it.", ""],
      ["You made it to {title}. Pause, breathe, and remember this.", ""],
      ["Today is the day. Be here for all of it.", ""],
    ],
    silly: [
      ["IT'S HAPPENING. {title} has officially arrived. Commence chaos. 🎉", ""],
      ["The countdown is over. You may now stop refreshing. Probably.", ""],
      ["Achievement unlocked: {title}. Reward: one (1) victory dance.", ""],
    ],
  },
};

/* Movie lines, mixed in when "Include movie quotes" is on (it is by default).
   Same layout: soon = less than a day left, done = the countdown has finished. */
root.MOVIE_QUOTES = {
  serious: [
    ["Just keep swimming.", "🎬 Dory, Finding Nemo (2003)"],
    ["Carpe diem. Seize the day, boys. Make your lives extraordinary.", "🎬 Dead Poets Society (1989)"],
    ["Get busy living, or get busy dying.", "🎬 The Shawshank Redemption (1994)"],
    ["Hope is a good thing, maybe the best of things, and no good thing ever dies.", "🎬 The Shawshank Redemption (1994)"],
    ["Do. Or do not. There is no try.", "🎬 Yoda, The Empire Strikes Back (1980)"],
    ["All we have to decide is what to do with the time that is given us.", "🎬 Gandalf, The Fellowship of the Ring (2001)"],
    ["Oh yes, the past can hurt. But the way I see it, you can either run from it or learn from it.", "🎬 Rafiki, The Lion King (1994)"],
    ["Why do we fall? So we can learn to pick ourselves up.", "🎬 Batman Begins (2005)"],
    ["Adventure is out there!", "🎬 Up (2009)"],
    ["You is kind. You is smart. You is important.", "🎬 The Help (2011)"],
    ["If you build it, he will come.", "🎬 Field of Dreams (1989)"],
    ["There's no place like home.", "🎬 The Wizard of Oz (1939)"],
  ],
  silly: [
    ["Life moves pretty fast. If you don't stop and look around once in a while, you could miss it.", "🎬 Ferris Bueller's Day Off (1986)"],
    ["Bueller? … Bueller? … Bueller?", "🎬 Ferris Bueller's Day Off (1986)"],
    ["Hakuna matata! It means no worries.", "🎬 The Lion King (1994)"],
    ["I'll be back.", "🎬 The Terminator (1984)"],
    ["Hasta la vista, baby.", "🎬 Terminator 2: Judgment Day (1991)"],
    ["Show me the money!", "🎬 Jerry Maguire (1996)"],
    ["Are we there yet?", "🎬 Donkey, Shrek 2 (2004)"],
    ["Wax on, wax off.", "🎬 The Karate Kid (1984)"],
    ["Go ahead, make my day.", "🎬 Sudden Impact (1983)"],
    ["Keep the change, ya filthy animal.", "🎬 Home Alone (1990)"],
    ["To infinity and beyond!", "🎬 Buzz Lightyear, Toy Story (1995)"],
  ],
  soon: {
    serious: [["May the Force be with you.", "🎬 Star Wars (1977)"]],
    silly: [
      ["I feel the need… the need for speed!", "🎬 Top Gun (1986)"],
      ["Roads? Where we're going, we don't need roads.", "🎬 Back to the Future (1985)"],
    ],
  },
  done: {
    serious: [["To infinity and beyond!", "🎬 Buzz Lightyear, Toy Story (1995)"]],
    silly: [
      ["I'm the king of the world!", "🎬 Titanic (1997)"],
      ["Mischief managed.", "🎬 Harry Potter and the Prisoner of Azkaban (2004)"],
      ["It's alive! It's alive!", "🎬 Frankenstein (1931)"],
      ["Toto, I've a feeling we're not in Kansas anymore.", "🎬 The Wizard of Oz (1939)"],
    ],
  },
};

/* Lines for the cute character, by mood. */
root.CRITTER_LINES = {
  sleepy: ["Zzz… wake me closer to {title}?", "Still a while! I'm saving energy 💤", "Long way to go — good thing I'm patient!"],
  happy: ["{left} to go! I'm counting with you 💛", "Ooh, {title}! I can't wait!", "One day closer, hooray! 🌼", "I made a little cheer for you: yay!"],
  excited: ["IT'S SO SOON!! 🥳", "Hours left! I'm bouncing!", "Almost {title} time!!"],
  party: ["We did it!! 🎉", "{title} is HERE!", "Party time! 🎈"],
};
})(typeof window !== 'undefined' ? window : globalThis);
