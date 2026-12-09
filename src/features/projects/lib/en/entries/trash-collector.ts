// 作品「trash-collector」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { Route } from "next";
import type { ProjectDetail } from "../../projects.ts";

export default {
  caseStudy: {
    problem:
      "News stories showed rubbish everywhere before and after big outdoor events like concerts — a nuisance for everyone and bad for the environment. The goal was a small self-driving cart that can move through a crowd and gather rubbish from the ground, cutting the time it takes to clean up after an event.",
    role: "Team leader of a three-person group (project course, spring semester 2023).",
    decisions: [
      { what: "Arduino drives the motors through a four-channel relay", why: "The signal wire controls the relay's electromagnet, which connects or breaks the motor circuit; the Arduino only has to output on/off signals." },
      { what: "Turn by stopping one wheel and running the other", why: "No separate steering mechanism — switching the two motors independently is enough to turn." },
      { what: "An ultrasonic sensor on the front", why: "When an obstacle ahead gets too close, it turns automatically instead of driving into it." },
      { what: "Collect rubbish in the space under the chassis", why: "The cart drives toward the rubbish and gathers it underneath, with no arm or other complex mechanism." },
    ],
    tradeoffs: [
      "The budget was tight, so the materials couldn't all be bought at once",
      "Halfway through, a part in the middle of the wheels broke; we borrowed wheels to keep going and finished after replacing the original part",
      "A relay is only on or off, so the motors run at full speed or not at all — no speed control",
    ],
    results: [
      "Built and demonstrated on video: turns automatically at obstacles, drives toward rubbish and gathers it under the chassis",
      "The chassis is small enough to move through a crowd",
      "The later Auto-Following Robot (national Excellence Award) kept the same \"sensor → Arduino → motor\" architecture and switched to a Jetson Nano for vision",
    ],
  },
  intro:
    "A project from the second semester of my second year in the IT program at Kaohsiung Municipal Chung-Cheng Industrial High School. I led a three-person group building a small cart that moves around a venue on its own and gathers rubbish from the ground — inspired by news of rubbish everywhere after big events like concerts.",
  sections: [
    {
      heading: "Hardware",
      body: [
        "Chassis: the body of the machine, with rubbish collected underneath",
        "Arduino: controls the direction of travel and sends current to the relay",
        "Four-channel relay module: lets the Arduino's signal wires switch the motor circuits",
        "Two motors: drive the wheels on each side for moving forward and turning",
        "Ultrasonic sensor: measures the distance to obstacles ahead",
        "Battery box: powers the Arduino so the cart needs no cable",
      ],
    },
    {
      heading: "How it works",
      body: [
        "The battery box powers the Arduino, which controls the two motors through the relay",
        "When the ultrasonic sensor detects an obstacle it tells the Arduino, which stops one wheel and keeps the other turning, so the cart turns away",
        "Otherwise it drives toward the rubbish and gathers it into the space under the chassis",
      ],
      links: [{ href: "/projects/auto-following-robot" as Route, label: "Senior-year project: Auto-Following Robot →" }],
    },
  ],
  context: "IT program, Kaohsiung Municipal Chung-Cheng Industrial High School; project course in the spring semester of 2023, three-person group. Details come from the project report.",
} satisfies ProjectDetail;
