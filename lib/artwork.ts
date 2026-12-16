export const artwork = {
  home: "/artwork/home/forest.png",
  covers: {
    wetland: "/artwork/covers/wetland.png",
    space: "/artwork/covers/space.png",
    history: "/artwork/covers/history.png",
  },
  pets: {
    cat: "/artwork/pets/cat.png",
    rabbit: "/artwork/pets/rabbit.png",
    dog: "/artwork/pets/dog.png",
    capybara: "/artwork/pets/capybara.png",
    sheep: "/artwork/pets/sheep.png",
  },
  items: {
    carrot: "/artwork/items/carrot.png",
    scarf: "/artwork/items/scarf.png",
    soap: "/artwork/items/soap.png",
    hat: "/artwork/items/hat.png",
    ball: "/artwork/items/ball.png",
    house: "/artwork/items/house.png",
    gift: "/artwork/items/gift.png",
  },
  examples: Array.from(
    { length: 4 },
    (_, i) => "/artwork/examples/wetland-" + (i + 1) + ".png",
  ),
} as const;

export type CompanionEmotion =
  | "neutral"
  | "happy"
  | "hungry"
  | "sleepy"
  | "dirty"
  | "sad"
  | "excited";
export function normalizeEmotion(value: string): CompanionEmotion {
  if (value === "surprised") return "excited";
  if (value === "scared") return "sad";
  return ["happy", "hungry", "sleepy", "dirty", "sad", "excited"].includes(
    value,
  )
    ? (value as CompanionEmotion)
    : "neutral";
}
export function companionEmotion(pet: {
  sleeping: boolean;
  hunger: number;
  cleanliness: number;
  energy: number;
  mood: number;
}): CompanionEmotion {
  if (pet.sleeping) return "sleepy";
  if (pet.hunger < 35) return "hungry";
  if (pet.cleanliness < 45) return "dirty";
  if (pet.energy < 30) return "sleepy";
  if (pet.mood < 35) return "sad";
  if (pet.mood >= 95) return "excited";
  return "happy";
}
export function petArtwork(
  species: string,
  level = 1,
  emotion = "neutral",
  showEmotion = false,
) {
  const mood = normalizeEmotion(emotion);
  const stage = Math.max(1, Math.min(6, Math.floor(level)));
  const key = species === "white-cat" ? "cat" : species;
  const animal = Object.hasOwn(artwork.pets, key) ? key : "capybara";
  const pose = showEmotion ? mood : "neutral";
  return {
    src: `/artwork/themes/${animal}-${stage}-${pose}.png`,
    nativeEmotion: pose !== "neutral",
    level: stage,
  };
}
