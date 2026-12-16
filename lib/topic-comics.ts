import cards from "./cards.json";

const slugs = [
  "mirror-test",
  "dinosaurs",
  "teotihuacan",
  "mediterranean",
  "pollination",
  "eclipses",
  "mesopotamia",
  "migration",
  "clay-bowl",
  "education",
  "biodiversity",
  "radio-signal",
  "train",
  "season-ticket",
  "traffic",
  "marie-curie",
];

export const comics = cards.map((card, index) => ({
  ...card,
  index,
  slug: slugs[index],
  exam: index < 8 ? "TOEFL" : "IELTS",
  subject: [2, 6, 8, 9, 12, 13, 15].includes(index) ? "人文历史" : "自然科学",
}));
