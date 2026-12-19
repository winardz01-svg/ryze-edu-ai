import type { LearningContext, StudyPack } from "./contracts";

/*
 * A complete, pre-written study pack for demos. It needs no network and no AI call, so a demo still works
 * when the free models are slow or rate-limited. (Diagnosing a wrong quiz answer still needs the API.)
 *
 * The quiz distractors are real misconceptions on purpose, so the diagnose-and-follow-up loop has something to catch.
 */

export const SAMPLE_MATERIAL = `Newton's laws of motion (IB Physics, Mechanics)

First law: an object stays at rest, or keeps moving at constant velocity, unless a resultant force acts on it.
Second law: the resultant force equals the rate of change of momentum; for constant mass, F = ma.
Third law: when body A exerts a force on body B, B exerts an equal and opposite force of the same type on A.
Forces are vectors. Free-body diagrams show only the forces acting on one object.`;

export const SAMPLE_CONTEXT: LearningContext = { subject: "Physics", level: "HL", topicHint: "Mechanics" };

export const SAMPLE_PACK: StudyPack = {
  summary: {
    ok: true,
    model: "sample",
    data: {
      title: "Newton's laws of motion",
      bullets: [
        "First law: an object keeps its state of rest or constant velocity unless a resultant force acts on it. This tendency is called inertia.",
        "Second law: the resultant force equals the rate of change of momentum, so for constant mass F = ma. Acceleration is proportional to force and inversely proportional to mass.",
        "Third law: if A exerts a force on B, then B exerts an equal and opposite force of the same type on A. The two forces act on different objects.",
        "Forces are vectors, so add them as vectors to find the resultant. A zero resultant means equilibrium, which is not the same as being at rest.",
        "A free-body diagram shows only the forces acting on one object, which makes it easy to apply F = ma in each direction.",
      ],
    },
  },
  tutor: {
    ok: true,
    model: "sample",
    data: [
      {
        question: "State what happens to the velocity of an object when the resultant force on it is zero.",
        hint: "Think about what \"constant\" allows besides staying still.",
      },
      {
        question: "Describe how the acceleration of a trolley changes when you double the resultant force on it while keeping its mass the same.",
        hint: "Use F = ma and ask which quantity stays constant.",
      },
      {
        question: "Explain why the weight of a book and the normal force from the table are not a Newton's third law pair.",
        hint: "Check which object each force acts on, and what type of force each one is.",
      },
    ],
  },
  quiz: {
    ok: true,
    model: "sample",
    data: [
      {
        question: "A book rests on a table. Which pair of forces is a Newton's third law pair?",
        options: [
          "The weight of the book and the normal force from the table on the book",
          "The pull of the book on the Earth and the pull of the Earth on the book",
          "The normal force on the book and the friction on the book",
          "The weight of the book and the push of the book on the table",
        ],
        correctIndex: 1,
        explanation:
          "A third-law pair acts on two different objects and is the same type of force. The Earth pulls the book down and the book pulls the Earth up, both gravitational. Weight and the normal force both act on the book, so they are not a pair.",
      },
      {
        question: "A puck slides across frictionless ice at a constant 3 m/s. What is the resultant force on it?",
        options: [
          "3 N in the direction of motion",
          "Zero",
          "Equal to its weight, downwards",
          "Equal to its mass multiplied by 3",
        ],
        correctIndex: 1,
        explanation:
          "Constant velocity means zero acceleration, so by the second law the resultant force is zero. Motion does not need a resultant force to continue. The weight is balanced by the normal force from the ice.",
      },
      {
        question: "The same resultant force acts on a 2 kg mass and on a 4 kg mass. How do their accelerations compare?",
        options: [
          "Both have the same acceleration",
          "The 4 kg mass accelerates twice as much",
          "The 2 kg mass accelerates twice as much",
          "The 2 kg mass accelerates four times as much",
        ],
        correctIndex: 2,
        explanation: "a = F/m. For the same force, halving the mass doubles the acceleration, so the 2 kg mass accelerates twice as much.",
      },
    ],
  },
  analogy: {
    ok: true,
    model: "sample",
    data:
      "Think of a shopping cart in a quiet car park. A cart that is standing still stays still until someone pushes it, and a moving cart keeps rolling at the same speed until something pushes or pulls it: that is the first law. Push the same cart twice as hard and it speeds up twice as fast, but a cart loaded with shopping needs more push for the same speed-up: that is the second law. If you push a cart while wearing roller skates, you roll backwards, because the cart pushes back on you with an equal force: that is the third law. Where the analogy breaks down: real carts slow down because of friction, which is a force too.",
  },
  topicId: "physics-hl:mechanics",
  topicLabel: "Mechanics",
};
