// Original teaching examples based on NFL Film Room & Coaching Glossary,
// especially Fourth and Film's coverages and Gruden's run and passing concepts.
// Coordinates show only the relevant players. The offense moves upfield.
export const concepts = {
  pull: {
    title: 'Pulling guard',
    match: /\b(?:pull(?:s|ing|ed)? (?:guard|tackle|lineman|linemen|blocker)|(?:guard|tackle|center|lineman|linemen|blocker)s? (?:is |are )?pull(?:s|ing|ed)?)\b/i,
    read: 'A guard leaves his spot and runs behind the other blockers to lead the back through a new gap.',
    cue: 'Follow the guard. If he pushes the end toward the sideline, look for the back to cut just inside him.',
    offense: [[104,88],[128,88],[152,88],[176,88],[200,88],[152,112],[152,142]],
    defense: [[84,66],[128,66],[175,66],[104,36]],
    paths: ['M176 88 Q176 103 163 103 H99 Q80 103 74 72','M152 142 Q98 142 94 101 L94 48'],
  },
  zone: {
    title: 'Outside zone',
    match: /\b(?:outside zone|wide zone|stretch run)\b/i,
    read: 'The line moves sideways together. The back aims outside and can turn upfield as soon as a lane opens.',
    cue: 'Watch the outside defender. If he races to the sideline, look behind him for a cutback.',
    offense: [[104,88],[128,88],[152,88],[176,88],[200,88],[152,112],[152,142]],
    defense: [[92,66],[140,66],[190,66],[165,33]],
    paths: ['M104 88 L68 53','M128 88 L113 47','M152 142 Q77 131 86 97 L99 45'],
  },
  fake: {
    title: 'Play action',
    match: /\b(?:play[- ]action|run fake|fake[sd]? (?:the |a )?handoff)\b/i,
    read: 'The quarterback shows a handoff, keeps the ball and looks to throw. A linebacker stepping toward the fake can leave a window behind him.',
    cue: 'Start with the middle linebacker. Does the receiver cross behind him before he can recover?',
    offense: [[110,88],[132,88],[154,88],[176,88],[198,88],[154,112],[118,138],[38,88]],
    defense: [[125,67],[183,67],[151,45],[45,61]],
    paths: ['M118 138 L178 97','M38 88 Q38 25 80 25 H196'],
  },
  flood: {
    title: 'Flood concept',
    match: /\b(?:flood|three.level stretch)\b/i,
    read: 'Three receivers attack one sideline at different depths. The deep route pulls coverage away from the two shorter throws.',
    cue: 'Find the defender closest to the flat, the short area near the sideline. If he steps forward, the middle route can open behind him.',
    offense: [[50,88],[105,88],[154,87],[154,113],[128,136]],
    defense: [[55,43],[95,64],[152,28]],
    paths: ['M50 88 L28 12','M105 88 Q105 40 85 40 H22','M128 136 Q69 128 69 91 Q69 71 23 71'],
  },
  two: {
    title: 'Cover 2 zone',
    match: /\b(?:cover[- ]?(?:2|two) zone|two[- ]deep zone)\b/i,
    read: 'Two safeties split the deep field into halves. The corners usually stay closer to the line to defend short throws.',
    cue: 'Check both safeties after the snap. If they widen toward the sidelines, a receiver up the middle can split them.',
    offense: [[42,90],[116,90],[154,112],[265,90]],
    defense: [[46,65],[260,65],[96,40],[206,40],[151,60]],
    paths: ['M96 40 L62 14','M206 40 L242 14'],
  },
  three: {
    title: 'Cover 3',
    match: /\bcover[- ]?(?:3|three)\b/i,
    read: 'Three defenders split the deep field into thirds. Often the two corners retreat while a safety takes the middle.',
    cue: 'Track the corners after the snap. If both drop deep, watch for a short throw underneath along the sideline.',
    offense: [[42,90],[116,90],[154,112],[265,90]],
    defense: [[46,65],[260,65],[152,40],[100,56],[206,56]],
    paths: ['M46 65 L46 17','M152 40 V12','M260 65 V17'],
  },
  blitz: {
    title: 'Slot blitz',
    match: /\b(?:slot|nickel|corner(?:back)?) blitz\b/i,
    read: 'A defender lined up over an inside receiver rushes the quarterback. Someone else has to take away the quick throw he leaves behind.',
    cue: 'Watch the safety on that side. Can he reach the receiver before the quarterback gets the ball out?',
    offense: [[36,88],[82,91],[120,88],[142,88],[164,88],[186,88],[208,88],[164,131]],
    defense: [[80,58],[118,65],[149,65],[183,65],[217,65],[107,22]],
    paths: ['M80 58 Q113 130 149 131','M107 22 L66 71'],
  },
  sim: {
    title: 'Simulated pressure',
    match: /\b(?:simulated pressure|sim pressure|creeper)\b/i,
    read: 'A linebacker or defensive back rushes while a lineman drops into coverage. The defense can change where the rush comes from and still send just four.',
    cue: 'Count who actually crosses the line. The blocker facing the dropping end may have nobody to block as the linebacker comes free.',
    offense: [[110,88],[132,88],[154,88],[176,88],[198,88],[154,132]],
    defense: [[95,63],[132,63],[176,63],[211,63],[73,30]],
    paths: ['M95 63 L135 25','M73 30 Q59 122 135 132','M132 63 L119 106','M176 63 L164 106','M211 63 L193 114'],
  },
} as const

export type Concept = keyof typeof concepts
export const keys = Object.keys(concepts) as Concept[]
export function mentioned(text: string) {
  return keys.filter(key => concepts[key].match.test(text))
}

export const terms = [
  ['Blitz', /\bblitz(?:es|ing|ed)?\b/i, 'The defense sends extra rushers after the quarterback. Count the rushers after the snap, since defenders can back away at the last moment.'],
  ['Pressure', /\bpressur(?:e|es|ed|ing)\b/i, 'A rusher forces the quarterback to hurry, move or take a sack. Even a four-man rush can create pressure.'],
  ['Pocket', /\bpocket\b/i, 'The space the blockers protect around the quarterback. Watch whether he can step forward to throw.'],
  ['Safety', /\bsafet(?:y|ies)\b/i, 'A defensive back who often starts deep. Watch whether he stays back to help on a long pass or comes forward to defend the run.'],
  ['Edge', /\bedge\b/i, 'The outside end of the blocking line. A defender who sets the edge keeps the runner from getting around the corner.'],
  ['Scramble', /\bscrambl(?:e|ed|es|ing)\b/i, 'The quarterback takes off on a pass play. Look for the blockers backing up to protect a throw.'],
  ['Man coverage', /\bman(?:-to-man)? coverage\b/i, 'Defenders follow assigned receivers. Watch whether a defender follows a crossing route all the way across the field.'],
  ['Zone coverage', /\bzone coverage\b/i, 'Defenders protect areas and react to receivers entering them. Some zones turn into individual matchups as the routes unfold.'],
  ['Run-pass option', /\b(?:rpos?|run.pass option)\b/i, 'The quarterback reads a defender to choose between a handoff and a throw. A handoff fake by itself is too little evidence to identify this call.'],
] as const
