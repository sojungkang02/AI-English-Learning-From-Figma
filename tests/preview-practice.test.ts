import { expect, it } from "vitest";
import { previewPractice } from "../lib/preview-practice";
import toefl from "../lib/toefl.json";
import ielts from "../lib/ielts.json";

it.each([...toefl.slice(0, 4), ...ielts.slice(0, 4)])(
  "covers the whole preview list for the lesson featuring $target",
  (lesson) => {
    lesson.vocab.forEach(([word], i) => {
      const practice = previewPractice(lesson, i);
      expect(practice.target).toBe(word);
      expect(practice.questions).toHaveLength(3);
      for (const question of practice.questions) {
        expect(new Set(question.choices).size).toBe(3);
        expect(question.choices[question.correct]).toBeTruthy();
      }
      expect(practice.example.toLowerCase()).toContain(word.toLowerCase());
      expect(practice.example.trim().split(/\s+/).length).toBeGreaterThanOrEqual(4);
      if (word === lesson.target) expect(practice).toBe(lesson);
    });
  },
);
