import { Bell, Flower2, Ribbon } from "lucide-react";
import { artwork, normalizeEmotion, petArtwork } from "@/lib/artwork";

const petLabels: Record<string, string> = {
  capybara: "水豚",
  cat: "猫咪",
  "white-cat": "猫咪",
  rabbit: "兔子",
  dog: "狗狗",
  sheep: "小羊",
};
const moodLabels: Record<string, string> = {
  neutral: "平静",
  happy: "开心",
  hungry: "饿了",
  sleepy: "困了",
  dirty: "脏脏",
  sad: "想你",
  excited: "兴奋",
};
const moodSymbols: Record<string, string> = {
  happy: "♥",
  hungry: "…",
  sleepy: "zZ",
  dirty: "",
  sad: "•",
  excited: "✦",
};

/** Original transparent Figma sprites; missing animal-specific poses use state effects. */
export function PixelPet({
  species = "capybara",
  emotion = "neutral",
  equipped = [],
  className = "",
  level = 1,
  showEmotion = false,
}: {
  species?: string;
  emotion?: string;
  equipped?: string[];
  className?: string;
  level?: number;
  showEmotion?: boolean;
}) {
  const mood = normalizeEmotion(emotion),
    asset = petArtwork(species, level, mood, showEmotion);
  const effect = showEmotion && !asset.nativeEmotion && mood !== "neutral";
  const bakedOutfit = asset.src.includes("/growth/") && asset.level >= 3;
  const scarf =
    !bakedOutfit &&
    (equipped.includes("mint-scarf") ||
      equipped.includes("scarf") ||
      equipped.includes("ribbon"));
  const hat =
    !bakedOutfit &&
    (equipped.includes("explorer-hat") || equipped.includes("hat"));
  return (
    <span
      className={`pixel-pet pet-emotion-${mood} ${effect ? "is-emoting" : ""} ${className}`}
      role="img"
      aria-label={`${petLabels[species] || "伙伴"} · ${moodLabels[mood]}`}
      data-species={species}
      data-emotion={mood}
      data-level={level}
      data-native-emotion={asset.nativeEmotion}
      data-equipment={equipped.join(",")}
    >
      <img
        className="pet-source-image"
        src={asset.src}
        alt=""
        aria-hidden="true"
        draggable={false}
        width="156"
        height="156"
      />
      {effect && mood !== "dirty" && (
        <span className="emotion-effect" aria-hidden="true">
          {moodSymbols[mood]}
        </span>
      )}
      {effect && mood === "dirty" && (
        <span className="emotion-dust" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      {(scarf ||
        hat ||
        equipped.includes("bell") ||
        equipped.includes("flower") ||
        equipped.includes("carrot-clip")) && (
        <svg
          className="pet-equipped-overlays"
          viewBox="0 0 100 100"
          aria-hidden="true"
          shapeRendering="crispEdges"
        >
          {scarf && (
            <g data-item="mint-scarf" stroke="#6b875a" strokeWidth=".8">
              <path d="m41 57 22 1-12 15z" fill="#91d0a4" />
              <path d="m46 61 3 2m6-2 3 2m-9 3 3 2" stroke="#eac66a" />
            </g>
          )}
          {hat && (
            <g
              data-item="explorer-hat"
              fill="#edc994"
              stroke="#805438"
              strokeWidth=".8"
            >
              <path d="M40 28h20l4 8H36zM37 35h28l5 4H33z" />
              <path d="M45 28h8v3h-8z" fill="#8bb884" />
            </g>
          )}
          {equipped.includes("bell") && (
            <g data-item="bell">
              <path d="m41 58 19 1" stroke="#84b49b" strokeWidth="2" />
              <path
                d="M49 58h6v6h-6z"
                stroke="#9b6c36"
                strokeWidth=".8"
                fill="#edbf62"
              />
            </g>
          )}
          {equipped.includes("flower") && (
            <g data-item="flower">
              <path
                d="M40 31h13v4H40zm4-4h5v13h-5z"
                fill="#fff5d6"
                stroke="#dbcda2"
                strokeWidth=".6"
              />
              <path d="M44 31h5v4h-5z" fill="#edbc53" />
            </g>
          )}
          {equipped.includes("carrot-clip") && (
            <g data-item="carrot-clip">
              <path
                d="m49 27 5 2-7 9z"
                fill="#ec9f53"
                stroke="#9c704d"
                strokeWidth=".6"
              />
              <path d="m51 29 1-6m0 6 4-4" stroke="#73aa77" strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
    </span>
  );
}

export function PixelItem({
  kind = "gift",
  className = "",
}: {
  kind?: string;
  className?: string;
}) {
  const src = artwork.items[kind as keyof typeof artwork.items];
  if (src)
    return (
      <img
        src={src}
        alt={
          (
            {
              gift: "惊喜礼盒",
              carrot: "胡萝卜",
              scarf: "薄荷方巾",
              soap: "泡泡香皂",
              hat: "探险小帽",
              ball: "薄荷弹力球",
              house: "安心保姆",
            } as Record<string, string>
          )[kind]
        }
        className={"pixel-item " + className}
        width="90"
        height="90"
        draggable={false}
      />
    );
  const Icon = kind === "bell" ? Bell : kind === "flower" ? Flower2 : Ribbon;
  return (
    <Icon
      className={"pixel-item item-symbol " + className}
      role="img"
      aria-label={kind}
      strokeWidth={1.4}
    />
  );
}

export function SceneArt({
  scene = "wetland",
  className = "",
  purpose = "cover",
}: {
  scene?: string;
  className?: string;
  purpose?: "cover" | "home";
  species?: string;
  equipped?: string[];
  panel?: number;
}) {
  const src =
    purpose === "home"
      ? artwork.home
      : artwork.covers[scene as keyof typeof artwork.covers] ||
        artwork.covers.wetland;
  const label =
    purpose === "home"
      ? "Maya 和伙伴在森林栈道上探索"
      : (
          {
            wetland: "生态探险：湖畔的木栈道",
            space: "宇宙来信：星空中的天文台",
            history: "古城手记：沙漠中的考古遗址",
          } as Record<string, string>
        )[scene] || "故事插画";
  return (
    <img
      src={src}
      alt={label}
      className={"scene-art " + className}
      width={purpose === "home" ? 260 : 370}
      height={purpose === "home" ? 230 : 190}
      draggable={false}
    />
  );
}

export function RoomArt() {
  return (
    <img
      src={artwork.room}
      alt="有窗户、床、浴缸和圆地毯的宠物房间"
      className="room-art"
      width="808"
      height="412"
      draggable={false}
    />
  );
}
