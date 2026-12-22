// Brackets mark the natural phrase tested in the third step.
const examples: Record<string, [string, string]> = {
  "self-awareness": ["/ˌself əˈweənəs/", "Recognizing your own reflection can be [a sign of self-awareness]."],
  recognize: ["/ˈrekəɡnaɪz/", "Some animals can [recognize themselves] in a mirror."],
  reflection: ["/rɪˈflekʃən/", "The capybara saw [its own reflection] in the mirror."],
  remove: ["/rɪˈmuːv/", "The animal tried to [remove the mark] from its face."],
  scrape: ["/skreɪp/", "The capybara used a paw to [scrape off] the paint."],
  consciousness: ["/ˈkɒnʃəsnəs/", "The experiment raises questions about [animal consciousness]."],
  intelligent: ["/ɪnˈtelɪdʒənt/", "Researchers study how [intelligent animals] solve new problems."],
  relatives: ["/ˈrelətɪvz/", "The researchers also tested the animal's [close relatives]."],
  milestone: ["/ˈmaɪlstəʊn/", "The discovery marked [a major milestone] in animal research."],
  demise: ["/dɪˈmaɪz/", "Researchers debate what caused [the demise of] the dinosaurs."],
  paleontologists: ["/ˌpæliɒnˈtɒlədʒɪsts/", "At the dig site, [paleontologists examine fossils] for signs of injury."],
  sediments: ["/ˈsedɪmənts/", "Fossils lay buried under [layers of sediments] for millions of years."],
  climatic: ["/klaɪˈmætɪk/", "Rapid [climatic changes] altered the dinosaurs' food supply."],
  hypothesis: ["/haɪˈpɒθəsɪs/", "Scientists collected more evidence to [test a hypothesis] about extinction."],
  meteorites: ["/ˈmiːtiəraɪts/", "Researchers analyzed [fragments of meteorites] found near the crater."],
  frigid: ["/ˈfrɪdʒɪd/", "Few reptiles survived the long winter in [frigid conditions]."],
  tolerate: ["/ˈtɒləreɪt/", "Some species could [tolerate the cold] better than others."],
  extinct: ["/ɪkˈstɪŋkt/", "Many species [became extinct] after the impact."],
  metropolis: ["/məˈtrɒpəlɪs/", "Trade helped the settlement grow into [a bustling metropolis]."],
  commodity: ["/kəˈmɒdəti/", "Obsidian was [a valuable commodity] in the ancient city."],
  shrine: ["/ʃraɪn/", "People placed offerings at [a sacred shrine] near the market."],
  immigrants: ["/ˈɪmɪɡrənts/", "The city welcomed [immigrants from] many neighboring regions."],
  ingenuity: ["/ˌɪndʒəˈnjuːəti/", "The city's canals reveal the [engineering ingenuity] of its builders."],
  archaeological: ["/ˌɑːkiəˈlɒdʒɪkəl/", "Pottery provides [archaeological evidence] of trade."],
  prosperous: ["/ˈprɒspərəs/", "Trade turned the settlement into [a prosperous city]."],
  thriving: ["/ˈθraɪvɪŋ/", "Merchants sold obsidian in [a thriving market]."],
  eruption: ["/ɪˈrʌpʃən/", "Ash from [a volcanic eruption] covered the farmland."],
  geologists: ["/dʒiˈɒlədʒɪsts/", "On the research ship, [geologists study rocks] from the seabed."],
  investigate: ["/ɪnˈvestɪɡeɪt/", "The team collected cores to [investigate the cause] of the salt deposits."],
  drilling: ["/ˈdrɪlɪŋ/", "The ship collected samples by [drilling into] the seabed."],
  invertebrate: ["/ɪnˈvɜːtɪbrət/", "The shell belonged to [a marine invertebrate] with no backbone."],
  migrate: ["/maɪˈɡreɪt/", "As water levels fell, some animals began to [migrate south]."],
  evaporate: ["/ɪˈvæpəreɪt/", "The heat caused seawater to [evaporate rapidly]."],
  crystalline: ["/ˈkrɪstəlaɪn/", "As the water disappeared, [crystalline salt] formed on the basin floor."],
  salinity: ["/səˈlɪnəti/", "Evaporation caused [a rise in salinity] in the shrinking sea."],
  deluge: ["/ˈdeljuːdʒ/", "Water rushing through the opening caused [a sudden deluge]."],
  "wear marks": ["/weə mɑːks/", "Repeated use left [visible wear marks] on the clay bowl."],
  excavation: ["/ˌekskəˈveɪʃən/", "The bowl was found during [an archaeological excavation]."],
  residue: ["/ˈrezɪdjuː/", "Scientists found [food residue] inside the ancient bowl."],
  infer: ["/ɪnˈfɜː/", "Researchers can [infer from the evidence] that the bowl held grain."],
  "domestic life": ["/dəˈmestɪk laɪf/", "Common household objects offer [insight into domestic life] long ago."],
  eligible: ["/ˈelɪdʒəbəl/", "Students who finish the course are [eligible for admission]."],
  criteria: ["/kraɪˈtɪəriə/", "Applicants must [meet the criteria] listed by the college."],
  access: ["/ˈækses/", "The scholarship gives more students [access to education]."],
  divert: ["/daɪˈvɜːt/", "Engineers agreed to [divert the road] around the feeding grounds."],
  relocated: ["/ˌriːləʊˈkeɪtɪd/", "The entrance was [relocated to] the other side of the reserve."],
  monitor: ["/ˈmɒnɪtə/", "Biologists will [monitor the population] after the road opens."],
  evidence: ["/ˈevɪdəns/", "The team collected tracks as [evidence of] the animals' return."],
  "recurring signal": ["/rɪˈkɜːrɪŋ ˈsɪɡnəl/", "The telescope detected [a recurring signal] every evening."],
  "electromagnetic interference": ["/ɪˌlektrəʊmæɡˈnetɪk ˌɪntəˈfɪərəns/", "Nearby equipment can [cause electromagnetic interference] in the receiver."],
  constant: ["/ˈkɒnstənt/", "The interval between signals [remained constant] throughout the night."],
  replicate: ["/ˈreplɪkeɪt/", "A second team tried to [replicate the results] with another telescope."],
  supports: ["/səˈpɔːts/", "The new observation [supports the hypothesis] that the signal repeats."],
};

type Lesson = (typeof import("./toefl.json"))[number];
export function previewPractice(lesson: Lesson, index: number) {
  const [target, meaning] = lesson.vocab[index];
  if (target === lesson.target) return lesson;
  const [ipa, marked] = examples[target];
  const phrase = marked.match(/\[([^\]]+)\]/)![1];
  const context = marked.replace(/[\[\]]/g, "");
  const other = lesson.vocab.filter(([word]) => word !== target);
  function question(prompt: string, answer: string, distractors: string[], offset: number) {
    const correct = (index + offset) % 3;
    const choices = distractors.slice(0, 2);
    choices.splice(correct, 0, answer);
    return { prompt, choices, correct };
  }
  return { ...lesson, target, ipa, context, example: context,
    write: `用 ${target} 写一个完整的英文句子。`,
    questions: [
      question(`漫画里的 ${target} 指什么？`, meaning, other.map(([, m]) => m), 0),
      question(context.replace(new RegExp(target, "i"), "______"), target, other.map(([w]) => w), 1),
      question(`选择适合这句话的搭配：${context.replace(phrase, "______")}`, phrase,
        other.filter(([w]) => w in examples).map(([w]) => examples[w][1].match(/\[([^\]]+)\]/)![1]), 2),
    ],
  };
}
