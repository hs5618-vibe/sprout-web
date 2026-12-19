// Status messages with personality. The wording matches the iPhone app (PaceKit/Messages.swift).

export const pools = {
  fitness: {
    ahead: [
      "{name}, you're outrunning the calendar. Show-off. 💪",
      "Ahead of pace and making it look easy.",
      "Your future self just sent a thank-you note. 🏅",
      "Plot twist: the schedule is trying to keep up with you.",
      "So far ahead the finish line is getting nervous.",
      "Ahead of the curve, {name}. Stretch, hydrate, gloat.",
      "All that sweat equity is paying dividends.",
      "This pace is lift-off territory. 🚀",
      "If consistency were a sport, you'd be on the podium.",
      "You're banking sessions like a pro. Rest days: fully funded.",
    ],
    onTrack: [
      "Right on pace. Steady wins the year.",
      "On track, {name}. Keep showing up, it's working.",
      "Exactly where you need to be. Nice rhythm.",
      "Smooth and steady, like a perfect warm-up.",
      "Right in the sweet spot. Keep moving!",
      "You and the plan are perfectly in sync. 🤝",
      "On track and on fire (the good, cardio kind). 🔥",
      "Pace: perfect. Vibes: immaculate.",
      "One session at a time, and it's all adding up, {name}.",
      "Cruising altitude reached. Seatbelt sign off. ✈️",
    ],
    behind: [
      "A little behind. Nothing a good week can't fix.",
      "Every comeback starts with one session. Today works, {name}.",
      "The plan bends, it doesn't break. Let's go!",
      "Slight delay, still boarding. Your seat is saved. ✈️",
      "Your muscles miss you. Just saying. 😉",
      "Small steps count. Literally, they all count.",
      "Behind is just ahead, warming up.",
      "No guilt here, just gains waiting to happen.",
      "Life got busy. Your goal is still here, {name}, and it believes in you.",
      "One tiny catch-up sprint and you're right back on pace.",
    ],
    victory: [
      "Goal smashed, {name}! Everything now is a victory lap. 🏆",
      "You did it! Extra sessions are pure bonus.",
      "Goal complete. The rest of the year is your encore. 🎉",
      "Champion status confirmed. Keep moving for fun.",
    ],
  },
  book: {
    ahead: [
      "Ahead of schedule. The library should be worried. 📚",
      "{name}, you're reading like the plot depends on it.",
      "Turning pages faster than the calendar turns days.",
      "Ahead by a chapter or two. Show-off. 😏",
      "Your bookshelf is running out of room. Good problem.",
      "Ahead of pace and fully booked.",
      "Novel achievement unlocked: ahead of the curve.",
      "At this rate you'll need a bigger tote bag. 👜",
      "Bookworm status: thriving. 🐛",
      "Way ahead, {name}. Treat yourself to a fancy bookmark.",
    ],
    onTrack: [
      "Right on pace, one page at a time.",
      "On track, {name}. That reading habit has a nice ring to it.",
      "Steady pages, happy brain.",
      "Exactly on schedule. Very well-read of you.",
      "On track and on the right page. 📖",
      "The story is going exactly to plan.",
      "Chapter by chapter, it's all adding up.",
      "All that in-flight reading pays off. Right on pace. ✈️",
      "Perfectly paced, like a good thriller.",
      "You and your reading goal are on the same page, {name}.",
    ],
    behind: [
      "A few chapters behind. One cozy evening fixes that.",
      "The next page is a fresh start, {name}.",
      "Every book counts, even the short ones. Especially the short ones. 😉",
      "Your to-read pile is cheering for you.",
      "Plot twist: the comeback chapter starts now.",
      "Long-haul flight coming up? Perfect reading weather. ✈️",
      "No late fees here. Pick up wherever you left off.",
      "A little behind, still a great story.",
      "Ten pages tonight. Tiny steps, big shelf.",
      "The best books are worth the wait. So is this goal, {name}.",
    ],
    victory: [
      "Goal read, {name}! Every book now is a bonus chapter. 🏆",
      "You did it! The rest of the year is extra credit. 📚",
      "Goal complete. Time to read whatever you like, guilt-free.",
      "Certified bookworm. Every extra page is a victory lap. 🎉",
    ],
  },
  countdown: [
      "Sprout is waiting patiently in the soil. 🌱",
      "Stretch those legs and sharpen those bookmarks.",
      "Time to stack the to-read pile, {name}.",
      "Warm-up season. The real thing starts soon.",
      "Boarding soon. Please keep your goals in the upright position. ✈️",
      "The year is lacing up its sneakers.",
    ],
};

export const milestones = {
  fitness: {
    25: ["A quarter of the way! 🌱", "25% of your sessions done, {name}. Sprout just got a new leaf."],
    50: ["Halfway there! 💪", "Half your sessions, done. The second half already looks scared."],
    75: ["Three quarters! 🔥", "75% done, {name}. The finish line is in sight. Keep it moving!"],
    100: ["Goal smashed! 🏆", "Every single session, done. You're officially unstoppable, {name}."],
  },
  book: {
    25: ["A quarter of the shelf! 📚", "25% of your books read. First blossom unlocked, {name}."],
    50: ["Halfway through the story! 📖", "Half your books, read. The plot thickens, {name}."],
    75: ["Three quarters read! 🌸", "75% of your books. The final chapters are calling."],
    100: ["Goal read, cover to cover! 🏆", "Every book, done. The library would like a word, {name}. (It wants to say thank you.)"],
  },
};

export const comebacks = {
  fitness: "That's a comeback, {name}. Behind is behind you.",
  book: "Plot twist: you caught up, {name}. Best chapter yet.",
};

export const reviews = {
  fitness: {
    reached: "Goal crushed. What a year, {name}! 🏆",
    missed: "Every session counted, {name}. That's a year of showing up.",
  },
  book: {
    reached: "Goal read, cover to cover. Bravo, {name}! 📚",
    missed: "A whole year of stories, {name}. Every page counted.",
  },
};
