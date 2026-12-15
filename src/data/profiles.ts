import type { Profile, Report, Thread } from "../types";

const sunday = "A good Sunday looks like…";
const hoping = "I'm hoping to meet someone who…";
const kent = "The Kent thing I never get tired of…";

const PEOPLE: Omit<Profile, "idVerified">[] = [
  {
    id: "priya",
    name: "Priya Shah",
    age: 32,
    town: "Maidstone",
    likesYou: true,
    motif: "river",
    visual: { from: "#f6d7c8", to: "#c45c3a" },
    interests: ["Cooking", "Walking", "Running", "Food markets"],
    opener: "Hello — a slow river walk and something that takes all afternoon sounds like my kind of Sunday. I'm Priya.",
    intro: [
      { at: 0, text: "Hi, I'm Priya. I live in Maidstone." },
      { at: 4, text: "I run along the river before work, and I cook when I want the day to slow down." },
      { at: 8, text: "I'd like to meet someone kind, who actually replies." },
    ],
    prompts: [
      { question: sunday, answer: "A slow loop of the river, then cooking something that takes all afternoon." },
      { question: hoping, answer: "Someone steady, who laughs easily and means what they say." },
      { question: kent, answer: "The orchards out towards Marden when they're in blossom." },
    ],
  },
  {
    id: "james",
    name: "James Whitaker",
    age: 38,
    town: "Tunbridge Wells",
    likesYou: true,
    motif: "cup",
    visual: { from: "#e8ead6", to: "#6f7f52" },
    interests: ["Live music", "Coffee", "Walking", "Reading"],
    opener: "The Pantiles before the crowds is a bold favourite. I'm James, in Tunbridge Wells. Coffee or a walk?",
    intro: [
      { at: 0, text: "I'm James, in Tunbridge Wells." },
      { at: 4, text: "Architect, allotment neighbour to nobody, and usually at a gig if the Forum has a good one." },
      { at: 8, text: "Hoping for someone who has a life they like, and still wants company in it." },
    ],
    prompts: [
      { question: sunday, answer: "Coffee, the common if it's dry, and a record on when I get home." },
      { question: hoping, answer: "A woman who's built a life she likes, and still wants company in it." },
      { question: kent, answer: "The Pantiles in the quiet hour before the shops fully wake up." },
    ],
  },
  {
    id: "daniel",
    name: "Daniel Okonkwo",
    age: 39,
    town: "Canterbury",
    likesYou: false,
    motif: "book",
    visual: { from: "#f3e6cf", to: "#c4a15a" },
    interests: ["Cricket", "Cooking", "Reading", "Walking"],
    opener: "History teacher, poor cricketer, reliable texter. Hello from Canterbury.",
    intro: [
      { at: 0, text: "I'm Daniel. I teach history in Canterbury." },
      { at: 4, text: "Most evenings I walk the walls, then cook something sensible." },
      { at: 8, text: "I'm looking for a partner in the proper sense. Kind, and funny if possible." },
    ],
    prompts: [
      { question: sunday, answer: "Church sometimes, then cricket on the radio and a long lunch." },
      { question: hoping, answer: "A partner in the proper sense. Kind, reliable, funny." },
      { question: kent, answer: "The city walls at dusk, lap after lap." },
    ],
  },
  {
    id: "eleanor",
    name: "Eleanor Price",
    age: 43,
    town: "Sevenoaks",
    likesYou: false,
    motif: "trees",
    visual: { from: "#e4ecdf", to: "#5f7d58" },
    interests: ["Theatre", "Walking", "Live music", "Reading"],
    opener: "Hello. I sing in a choir and I walk in Knole most weekends. Eleanor.",
    intro: [
      { at: 0, text: "I'm Eleanor, in Sevenoaks." },
      { at: 4, text: "Solicitor in the week, choir on Thursdays, Knole Park whenever I can." },
      { at: 8, text: "I'd like a grown-up conversation with someone who turns up." },
    ],
    prompts: [
      { question: sunday, answer: "Choir in the morning if it's my week, then a walk in Knole Park." },
      { question: hoping, answer: "A grown-up. Divorced is fine. Games are not." },
      { question: kent, answer: "Knole's deer, every single time." },
    ],
  },
  {
    id: "tom",
    name: "Tom Harper",
    age: 31,
    town: "Whitstable",
    likesYou: false,
    motif: "shell",
    visual: { from: "#d5e4e6", to: "#3e7380" },
    interests: ["Cooking", "Sea swimming", "Coffee", "Photography"],
    opener: "Chef in Whitstable. I promise I reply, even on a Saturday service.",
    intro: [
      { at: 0, text: "Tom here. I cook in Whitstable." },
      { at: 4, text: "The beach in January is my favourite version of the town. Grey, and honest." },
      { at: 8, text: "If you don't mind chef hours, I'd like to meet you." },
    ],
    prompts: [
      { question: sunday, answer: "The beach if the light's good, then lunch service if I'm working." },
      { question: hoping, answer: "Someone who likes the coast and doesn't mind chef hours." },
      { question: kent, answer: "Whitstable in January, when it's grey and honest." },
    ],
  },
  {
    id: "megan",
    name: "Megan Brooks",
    age: 35,
    town: "Rochester",
    likesYou: false,
    motif: "pencil",
    visual: { from: "#f3d9cc", to: "#a85a48" },
    interests: ["Art", "Coffee", "Walking", "Food markets"],
    opener: "I make ceramics and I will be where I say I'll be. Hello from Rochester.",
    intro: [
      { at: 0, text: "I'm Megan. I live in Rochester." },
      { at: 4, text: "Graphic design by day, clay in the evening, castle grounds when the light's good." },
      { at: 8, text: "I want to meet someone who is where they say they'll be." },
    ],
    prompts: [
      { question: sunday, answer: "Ceramics in the morning, then the high street for something sweet." },
      { question: hoping, answer: "A person who is where they say they'll be." },
      { question: kent, answer: "The castle grounds when the light hits the stone." },
    ],
  },
  {
    id: "alex",
    name: "Alex Rahman",
    age: 37,
    town: "Ashford",
    likesYou: false,
    motif: "wheel",
    visual: { from: "#e8e3d4", to: "#7d7864" },
    interests: ["Cycling", "Cooking", "Walking", "Coffee"],
    opener: "I ride the North Downs on Sundays and I always text back. Alex, Ashford.",
    intro: [
      { at: 0, text: "I'm Alex, based in Ashford." },
      { at: 4, text: "Civil engineer, and a long ride on the downs is how I start a Sunday." },
      { at: 8, text: "Looking for someone active, but kind about it." },
    ],
    prompts: [
      { question: sunday, answer: "A long ride on the North Downs, then a big breakfast I've earned." },
      { question: hoping, answer: "Someone active, but not intense about it. And kind." },
      { question: kent, answer: "The chalk paths above the downs. Hard to be in a bad mood up there." },
    ],
  },
  {
    id: "hannah",
    name: "Hannah Cole",
    age: 34,
    town: "Canterbury",
    likesYou: true,
    motif: "arch",
    visual: { from: "#f6e6d4", to: "#b56a45" },
    interests: ["Cooking", "Reading", "Walking", "Theatre"],
    opener: "Hello — I'm Hannah, in Canterbury. Your intro was refreshingly normal, in the best way.",
    intro: [
      { at: 0, text: "I'm Hannah. I live in Canterbury." },
      { at: 4, text: "I work at the museum, and I still walk the walls like a visitor." },
      { at: 8, text: "I'd love to meet someone curious, who replies because they want to." },
    ],
    prompts: [
      { question: sunday, answer: "The Goods Shed if I can get a table, then a walk along the walls." },
      { question: hoping, answer: "Someone curious, who doesn't treat texting like a chore." },
      { question: kent, answer: "Evensong leaking out of the cathedral when you're not expecting it." },
    ],
  },
  {
    id: "owen",
    name: "Owen Blake",
    age: 41,
    town: "Maidstone",
    likesYou: true,
    motif: "leaf",
    visual: { from: "#e4edd4", to: "#5f7a3e" },
    interests: ["Allotments", "Dogs", "Pubs with gardens", "Walking"],
    opener: "Owen here, Maidstone. I spend more time on an allotment than is strictly dignified.",
    intro: [
      { at: 0, text: "I'm Owen. Maidstone, with muddy boots most weekends." },
      { at: 4, text: "Landscape gardener, a spaniel who runs the house, and a pub garden in the evening." },
      { at: 8, text: "I'm done with games. Warm and straightforward would suit me." },
    ],
    prompts: [
      { question: sunday, answer: "The allotment first, then a pub with a garden if my hands are clean enough." },
      { question: hoping, answer: "Someone warm who is done with games." },
      { question: kent, answer: "The greensand ridge on a clear day. You can see for miles." },
    ],
  },
  {
    id: "sophie",
    name: "Sophie Lang",
    age: 36,
    town: "Tunbridge Wells",
    likesYou: true,
    motif: "wave",
    visual: { from: "#d7e7e3", to: "#3d7570" },
    interests: ["Sea swimming", "Reading", "Walking", "Coffee"],
    opener: "Sophie, Tunbridge Wells. I was trying to tell if you actually like cold water.",
    intro: [
      { at: 0, text: "I'm Sophie. I run a bookshop in Tunbridge Wells." },
      { at: 4, text: "I swim when I can brave it, and I read when I can't." },
      { at: 8, text: "An easy, honest conversation is what I'm hoping for." },
    ],
    prompts: [
      { question: sunday, answer: "A long swim, then the bookshop until someone needs me." },
      { question: hoping, answer: "An easy, honest conversation. The rest can follow." },
      { question: kent, answer: "The reservoirs, early, when it's just birds and cold water." },
    ],
  },
];

export const PROFILES: Profile[] = PEOPLE.map((person) => ({ ...person, idVerified: true }));

export function getProfile(id: string): Profile | undefined {
  return PROFILES.find((profile) => profile.id === id);
}

export function firstName(name: string): string {
  return name.split(" ")[0] ?? name;
}

const hour = 60 * 60 * 1000;
const day = 24 * hour;

export function seedThreads(now = Date.now()): Thread[] {
  return [
    {
      profileId: "hannah",
      unread: true,
      messages: [
        {
          id: "hannah-1",
          from: "them",
          text: "Hello — I'm Hannah, in Canterbury. Your intro was refreshingly normal, in the best way.",
          at: now - 30 * hour,
        },
        {
          id: "hannah-2",
          from: "me",
          text: "I'll take refreshingly normal. I'm still new to this. How long have you been in Canterbury?",
          at: now - 28 * hour,
        },
        {
          id: "hannah-3",
          from: "them",
          text: "Eight years. I still walk the walls like a tourist. Would you rather meet for coffee or a wander?",
          at: now - 6 * hour,
        },
      ],
    },
    {
      profileId: "owen",
      unread: false,
      messages: [
        {
          id: "owen-1",
          from: "them",
          text: "Owen here, Maidstone. I spend more time on an allotment than is strictly dignified.",
          at: now - 6 * day,
        },
        {
          id: "owen-2",
          from: "me",
          text: "Dignified is overrated. What are you growing?",
          at: now - 5 * day,
        },
        {
          id: "owen-3",
          from: "them",
          text: "Sprouts, badly, and a plum tree I'm very proud of. Come and judge them sometime.",
          at: now - 4 * day,
        },
      ],
    },
    {
      profileId: "sophie",
      unread: false,
      messages: [
        {
          id: "sophie-1",
          from: "them",
          text: "Sophie, Tunbridge Wells. I was trying to tell if you actually like the sea or were just being polite.",
          at: now - 8 * day,
        },
        {
          id: "sophie-2",
          from: "me",
          text: "Actually like it. I'm less brave about cold water than I sound.",
          at: now - 7 * day,
        },
        {
          id: "sophie-3",
          from: "them",
          text: "Honest answer. I respect it.",
          at: now - 7 * day + hour,
        },
      ],
      closed: {
        by: "them",
        text: "Lovely chatting, but I don't think we're a match. Best of luck!",
        at: now - 6 * day,
      },
    },
  ];
}

export function seedReports(now = Date.now()): Report[] {
  return [
    {
      id: "seed-report-tom",
      profileId: "tom",
      reason: "scam",
      note: "Asked for train fare in the second message. Sample report, so the queue isn’t empty.",
      at: now - 2 * day,
      status: "open",
    },
  ];
}

export const SEED_DECISIONS = {
  hannah: "like",
  owen: "like",
  sophie: "like",
} as const;
